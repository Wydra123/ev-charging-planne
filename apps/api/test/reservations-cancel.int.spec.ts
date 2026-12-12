import { ErrorResponseSchema, ReservationSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { chargers, reservations, sessions } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';

describe('DELETE /api/reservations/:id', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;
  let london: string;
  let alice: SignedInUser;
  let bob: SignedInUser;

  const cancel = (id: string, user = alice) =>
    request(app.getHttpServer()).delete(`/api/reservations/${id}`).set('Cookie', user.cookie);

  /** Inserts a reservation of `owner` on the London charger and returns its id. */
  const insert = async (
    start: string,
    end: string,
    owner = alice,
    cancelledAt: Date | null = null,
  ) => {
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: london,
        userId: owner.id,
        startAt: new Date(start),
        endAt: new Date(end),
        status: cancelledAt ? 'CANCELLED' : 'ACTIVE',
        cancelledAt,
      })
      .returning({ id: reservations.id });
    return row?.id ?? '';
  };

  const stored = async (id: string) => {
    const [row] = await db.select().from(reservations).where(eq(reservations.id, id));
    return row;
  };

  const errorOf = async (pending: ReturnType<typeof cancel>, status: number) =>
    ErrorResponseSchema.parse((await pending.expect(status)).body).error;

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

  it('cancels an own reservation before it starts and keeps it as CANCELLED', async () => {
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z');

    await cancel(id).expect(204, '');

    expect(await stored(id)).toMatchObject({
      status: 'CANCELLED',
      cancelledAt: new Date(NOW),
      cancelledBy: 'USER',
    });
  });

  it('frees the time for a new reservation and lists the cancelled one', async () => {
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z');
    await cancel(id).expect(204);

    await request(app.getHttpServer())
      .post('/api/reservations')
      .set('Cookie', bob.cookie)
      .send({ chargerId: london, start: '2027-01-10T10:00:00.000Z', hours: 2 })
      .expect(201);

    const listed = ReservationSchema.array().parse(
      (await request(app.getHttpServer()).get('/api/reservations').set('Cookie', alice.cookie))
        .body,
    );
    expect(listed).toMatchObject([{ id, status: 'CANCELLED', cancelledAt: NOW }]);
  });

  it("answers 404 NOT_FOUND for another user's reservation and leaves it active", async () => {
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z', bob);

    const error = await errorOf(cancel(id, alice), 404);

    expect(error).toMatchObject({ code: 'NOT_FOUND', details: { reservationId: id } });
    expect(await stored(id)).toMatchObject({ status: 'ACTIVE', cancelledAt: null });
  });

  it('answers 404 NOT_FOUND for an unknown id', async () => {
    const error = await errorOf(cancel('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10'), 404);

    expect(error.code).toBe('NOT_FOUND');
  });

  it.each([
    ['starts right now', '2027-01-10T08:00:00Z', '2027-01-10T10:00:00Z'],
    ['is in progress', '2027-01-10T07:00:00Z', '2027-01-10T09:00:00Z'],
    ['has ended', '2027-01-09T10:00:00Z', '2027-01-09T12:00:00Z'],
  ])(
    'answers 409 RESERVATION_STARTED for a reservation that %s and leaves it active',
    async (_case, start, end) => {
      const id = await insert(start, end);

      const error = await errorOf(cancel(id), 409);

      expect(error).toEqual({
        code: 'RESERVATION_STARTED',
        message: 'The reservation has already started and cannot be cancelled.',
        details: { start: new Date(start).toISOString() },
      });
      expect(await stored(id)).toMatchObject({ status: 'ACTIVE', cancelledAt: null });
    },
  );

  it('answers 204 again for an already cancelled reservation without changing it', async () => {
    const cancelledAt = new Date('2027-01-09T18:00:00Z');
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z', alice, cancelledAt);

    await cancel(id).expect(204);

    expect(await stored(id)).toMatchObject({ status: 'CANCELLED', cancelledAt });
  });

  it('answers 204 for a cancelled reservation that would have started by now', async () => {
    const id = await insert(
      '2027-01-09T10:00:00Z',
      '2027-01-09T12:00:00Z',
      alice,
      new Date('2027-01-08T18:00:00Z'),
    );

    await cancel(id).expect(204);
  });

  it('answers 400 VALIDATION_ERROR for an id that is not a UUID', async () => {
    expect((await errorOf(cancel('abc'), 400)).code).toBe('VALIDATION_ERROR');
  });

  it('answers 401 UNAUTHENTICATED without a session cookie and leaves the reservation active', async () => {
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z');

    const response = await request(app.getHttpServer())
      .delete(`/api/reservations/${id}`)
      .expect(401);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
    expect(await stored(id)).toMatchObject({ status: 'ACTIVE' });
  });

  it('answers 401 UNAUTHENTICATED for a session that has ended', async () => {
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z');
    await db.delete(sessions).where(eq(sessions.userId, alice.id));

    expect((await errorOf(cancel(id), 401)).code).toBe('UNAUTHENTICATED');
  });
});
