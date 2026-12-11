import { BookingSchema, ErrorResponseSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { chargers, reservations } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { testClockModule } from './test-clock';

const ALICE = '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f';
const BOB = '8d2e4f6a-1b3c-4d5e-8f7a-9b0c1d2e3f4a';
const DAY = { from: '2027-01-10T00:00:00.000Z', to: '2027-01-11T00:00:00.000Z' };

describe('GET /api/chargers/:id/bookings', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;
  let london: string;

  const bookings = (chargerId: string, query: Record<string, string> = DAY, clientId?: string) => {
    const pending = request(app.getHttpServer())
      .get(`/api/chargers/${chargerId}/bookings`)
      .query(query);
    return clientId ? pending.set('X-Client-Id', clientId) : pending;
  };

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

    const reservation = (
      chargerId: string,
      clientId: string,
      start: string,
      end: string,
      cancelled = false,
    ) => ({
      chargerId,
      clientId,
      startAt: new Date(start),
      endAt: new Date(end),
      status: cancelled ? ('CANCELLED' as const) : ('ACTIVE' as const),
      cancelledAt: cancelled ? new Date('2027-01-08T00:00:00Z') : null,
    });
    await db
      .insert(reservations)
      .values([
        reservation(london, BOB, '2027-01-10T20:00:00Z', '2027-01-11T02:00:00Z'),
        reservation(london, ALICE, '2027-01-09T22:00:00Z', '2027-01-10T01:00:00Z'),
        reservation(london, BOB, '2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z'),
        reservation(london, ALICE, '2027-01-10T12:00:00Z', '2027-01-10T14:00:00Z', true),
        reservation(idOf('MAN-01'), BOB, '2027-01-10T15:00:00Z', '2027-01-10T16:00:00Z'),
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

  it('marks the caller’s own reservations as mine', async () => {
    const response = await bookings(london, DAY, ALICE).expect(200);

    expect(
      BookingSchema.array()
        .parse(response.body)
        .map((booking) => booking.mine),
    ).toEqual([true, false, false]);
  });

  it('marks own reservations also when the client id is sent in upper case', async () => {
    const response = await bookings(london, DAY, BOB.toUpperCase()).expect(200);

    expect(
      BookingSchema.array()
        .parse(response.body)
        .map((booking) => booking.mine),
    ).toEqual([false, true, true]);
  });

  it('leaves out reservations that only touch the window (half-open ranges, D-20)', async () => {
    // One reservation ends at 01:00, the next starts at 10:00.
    const window = { from: '2027-01-10T01:00:00.000Z', to: '2027-01-10T10:00:00.000Z' };

    await bookings(london, window).expect(200, []);
  });

  it('reveals nothing but the time and mine', async () => {
    const response = await bookings(london, DAY, ALICE).expect(200);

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

  it('answers 400 MISSING_CLIENT_ID for an X-Client-Id that is not a UUID v4', async () => {
    expect((await errorOf(bookings(london, DAY, 'abc'), 400)).code).toBe('MISSING_CLIENT_ID');
  });
});
