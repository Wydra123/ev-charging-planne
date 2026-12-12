import { ErrorResponseSchema, ReservationSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { auditLog, chargers, reservations, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';

describe('POST /api/reservations', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;
  let london: string;
  let manchester: string;
  let alice: SignedInUser;
  let bob: SignedInUser;

  /** Books `chargerId` for `user` from `start` (ISO) for `hours`. */
  const book = (chargerId: string, start: string, hours = 2, user = alice) =>
    request(app.getHttpServer())
      .post('/api/reservations')
      .set('Cookie', user.cookie)
      .send({ chargerId, start, hours });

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
    const rows = await db.select({ id: chargers.id, code: chargers.code }).from(chargers);
    const idOf = (code: string) => rows.find((row) => row.code === code)?.id ?? '';
    london = idOf('LDN-01');
    manchester = idOf('MAN-01');
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  /** The saved reminder time of a reservation from a response body. */
  async function remindAtOf(body: unknown): Promise<Date | null | undefined> {
    const [row] = await db
      .select({ remindAt: reservations.remindAt })
      .from(reservations)
      .where(eq(reservations.id, ReservationSchema.parse(body).id));
    return row?.remindAt;
  }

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

    it('saves the reservation for the signed-in user', async () => {
      const response = await book(london, '2027-01-10T10:00:00.000Z').expect(201);

      const [row] = await db
        .select()
        .from(reservations)
        .where(eq(reservations.id, ReservationSchema.parse(response.body).id));
      expect(row).toMatchObject({ chargerId: london, userId: alice.id, status: 'ACTIVE' });
    });

    it('schedules the reminder by the lead of the account', async () => {
      await db.update(users).set({ remindLeadMin: 1440 }).where(eq(users.id, bob.id));

      const forAlice = await book(london, '2027-01-10T10:00:00.000Z').expect(201);
      const forBob = await book(manchester, '2027-01-12T10:00:00.000Z', 2, bob).expect(201);

      expect(await remindAtOf(forAlice.body)).toEqual(new Date('2027-01-10T09:00:00.000Z'));
      expect(await remindAtOf(forBob.body)).toEqual(new Date('2027-01-11T10:00:00.000Z'));
    });

    it('schedules no reminder when its time has already come', async () => {
      const response = await book(london, '2027-01-10T08:30:00.000Z').expect(201);

      expect(await remindAtOf(response.body)).toBeNull();
    });

    it('keeps the reminder time with reminders off in the account, for when they are on again', async () => {
      await db.update(users).set({ remindLeadMin: null }).where(eq(users.id, alice.id));

      const response = await book(london, '2027-01-10T10:00:00.000Z').expect(201);

      expect(await remindAtOf(response.body)).toEqual(new Date('2027-01-10T09:00:00.000Z'));
    });

    it('allows a reservation that starts when another one ends', async () => {
      await book(london, '2027-01-10T10:00:00.000Z', 2).expect(201);

      await book(london, '2027-01-10T12:00:00.000Z', 2, bob).expect(201);
    });

    it('allows the same time on a different charger', async () => {
      await book(london, '2027-01-10T10:00:00.000Z').expect(201);

      await book(manchester, '2027-01-10T10:00:00.000Z', 2, bob).expect(201);
    });

    it('allows a time freed by a cancelled reservation', async () => {
      await book(london, '2027-01-10T10:00:00.000Z').expect(201);
      await db
        .update(reservations)
        .set({ status: 'CANCELLED', cancelledAt: new Date(NOW) })
        .where(eq(reservations.chargerId, london));

      await book(london, '2027-01-10T10:00:00.000Z', 2, bob).expect(201);
    });
  });

  describe('rejected', () => {
    /** Error body of a response with the given status. */
    const errorOf = async (pending: ReturnType<typeof book>, status: number) =>
      ErrorResponseSchema.parse((await pending.expect(status)).body).error;

    it('answers 409 SLOT_TAKEN with the conflicting range and no user data', async () => {
      await book(london, '2027-01-10T10:00:00.000Z', 3).expect(201);

      const error = await errorOf(book(london, '2027-01-10T12:00:00.000Z', 2, bob), 409);

      expect(error).toEqual({
        code: 'SLOT_TAKEN',
        message: 'The charger is already reserved at this time.',
        details: {
          conflict: { start: '2027-01-10T10:00:00.000Z', end: '2027-01-10T13:00:00.000Z' },
        },
      });
      // The database caught the overlap: the admin's activity log shows it (D-203).
      expect(
        await db
          .select({ source: auditLog.source, action: auditLog.action, details: auditLog.details })
          .from(auditLog),
      ).toEqual([{ source: 'DB', action: 'db.slotTaken', details: { charger: 'LDN-01' } }]);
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

    it('answers 401 UNAUTHENTICATED without a session cookie, before looking at the body', async () => {
      const pending = request(app.getHttpServer())
        .post('/api/reservations')
        .send({ chargerId: london, start: '2027-01-10T10:00:00', hours: 7 });

      expect((await errorOf(pending, 401)).code).toBe('UNAUTHENTICATED');
      expect(await db.$count(reservations)).toBe(0);
    });

    it.each([
      ['a start without Z', { start: '2027-01-10T10:00:00', hours: 2 }],
      ['hours as text', { start: '2027-01-10T10:00:00.000Z', hours: '2' }],
      ['no chargerId', { chargerId: undefined, start: '2027-01-10T10:00:00.000Z', hours: 2 }],
    ])('answers 400 VALIDATION_ERROR for a body with %s', async (_case, body) => {
      const pending = request(app.getHttpServer())
        .post('/api/reservations')
        .set('Cookie', alice.cookie)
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
      book(london, '2027-01-10T10:00:00.000Z', 2, alice),
      book(london, '2027-01-10T10:00:00.000Z', 2, bob),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await db.$count(reservations)).toBe(1);
  });
});
