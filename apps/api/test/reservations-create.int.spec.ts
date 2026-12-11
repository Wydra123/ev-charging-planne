import { ErrorResponseSchema, ReservationSchema } from '@ev/shared';
import type { DynamicModule, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { Clock, FixedClock } from '../src/common/clock';
import { chargers, reservations } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';

const NOW = '2027-01-10T08:00:00.000Z';
const ALICE = '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f';
const BOB = '8d2e4f6a-1b3c-4d5e-8f7a-9b0c1d2e3f4a';

class TestClockModule {}

describe('POST /api/reservations', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;
  let london: string;
  let manchester: string;

  const clockModule: DynamicModule = {
    module: TestClockModule,
    global: true,
    providers: [{ provide: Clock, useValue: clock }],
    exports: [Clock],
  };

  /** Books `chargerId` for `clientId` from `start` (ISO) for `hours`. */
  const book = (chargerId: string, start: string, hours = 2, clientId = ALICE) =>
    request(app.getHttpServer())
      .post('/api/reservations')
      .set('X-Client-Id', clientId)
      .send({ chargerId, start, hours });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), clockModule, ReservationsModule],
    }).compile();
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
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  describe('created', () => {
    it('creates an active reservation and returns it with the charger', async () => {
      const response = await book(london, '2027-01-10T10:00:00.000Z', 3).expect(201);

      const reservation = ReservationSchema.parse(response.body);
      expect(reservation).toMatchObject({
        charger: { id: london, code: 'LDN-01', name: 'King’s Cross Rapid', city: 'London' },
        start: '2027-01-10T10:00:00.000Z',
        end: '2027-01-10T13:00:00.000Z',
        status: 'ACTIVE',
        createdAt: NOW,
        cancelledAt: null,
      });
    });

    it('saves the reservation for the client from the header', async () => {
      const response = await book(london, '2027-01-10T10:00:00.000Z').expect(201);

      const [row] = await db
        .select()
        .from(reservations)
        .where(eq(reservations.id, ReservationSchema.parse(response.body).id));
      expect(row).toMatchObject({ chargerId: london, clientId: ALICE, status: 'ACTIVE' });
    });

    it('allows a reservation that starts when another one ends', async () => {
      await book(london, '2027-01-10T10:00:00.000Z', 2).expect(201);

      await book(london, '2027-01-10T12:00:00.000Z', 2, BOB).expect(201);
    });

    it('allows the same time on a different charger', async () => {
      await book(london, '2027-01-10T10:00:00.000Z').expect(201);

      await book(manchester, '2027-01-10T10:00:00.000Z', 2, BOB).expect(201);
    });

    it('allows a time freed by a cancelled reservation', async () => {
      await book(london, '2027-01-10T10:00:00.000Z').expect(201);
      await db
        .update(reservations)
        .set({ status: 'CANCELLED', cancelledAt: new Date(NOW) })
        .where(eq(reservations.chargerId, london));

      await book(london, '2027-01-10T10:00:00.000Z', 2, BOB).expect(201);
    });
  });

  describe('rejected', () => {
    /** Error body of a response with the given status. */
    const errorOf = async (pending: ReturnType<typeof book>, status: number) =>
      ErrorResponseSchema.parse((await pending.expect(status)).body).error;

    it('answers 409 SLOT_TAKEN with the conflicting range and no client data', async () => {
      await book(london, '2027-01-10T10:00:00.000Z', 3).expect(201);

      const error = await errorOf(book(london, '2027-01-10T12:00:00.000Z', 2, BOB), 409);

      expect(error).toEqual({
        code: 'SLOT_TAKEN',
        message: 'The charger is already reserved at this time.',
        details: {
          conflict: { start: '2027-01-10T10:00:00.000Z', end: '2027-01-10T13:00:00.000Z' },
        },
      });
    });

    it('answers 404 NOT_FOUND for an unknown charger', async () => {
      const error = await errorOf(
        book('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10', '2027-01-10T10:00:00.000Z'),
        404,
      );

      expect(error.code).toBe('NOT_FOUND');
    });

    it.each([
      ['lasts 7 hours', '2027-01-10T10:00:00.000Z', 7, 'INVALID_DURATION'],
      ['starts at a quarter past', '2027-01-10T10:15:00.000Z', 2, 'INVALID_START_ALIGNMENT'],
      ['starts in the past', '2027-01-10T07:30:00.000Z', 2, 'RESERVATION_IN_PAST'],
      ['starts more than 30 days ahead', '2027-02-09T08:30:00.000Z', 2, 'RESERVATION_TOO_FAR'],
    ])('answers 422 when the reservation %s', async (_case, start, hours, code) => {
      expect((await errorOf(book(london, start, hours), 422)).code).toBe(code);
    });

    it('checks the booking rules before the charger', async () => {
      const error = await errorOf(
        book('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10', '2027-01-10T10:00:00.000Z', 7),
        422,
      );

      expect(error.code).toBe('INVALID_DURATION');
    });

    it('answers 400 MISSING_CLIENT_ID without the X-Client-Id header', async () => {
      const pending = request(app.getHttpServer())
        .post('/api/reservations')
        .send({ chargerId: london, start: '2027-01-10T10:00:00.000Z', hours: 2 });

      expect((await errorOf(pending, 400)).code).toBe('MISSING_CLIENT_ID');
    });

    it.each([
      ['a start without Z', { start: '2027-01-10T10:00:00', hours: 2 }],
      ['hours as text', { start: '2027-01-10T10:00:00.000Z', hours: '2' }],
      ['no chargerId', { chargerId: undefined, start: '2027-01-10T10:00:00.000Z', hours: 2 }],
    ])('answers 400 VALIDATION_ERROR for a body with %s', async (_case, body) => {
      const pending = request(app.getHttpServer())
        .post('/api/reservations')
        .set('X-Client-Id', ALICE)
        .send({ chargerId: london, ...body });

      expect((await errorOf(pending, 400)).code).toBe('VALIDATION_ERROR');
    });

    it('saves nothing when a reservation is rejected', async () => {
      await book(london, '2027-01-10T10:15:00.000Z').expect(422);

      expect(await db.$count(reservations)).toBe(0);
    });
  });

  it('lets exactly one of two concurrent requests for the same time succeed', async () => {
    const responses = await Promise.all([
      book(london, '2027-01-10T10:00:00.000Z', 2, ALICE),
      book(london, '2027-01-10T10:00:00.000Z', 2, BOB),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await db.$count(reservations)).toBe(1);
  });
});
