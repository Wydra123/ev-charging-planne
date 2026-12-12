import { ErrorResponseSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { auditLog, chargers, reservations, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { FakeMailer } from '../src/mail/fake.mailer';
import { Mailer } from '../src/mail/mailer';
import { NoShowsModule } from '../src/no-shows/no-shows.module';
import { REMINDERS_CONFIG, type RemindersConfig } from '../src/reminders/reminders.tokens';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T19:20:00.000Z';
const SECRET = 'a-cron-secret-of-the-tests';
const CONFIG: RemindersConfig = { cronSecret: SECRET, appUrl: 'https://ev.example.com' };
const HOUR_MS = 60 * 60 * 1000;

const RunSchema = z.object({ marked: z.number(), blocked: z.number() });

describe('no-shows (D-198)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;
  let london: string;
  let manchester: string;
  let alice: SignedInUser;

  const run = (secret = SECRET) =>
    request(app.getHttpServer())
      .post('/api/internal/no-shows/run')
      .set('X-Cron-Secret', secret)
      .send({});

  /** A reservation of 2 h from `start` (UTC, ISO), Alice's unless told otherwise. */
  async function reserve(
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
        endAt: new Date(startAt.getTime() + 2 * HOUR_MS),
        ...values,
      })
      .returning({ id: reservations.id });
    return row?.id ?? '';
  }

  const statusOf = async (id: string) => {
    const [row] = await db
      .select({ status: reservations.status })
      .from(reservations)
      .where(eq(reservations.id, id));
    return row?.status;
  };

  const blockedUntilOf = async (userId: string) => {
    const [row] = await db
      .select({ until: users.reservationsBlockedUntil })
      .from(users)
      .where(eq(users.id, userId));
    return row?.until;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), NoShowsModule, ReservationsModule],
    })
      .overrideProvider(Mailer)
      .useValue(new FakeMailer())
      .overrideProvider(REMINDERS_CONFIG)
      .useValue(CONFIG)
      .compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    clock.set(NOW);
    await resetDatabase(db);
    await seedChargers(db);
    const rows = await db.select({ id: chargers.id, code: chargers.code }).from(chargers);
    const idOf = (code: string) => rows.find((row) => row.code === code)?.id ?? '';
    london = idOf('LDN-01');
    manchester = idOf('MAN-01');
    alice = await insertSignedInUser(db, 'alice@example.com');
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('marks a reservation whose check-in closed without arrival, and frees its charger', async () => {
    const id = await reserve('2027-01-10T19:00:00.000Z');

    expect(RunSchema.parse((await run().expect(200)).body)).toEqual({ marked: 1, blocked: 0 });

    expect(await statusOf(id)).toBe('NO_SHOW');
    // The rest of its time can be booked again.
    const bob = await insertSignedInUser(db, 'bob@example.com');
    await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Cookie', bob.cookie)
      .send({ chargerId: london, start: '2027-01-10T19:30:00.000Z', hours: 1 })
      .expect(201);
  });

  it('leaves reservations that are confirmed, still open for check-in, cancelled or long past', async () => {
    const confirmed = await reserve('2027-01-10T19:00:00.000Z', {
      checkedInAt: new Date('2027-01-10T18:58:00.000Z'),
      checkInMethod: 'LOCATION',
    });
    const open = await reserve('2027-01-10T19:05:00.000Z', { chargerId: manchester });
    const cancelled = await reserve('2027-01-10T15:00:00.000Z', {
      status: 'CANCELLED',
      cancelledAt: new Date('2027-01-10T12:00:00.000Z'),
    });
    const longPast = await reserve('2027-01-10T13:00:00.000Z');

    expect(RunSchema.parse((await run().expect(200)).body)).toEqual({ marked: 0, blocked: 0 });
    expect(await statusOf(confirmed)).toBe('ACTIVE');
    expect(await statusOf(open)).toBe('ACTIVE');
    expect(await statusOf(cancelled)).toBe('CANCELLED');
    expect(await statusOf(longPast)).toBe('ACTIVE');
  });

  it('blocks new reservations for 7 days after the third no-show in 30 days', async () => {
    await reserve('2026-12-20T10:00:00.000Z', { status: 'NO_SHOW' });
    await reserve('2027-01-05T10:00:00.000Z', { status: 'NO_SHOW' });
    await reserve('2027-01-10T18:30:00.000Z');

    expect(RunSchema.parse((await run().expect(200)).body)).toEqual({ marked: 1, blocked: 1 });
    expect(await blockedUntilOf(alice.id)).toEqual(new Date('2027-01-17T19:20:00.000Z'));

    const refused = await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Cookie', alice.cookie)
      .send({ chargerId: london, start: '2027-01-12T10:00:00.000Z', hours: 1 })
      .expect(403);
    expect(ErrorResponseSchema.parse(refused.body).error).toMatchObject({
      code: 'RESERVATIONS_BLOCKED',
      details: { reason: 'noShows', until: '2027-01-17T19:20:00.000Z' },
    });

    // A week later the block is over.
    clock.set('2027-01-17T19:20:00.000Z');
    await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Cookie', alice.cookie)
      .send({ chargerId: london, start: '2027-01-18T10:00:00.000Z', hours: 1 })
      .expect(201);
  });

  it('does not block for no-shows older than 30 days, nor the shared demo account', async () => {
    await reserve('2026-12-01T10:00:00.000Z', { status: 'NO_SHOW' });
    await reserve('2026-12-05T10:00:00.000Z', { status: 'NO_SHOW' });
    await reserve('2027-01-10T18:30:00.000Z');
    const demo = await insertSignedInUser(db, 'kasia.demo@example.com');
    await db.update(users).set({ isDemo: true }).where(eq(users.id, demo.id));
    for (const start of ['2027-01-02T10:00:00.000Z', '2027-01-05T10:00:00.000Z']) {
      await reserve(start, { userId: demo.id, status: 'NO_SHOW' });
    }
    await reserve('2027-01-10T18:00:00.000Z', { userId: demo.id, chargerId: manchester });

    expect(RunSchema.parse((await run().expect(200)).body)).toEqual({ marked: 2, blocked: 0 });
    expect(await blockedUntilOf(alice.id)).toBeNull();
    expect(await blockedUntilOf(demo.id)).toBeNull();
  });

  it('logs every run with what it did (D-203)', async () => {
    await run().expect(200);

    expect(
      await db
        .select({ source: auditLog.source, action: auditLog.action, details: auditLog.details })
        .from(auditLog),
    ).toEqual([{ source: 'CRON', action: 'cron.noShows', details: { marked: 0, blocked: 0 } }]);
  });

  it('refuses a call without the right secret (401)', async () => {
    const response = await run('a-wrong-secret-of-16-chars').expect(401);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
  });
});
