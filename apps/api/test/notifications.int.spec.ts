import { ErrorResponseSchema, MeSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { chargers, reservations, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { FakeMailer } from '../src/mail/fake.mailer';
import { Mailer } from '../src/mail/mailer';
import { RemindersModule } from '../src/reminders/reminders.module';
import { REMINDERS_CONFIG } from '../src/reminders/reminders.tokens';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';

describe('PATCH /api/me/notifications (D-193)', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;
  let london: string;
  let alice: SignedInUser;

  const update = (body: object, cookie = alice.cookie) =>
    request(app.getHttpServer()).patch('/api/me/notifications').set('Cookie', cookie).send(body);

  /** Alice's reservation of 1 h from `start` (ISO), with the given values. */
  async function insertReservation(
    start: string,
    values: Partial<typeof reservations.$inferInsert>,
  ): Promise<string> {
    const startAt = new Date(start);
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: london,
        userId: alice.id,
        startAt,
        endAt: new Date(startAt.getTime() + 60 * 60 * 1000),
        ...values,
      })
      .returning({ id: reservations.id });
    return row?.id ?? '';
  }

  const remindAtOf = async (id: string) => {
    const [row] = await db
      .select({ remindAt: reservations.remindAt })
      .from(reservations)
      .where(eq(reservations.id, id));
    return row?.remindAt?.toISOString() ?? null;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(new FixedClock(NOW)), RemindersModule],
    })
      .overrideProvider(Mailer)
      .useValue(new FakeMailer())
      .overrideProvider(REMINDERS_CONFIG)
      .useValue({ cronSecret: undefined, appUrl: 'https://ev.example.com' })
      .compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    await resetDatabase(db);
    await seedChargers(db);
    alice = await insertSignedInUser(db, 'alice@example.com');
    const [row] = await db
      .select({ id: chargers.id })
      .from(chargers)
      .where(eq(chargers.code, 'LDN-01'));
    london = row?.id ?? '';
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('saves a new lead and returns the whole account', async () => {
    const response = await update({ remindLeadMin: 1440 }).expect(200);

    expect(MeSchema.parse(response.body)).toMatchObject({
      id: alice.id,
      email: 'alice@example.com',
      remindLeadMin: 1440,
    });
    const [row] = await db
      .select({ remindLeadMin: users.remindLeadMin })
      .from(users)
      .where(eq(users.id, alice.id));
    expect(row?.remindLeadMin).toBe(1440);
  });

  it('moves the reminders that have not gone out, unless their new time has passed', async () => {
    const tomorrow = await insertReservation('2027-01-11T10:00:00.000Z', {
      remindAt: new Date('2027-01-11T09:00:00.000Z'),
    });
    const soon = await insertReservation('2027-01-10T12:00:00.000Z', {
      remindAt: new Date('2027-01-10T11:00:00.000Z'),
    });
    const sent = await insertReservation('2027-01-10T08:30:00.000Z', {
      remindAt: new Date('2027-01-10T07:30:00.000Z'),
      reminderSentAt: new Date('2027-01-10T07:30:00.000Z'),
    });
    const declined = await insertReservation('2027-01-12T10:00:00.000Z', { remindAt: null });
    const cancelled = await insertReservation('2027-01-13T10:00:00.000Z', {
      remindAt: new Date('2027-01-13T09:00:00.000Z'),
      status: 'CANCELLED',
      cancelledAt: new Date('2027-01-09T10:00:00.000Z'),
    });

    await update({ remindLeadMin: 1440 }).expect(200);

    expect(await remindAtOf(tomorrow)).toBe('2027-01-10T10:00:00.000Z');
    expect(await remindAtOf(soon)).toBe('2027-01-10T11:00:00.000Z');
    expect(await remindAtOf(sent)).toBe('2027-01-10T07:30:00.000Z');
    expect(await remindAtOf(declined)).toBeNull();
    expect(await remindAtOf(cancelled)).toBe('2027-01-13T09:00:00.000Z');
  });

  it('turns reminders off and keeps the reminder times for when they are on again', async () => {
    const tomorrow = await insertReservation('2027-01-11T10:00:00.000Z', {
      remindAt: new Date('2027-01-11T09:00:00.000Z'),
    });

    const response = await update({ remindLeadMin: null }).expect(200);

    expect(MeSchema.parse(response.body).remindLeadMin).toBeNull();
    expect(await remindAtOf(tomorrow)).toBe('2027-01-11T09:00:00.000Z');
  });

  it('rejects a lead other than the choices (400)', async () => {
    const response = await update({ remindLeadMin: 45 }).expect(400);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
  });

  it('requires a session (401)', async () => {
    const response = await update({ remindLeadMin: 30 }, 'ev_session=unknown').expect(401);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
  });
});
