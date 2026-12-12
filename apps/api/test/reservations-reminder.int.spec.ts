import { ErrorResponseSchema, ReservationSchema } from '@ev/shared';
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
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';

describe('reservation reminders (D-193)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;
  let london: string;
  let alice: SignedInUser;
  let bob: SignedInUser;

  const book = (body: Record<string, unknown>) =>
    request(app.getHttpServer())
      .post('/api/reservations')
      .set('Cookie', alice.cookie)
      .send({ chargerId: london, hours: 2, ...body });

  const setReminder = (id: string, remind: unknown, user = alice) =>
    request(app.getHttpServer())
      .patch(`/api/reservations/${id}/reminder`)
      .set('Cookie', user.cookie)
      .send({ remind });

  /** Alice's reservation of 2 h from `start`, inserted with the given reminder columns. */
  async function insertReservation(
    start: string,
    values: Partial<typeof reservations.$inferInsert> = {},
  ): Promise<string> {
    const startAt = new Date(start);
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: london,
        userId: alice.id,
        startAt,
        endAt: new Date(startAt.getTime() + 2 * 60 * 60 * 1000),
        ...values,
      })
      .returning({ id: reservations.id });
    return row?.id ?? '';
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), ReservationsModule],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    clock.set(NOW);
    await resetDatabase(db);
    await seedChargers(db);
    alice = await insertSignedInUser(db, 'alice@example.com');
    bob = await insertSignedInUser(db, 'bob@example.com');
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

  describe('POST /api/reservations', () => {
    it('answers with the reminder time, and none when the reminder is declined', async () => {
      const reminded = await book({ start: '2027-01-10T10:00:00.000Z' }).expect(201);
      const declined = await book({ start: '2027-01-10T14:00:00.000Z', remind: false }).expect(201);

      expect(ReservationSchema.parse(reminded.body)).toMatchObject({
        remindAt: '2027-01-10T09:00:00.000Z',
        reminderSentAt: null,
      });
      expect(ReservationSchema.parse(declined.body)).toMatchObject({ remindAt: null });
    });
  });

  describe('PATCH /api/reservations/:id/reminder', () => {
    it('turns the reminder off and on again, by the lead of the account', async () => {
      const id = await insertReservation('2027-01-11T10:00:00.000Z', {
        remindAt: new Date('2027-01-11T09:00:00.000Z'),
      });
      await db.update(users).set({ remindLeadMin: 120 }).where(eq(users.id, alice.id));

      const off = await setReminder(id, false).expect(200);
      expect(ReservationSchema.parse(off.body)).toMatchObject({ id, remindAt: null });

      const on = await setReminder(id, true).expect(200);
      expect(ReservationSchema.parse(on.body)).toMatchObject({
        id,
        charger: { code: 'LDN-01' },
        remindAt: '2027-01-11T08:00:00.000Z',
      });
    });

    it('leaves the reminder off when its time has already come', async () => {
      const id = await insertReservation('2027-01-10T08:30:00.000Z');

      const response = await setReminder(id, true).expect(200);

      expect(ReservationSchema.parse(response.body).remindAt).toBeNull();
    });

    it('keeps a reminder that has gone out', async () => {
      const sentAt = new Date('2027-01-10T07:30:00.000Z');
      const id = await insertReservation('2027-01-10T08:30:00.000Z', {
        remindAt: sentAt,
        reminderSentAt: sentAt,
      });

      const response = await setReminder(id, false).expect(200);

      expect(ReservationSchema.parse(response.body)).toMatchObject({
        remindAt: sentAt.toISOString(),
        reminderSentAt: sentAt.toISOString(),
      });
    });

    it('refuses a reservation that has started (409)', async () => {
      const id = await insertReservation('2027-01-10T07:00:00.000Z');

      const response = await setReminder(id, true).expect(409);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('RESERVATION_STARTED');
    });

    it("answers 404 for another user's reservation and changes nothing", async () => {
      const id = await insertReservation('2027-01-11T10:00:00.000Z', {
        remindAt: new Date('2027-01-11T09:00:00.000Z'),
      });

      const response = await setReminder(id, false, bob).expect(404);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('NOT_FOUND');
      const [row] = await db
        .select({ remindAt: reservations.remindAt })
        .from(reservations)
        .where(eq(reservations.id, id));
      expect(row?.remindAt).toEqual(new Date('2027-01-11T09:00:00.000Z'));
    });

    it('rejects a body without a yes or no (400)', async () => {
      const id = await insertReservation('2027-01-11T10:00:00.000Z');

      const response = await setReminder(id, 'yes').expect(400);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
    });
  });
});
