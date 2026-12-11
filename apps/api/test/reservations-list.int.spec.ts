import { ErrorResponseSchema, ReservationSchema } from '@ev/shared';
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

const NOW = '2027-01-10T08:00:00.000Z';
const ALICE = '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f';
const BOB = '8d2e4f6a-1b3c-4d5e-8f7a-9b0c1d2e3f4a';

describe('GET /api/reservations', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;

  const list = (clientId: string) =>
    request(app.getHttpServer()).get('/api/reservations').set('X-Client-Id', clientId);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(new FixedClock(NOW)), ReservationsModule],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    await resetDatabase(db);
    await seedChargers(db);
    const rows = await db.select({ id: chargers.id, code: chargers.code }).from(chargers);
    const idOf = (code: string) => rows.find((row) => row.code === code)?.id ?? '';

    // Inserted directly (and out of order): past reservations cannot be made through the API.
    await db.insert(reservations).values([
      {
        chargerId: idOf('LDN-01'),
        clientId: ALICE,
        startAt: new Date('2027-01-12T10:00:00Z'),
        endAt: new Date('2027-01-12T12:00:00Z'),
        createdAt: new Date('2027-01-06T09:00:00Z'),
      },
      {
        chargerId: idOf('LDN-01'),
        clientId: BOB,
        startAt: new Date('2027-01-11T14:00:00Z'),
        endAt: new Date('2027-01-11T16:00:00Z'),
        createdAt: new Date('2027-01-05T09:00:00Z'),
      },
      {
        chargerId: idOf('LDN-01'),
        clientId: ALICE,
        startAt: new Date('2027-01-12T10:00:00Z'),
        endAt: new Date('2027-01-12T12:00:00Z'),
        status: 'CANCELLED',
        createdAt: new Date('2027-01-05T09:00:00Z'),
        cancelledAt: new Date('2027-01-05T18:00:00Z'),
      },
      {
        chargerId: idOf('MAN-01'),
        clientId: ALICE,
        startAt: new Date('2027-01-11T10:00:00Z'),
        endAt: new Date('2027-01-11T11:00:00Z'),
        createdAt: new Date('2027-01-04T09:00:00Z'),
      },
      {
        chargerId: idOf('LDN-01'),
        clientId: ALICE,
        startAt: new Date('2027-01-09T10:00:00Z'),
        endAt: new Date('2027-01-09T12:00:00Z'),
        createdAt: new Date('2027-01-01T09:00:00Z'),
      },
    ]);
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('lists only the reservations of the client from the header', async () => {
    const response = await list(BOB).expect(200);

    const bobs = ReservationSchema.array().parse(response.body);
    expect(bobs.map((reservation) => reservation.start)).toEqual(['2027-01-11T14:00:00.000Z']);
  });

  it('lists past, upcoming and cancelled reservations by start, then by creation', async () => {
    const response = await list(ALICE).expect(200);

    const alices = ReservationSchema.array().parse(response.body);
    expect(
      alices.map(({ charger, start, status }) => `${start} ${charger.code} ${status}`),
    ).toEqual([
      '2027-01-09T10:00:00.000Z LDN-01 ACTIVE',
      '2027-01-11T10:00:00.000Z MAN-01 ACTIVE',
      '2027-01-12T10:00:00.000Z LDN-01 CANCELLED',
      '2027-01-12T10:00:00.000Z LDN-01 ACTIVE',
    ]);
  });

  it.each([
    ['older first', ['2027-01-20T09:00:00Z', '2027-01-21T09:00:00Z']],
    ['newer first', ['2027-01-21T09:00:00Z', '2027-01-20T09:00:00Z']],
  ])(
    'orders reservations with the same start by creation, whatever the insert order (%s)',
    async (_case, createdAts) => {
      await resetDatabase(db);
      await seedChargers(db);
      const [charger] = await db.select({ id: chargers.id }).from(chargers).limit(1);
      // Both cancelled, so the overlap constraint allows the same time twice.
      await db.insert(reservations).values(
        createdAts.map((createdAt) => ({
          chargerId: charger?.id ?? '',
          clientId: ALICE,
          startAt: new Date('2027-02-01T10:00:00Z'),
          endAt: new Date('2027-02-01T11:00:00Z'),
          status: 'CANCELLED' as const,
          createdAt: new Date(createdAt),
          cancelledAt: new Date(createdAt),
        })),
      );

      const response = await list(ALICE).expect(200);

      expect(
        ReservationSchema.array()
          .parse(response.body)
          .map((reservation) => reservation.createdAt),
      ).toEqual(['2027-01-20T09:00:00.000Z', '2027-01-21T09:00:00.000Z']);
    },
  );

  it('returns each reservation with its charger and times', async () => {
    const response = await list(ALICE).expect(200);

    const cancelled = ReservationSchema.array()
      .parse(response.body)
      .find((reservation) => reservation.status === 'CANCELLED');
    expect(cancelled).toMatchObject({
      charger: { code: 'LDN-01', name: 'King’s Cross Rapid', city: 'London' },
      start: '2027-01-12T10:00:00.000Z',
      end: '2027-01-12T12:00:00.000Z',
      createdAt: '2027-01-05T09:00:00.000Z',
      cancelledAt: '2027-01-05T18:00:00.000Z',
    });
  });

  it('finds the reservations when the client id is sent in upper case', async () => {
    const response = await list(BOB.toUpperCase()).expect(200);

    expect(ReservationSchema.array().parse(response.body)).toHaveLength(1);
  });

  it('returns an empty list for a client without reservations', async () => {
    await list('5f0c2b7e-9a1d-4e3f-8b6c-7d8e9f0a1b2c').expect(200, []);
  });

  it('answers 400 MISSING_CLIENT_ID without the X-Client-Id header', async () => {
    const response = await request(app.getHttpServer()).get('/api/reservations').expect(400);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('MISSING_CLIENT_ID');
  });
});
