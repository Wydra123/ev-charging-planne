import { BookingSchema, ErrorResponseSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { SESSION_COOKIE_NAME } from '../src/auth/session-cookie';
import { hashSessionToken } from '../src/auth/session-token';
import { FixedClock } from '../src/common/clock';
import { chargers, reservations, sessions } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const DAY = { from: '2027-01-10T00:00:00.000Z', to: '2027-01-11T00:00:00.000Z' };

describe('GET /api/chargers/:id/bookings', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;
  let london: string;
  let alice: SignedInUser;
  let bob: SignedInUser;

  /** The bookings, sent with `cookie` (the `Cookie` header) when given. */
  const bookings = (chargerId: string, query: Record<string, string> = DAY, cookie?: string) => {
    const pending = request(app.getHttpServer())
      .get(`/api/chargers/${chargerId}/bookings`)
      .query(query);
    return cookie ? pending.set('Cookie', cookie) : pending;
  };
  const mineOf = (body: unknown) =>
    BookingSchema.array()
      .parse(body)
      .map((booking) => booking.mine);

  const errorOf = async (pending: ReturnType<typeof bookings>, status: number) =>
    ErrorResponseSchema.parse((await pending.expect(status)).body).error;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        testDatabaseModule(db),
        testClockModule(new FixedClock('2027-01-09T08:00:00Z')),
        ReservationsModule,
      ],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    await resetDatabase(db);
    await seedChargers(db);
    const rows = await db.select({ id: chargers.id, code: chargers.code }).from(chargers);
    const idOf = (code: string) => rows.find((row) => row.code === code)?.id ?? '';
    london = idOf('LDN-01');
    alice = await insertSignedInUser(db, 'alice@example.com');
    bob = await insertSignedInUser(db, 'bob@example.com');

    const reservation = (
      chargerId: string,
      owner: SignedInUser,
      start: string,
      end: string,
      cancelled = false,
    ) => ({
      chargerId,
      userId: owner.id,
      startAt: new Date(start),
      endAt: new Date(end),
      status: cancelled ? ('CANCELLED' as const) : ('ACTIVE' as const),
      cancelledAt: cancelled ? new Date('2027-01-08T00:00:00Z') : null,
    });
    await db
      .insert(reservations)
      .values([
        reservation(london, bob, '2027-01-10T20:00:00Z', '2027-01-11T02:00:00Z'),
        reservation(london, alice, '2027-01-09T22:00:00Z', '2027-01-10T01:00:00Z'),
        reservation(london, bob, '2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z'),
        reservation(london, alice, '2027-01-10T12:00:00Z', '2027-01-10T14:00:00Z', true),
        reservation(idOf('MAN-01'), bob, '2027-01-10T15:00:00Z', '2027-01-10T16:00:00Z'),
      ]);
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('returns the active reservations of the charger overlapping the window, whole and by start', async () => {
    const response = await bookings(london).expect(200);

    expect(BookingSchema.array().parse(response.body)).toEqual([
      { start: '2027-01-09T22:00:00.000Z', end: '2027-01-10T01:00:00.000Z', mine: false },
      { start: '2027-01-10T10:00:00.000Z', end: '2027-01-10T12:00:00.000Z', mine: false },
      { start: '2027-01-10T20:00:00.000Z', end: '2027-01-11T02:00:00.000Z', mine: false },
    ]);
  });

  it('marks the signed-in user’s own reservations as mine', async () => {
    const response = await bookings(london, DAY, alice.cookie).expect(200);

    expect(mineOf(response.body)).toEqual([true, false, false]);
  });

  it('marks only the reservations of whoever is signed in', async () => {
    const response = await bookings(london, DAY, bob.cookie).expect(200);

    expect(mineOf(response.body)).toEqual([false, true, true]);
  });

  // The page is public: a stale cookie must not turn it into an error (D-154).
  it('treats an expired session as not signed in instead of answering 401', async () => {
    const token = 'expired-session-token';
    await db.insert(sessions).values({
      userId: alice.id,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date('2027-01-09T07:59:59Z'),
    });

    const response = await bookings(london, DAY, `${SESSION_COOKIE_NAME}=${token}`).expect(200);

    expect(mineOf(response.body)).toEqual([false, false, false]);
  });

  it('treats an unknown session token as not signed in', async () => {
    const response = await bookings(london, DAY, `${SESSION_COOKIE_NAME}=unknown`).expect(200);

    expect(mineOf(response.body)).toEqual([false, false, false]);
  });

  it('leaves out reservations that only touch the window (half-open ranges, D-20)', async () => {
    // One reservation ends at 01:00, the next starts at 10:00.
    const window = { from: '2027-01-10T01:00:00.000Z', to: '2027-01-10T10:00:00.000Z' };

    await bookings(london, window).expect(200, []);
  });

  it('reveals nothing but the time and mine', async () => {
    const response = await bookings(london, DAY, alice.cookie).expect(200);

    const body: unknown = response.body;
    expect(
      Array.isArray(body) && body.map((booking: object) => Object.keys(booking).sort()),
    ).toEqual([
      ['end', 'mine', 'start'],
      ['end', 'mine', 'start'],
      ['end', 'mine', 'start'],
    ]);
  });

  it('answers 404 NOT_FOUND for an unknown charger', async () => {
    const error = await errorOf(bookings('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10'), 404);

    expect(error.code).toBe('NOT_FOUND');
  });

  it.each([
    ['no to', { from: DAY.from }],
    ['a time without Z', { from: '2027-01-10T00:00:00', to: DAY.to }],
    ['to equal to from', { from: DAY.from, to: DAY.from }],
    ['a window longer than 31 days', { from: DAY.from, to: '2027-02-10T00:30:00.000Z' }],
  ])('answers 400 VALIDATION_ERROR for a query with %s', async (_case, query) => {
    expect((await errorOf(bookings(london, query), 400)).code).toBe('VALIDATION_ERROR');
  });

  it('answers 400 VALIDATION_ERROR for a charger id that is not a UUID', async () => {
    expect((await errorOf(bookings('LDN-01'), 400)).code).toBe('VALIDATION_ERROR');
  });
});
