import { ErrorResponseSchema, ReservationSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { chargers, reservations } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { chargerCode } from '../src/reservations/domain/charger-code';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

/** Ten minutes before the start of Alice's reservation. */
const NOW = '2027-01-10T18:50:00.000Z';
const START = '2027-01-10T19:00:00.000Z';

// King's Cross Rapid (LDN-01) in the seed, and a point 111 m north of it.
const AT_CHARGER = { lat: 51.5354, lng: -0.1245 };
const NEARBY = { lat: 51.5364, lng: -0.1245 };
// About 2.3 km away, like the design's example.
const FAR = { lat: 51.5154, lng: -0.1145 };

describe('POST /api/reservations/:id/check-in (D-149)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;
  let london: { id: string; codeSecret: string };
  let alice: SignedInUser;
  let bob: SignedInUser;
  let id: string;

  const checkIn = (body: object, user = alice, reservationId = id) =>
    request(app.getHttpServer())
      .post(`/api/reservations/${reservationId}/check-in`)
      .set('Cookie', user.cookie)
      .send(body);

  const errorOf = (body: unknown) => ErrorResponseSchema.parse(body).error;

  const stored = async () => {
    const [row] = await db.select().from(reservations).where(eq(reservations.id, id));
    return row;
  };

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
    const [charger] = await db
      .select({ id: chargers.id, codeSecret: chargers.codeSecret })
      .from(chargers)
      .where(eq(chargers.code, 'LDN-01'));
    london = charger ?? { id: '', codeSecret: '' };
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: london.id,
        userId: alice.id,
        startAt: new Date(START),
        endAt: new Date('2027-01-10T21:00:00.000Z'),
      })
      .returning({ id: reservations.id });
    id = row?.id ?? '';
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('confirms arrival by a location within 150 m, and stores the time but not the place', async () => {
    const response = await checkIn({ location: NEARBY }).expect(200);

    expect(ReservationSchema.parse(response.body)).toMatchObject({ id, checkedInAt: NOW });
    expect(await stored()).toMatchObject({
      checkedInAt: new Date(NOW),
      checkInMethod: 'LOCATION',
    });
  });

  it('confirms arrival by the code on the charger’s screen, also the one of the last 5 minutes', async () => {
    const previous = chargerCode(london.codeSecret, new Date('2027-01-10T18:47:00.000Z'));
    clock.set('2027-01-10T18:51:00.000Z');

    const response = await checkIn({ code: previous }).expect(200);

    expect(ReservationSchema.parse(response.body)).toMatchObject({
      checkedInAt: '2027-01-10T18:51:00.000Z',
    });
    expect(await stored()).toMatchObject({ checkInMethod: 'CODE' });
  });

  it('keeps the first confirmation when arrival is confirmed again', async () => {
    await checkIn({ location: AT_CHARGER }).expect(200);
    clock.set('2027-01-10T18:55:00.000Z');

    const again = await checkIn({ code: chargerCode(london.codeSecret, clock.now()) }).expect(200);

    expect(ReservationSchema.parse(again.body)).toMatchObject({ checkedInAt: NOW });
    expect(await stored()).toMatchObject({ checkInMethod: 'LOCATION' });
  });

  it('refuses a location too far away, saying how far (422)', async () => {
    const response = await checkIn({ location: FAR }).expect(422);

    expect(errorOf(response.body)).toMatchObject({
      code: 'TOO_FAR_FROM_CHARGER',
      details: { distanceM: expect.any(Number) as number, maxDistanceM: 150 },
    });
    expect(await stored()).toMatchObject({ checkedInAt: null });
  });

  it('refuses a wrong code, and after 5 of them any code (422, then 429)', async () => {
    const right = chargerCode(london.codeSecret, clock.now());
    const wrong = right === '0000' ? '0001' : '0000';

    for (const attemptsLeft of [4, 3, 2, 1, 0]) {
      const response = await checkIn({ code: wrong }).expect(422);
      expect(errorOf(response.body)).toMatchObject({
        code: 'INVALID_CHARGER_CODE',
        details: { attemptsLeft },
      });
    }
    const blocked = await checkIn({ code: right }).expect(429);

    expect(errorOf(blocked.body).code).toBe('TOO_MANY_ATTEMPTS');
    // The location still works.
    await checkIn({ location: AT_CHARGER }).expect(200);
  });

  it.each([
    ['2027-01-10T18:44:59.000Z', 'CHECK_IN_NOT_OPEN', { opensAt: '2027-01-10T18:45:00.000Z' }],
    ['2027-01-10T19:15:01.000Z', 'CHECK_IN_CLOSED', { closedAt: '2027-01-10T19:15:00.000Z' }],
  ])('refuses at %s, outside 15 minutes around the start (409 %s)', async (now, code, details) => {
    clock.set(now);

    const response = await checkIn({ location: AT_CHARGER }).expect(409);

    expect(errorOf(response.body)).toMatchObject({ code, details });
  });

  it('refuses a cancelled reservation (409)', async () => {
    await db
      .update(reservations)
      .set({ status: 'CANCELLED', cancelledAt: new Date('2027-01-10T12:00:00.000Z') })
      .where(eq(reservations.id, id));

    const response = await checkIn({ location: AT_CHARGER }).expect(409);

    expect(errorOf(response.body).code).toBe('RESERVATION_CANCELLED');
  });

  it('answers 404 for another user’s reservation and 400 for a wrong body', async () => {
    const other = await checkIn({ location: AT_CHARGER }, bob).expect(404);
    const both = await checkIn({ location: AT_CHARGER, code: '1234' }).expect(400);
    const short = await checkIn({ code: '123' }).expect(400);

    expect(errorOf(other.body).code).toBe('NOT_FOUND');
    expect(errorOf(both.body).code).toBe('VALIDATION_ERROR');
    expect(errorOf(short.body).code).toBe('VALIDATION_ERROR');
    expect(await stored()).toMatchObject({ checkedInAt: null, checkInFailures: 0 });
  });

  it('needs a session (401)', async () => {
    await request(app.getHttpServer())
      .post(`/api/reservations/${id}/check-in`)
      .send({ location: AT_CHARGER })
      .expect(401);
  });
});
