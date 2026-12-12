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
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';

describe('GET /api/reservations', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;
  let alice: SignedInUser;
  let bob: SignedInUser;

  const list = (user: SignedInUser) =>
    request(app.getHttpServer()).get('/api/reservations').set('Cookie', user.cookie);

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
    alice = await insertSignedInUser(db, 'alice@example.com');
    bob = await insertSignedInUser(db, 'bob@example.com');
    const rows = await db.select({ id: chargers.id, code: chargers.code }).from(chargers);
    const idOf = (code: string) => rows.find((row) => row.code === code)?.id ?? '';

    // Inserted directly (and out of order): past reservations cannot be made through the API.
    await db.insert(reservations).values([
      {
        chargerId: idOf('LDN-01'),
        userId: alice.id,
        startAt: new Date('2027-01-12T10:00:00Z'),
        endAt: new Date('2027-01-12T12:00:00Z'),
        createdAt: new Date('2027-01-06T09:00:00Z'),
      },
      {
        chargerId: idOf('LDN-01'),
        userId: bob.id,
        startAt: new Date('2027-01-11T14:00:00Z'),
        endAt: new Date('2027-01-11T16:00:00Z'),
        createdAt: new Date('2027-01-05T09:00:00Z'),
      },
      {
        chargerId: idOf('LDN-01'),
        userId: alice.id,
        startAt: new Date('2027-01-12T10:00:00Z'),
        endAt: new Date('2027-01-12T12:00:00Z'),
        status: 'CANCELLED',
        createdAt: new Date('2027-01-05T09:00:00Z'),
        cancelledAt: new Date('2027-01-05T18:00:00Z'),
      },
      {
        chargerId: idOf('MAN-01'),
        userId: alice.id,
        startAt: new Date('2027-01-11T10:00:00Z'),
        endAt: new Date('2027-01-11T11:00:00Z'),
        createdAt: new Date('2027-01-04T09:00:00Z'),
      },
      {
        chargerId: idOf('LDN-01'),
        userId: alice.id,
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

  it('lists only the reservations of the signed-in user', async () => {
    const response = await list(bob).expect(200);

    const bobs = ReservationSchema.array().parse(response.body);
    expect(bobs.map((reservation) => reservation.start)).toEqual(['2027-01-11T14:00:00.000Z']);
  });

  it('lists past, upcoming and cancelled reservations by start, then by creation', async () => {
    const response = await list(alice).expect(200);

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
      await db.delete(reservations);
      const [charger] = await db.select({ id: chargers.id }).from(chargers).limit(1);
      // Both cancelled, so the overlap constraint allows the same time twice.
      await db.insert(reservations).values(
        createdAts.map((createdAt) => ({
          chargerId: charger?.id ?? '',
          userId: alice.id,
          startAt: new Date('2027-02-01T10:00:00Z'),
          endAt: new Date('2027-02-01T11:00:00Z'),
          status: 'CANCELLED' as const,
          createdAt: new Date(createdAt),
          cancelledAt: new Date(createdAt),
        })),
      );

      const response = await list(alice).expect(200);

      expect(
        ReservationSchema.array()
          .parse(response.body)
          .map((reservation) => reservation.createdAt),
      ).toEqual(['2027-01-20T09:00:00.000Z', '2027-01-21T09:00:00.000Z']);
    },
  );

  it('returns each reservation with its charger and times', async () => {
    const response = await list(alice).expect(200);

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

  it('returns an empty list for a user without reservations', async () => {
    await list(await insertSignedInUser(db, 'carol@example.com')).expect(200, []);
  });

  it('answers 401 UNAUTHENTICATED without a session cookie', async () => {
    const response = await request(app.getHttpServer()).get('/api/reservations').expect(401);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
  });

  it('answers 401 UNAUTHENTICATED for an expired session', async () => {
    const expired = await insertSignedInUser(
      db,
      'old@example.com',
      new Date('2027-01-10T07:59:59Z'),
    );

    const response = await list(expired).expect(401);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
  });
});
