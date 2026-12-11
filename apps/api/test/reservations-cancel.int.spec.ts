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
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';
const ALICE = '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f';
const BOB = '8d2e4f6a-1b3c-4d5e-8f7a-9b0c1d2e3f4a';

describe('DELETE /api/reservations/:id', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;
  let london: string;

  const cancel = (id: string, clientId = ALICE) =>
    request(app.getHttpServer()).delete(`/api/reservations/${id}`).set('X-Client-Id', clientId);

  /** Inserts a reservation of `clientId` on the London charger and returns its id. */
  const insert = async (
    start: string,
    end: string,
    clientId = ALICE,
    cancelledAt: Date | null = null,
  ) => {
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: london,
        clientId,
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

    expect(await stored(id)).toMatchObject({ status: 'CANCELLED', cancelledAt: new Date(NOW) });
  });

  it('frees the time for a new reservation and lists the cancelled one', async () => {
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z');
    await cancel(id).expect(204);

    await request(app.getHttpServer())
      .post('/api/reservations')
      .set('X-Client-Id', BOB)
      .send({ chargerId: london, start: '2027-01-10T10:00:00.000Z', hours: 2 })
      .expect(201);

    const listed = ReservationSchema.array().parse(
      (await request(app.getHttpServer()).get('/api/reservations').set('X-Client-Id', ALICE)).body,
    );
    expect(listed).toMatchObject([{ id, status: 'CANCELLED', cancelledAt: NOW }]);
  });

  it("answers 404 NOT_FOUND for another client's reservation and leaves it active", async () => {
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z', BOB);

    const error = await errorOf(cancel(id, ALICE), 404);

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
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z', ALICE, cancelledAt);

    await cancel(id).expect(204);

    expect(await stored(id)).toMatchObject({ status: 'CANCELLED', cancelledAt });
  });

  it('answers 204 for a cancelled reservation that would have started by now', async () => {
    const id = await insert(
      '2027-01-09T10:00:00Z',
      '2027-01-09T12:00:00Z',
      ALICE,
      new Date('2027-01-08T18:00:00Z'),
    );

    await cancel(id).expect(204);
  });

  it('answers 400 VALIDATION_ERROR for an id that is not a UUID', async () => {
    expect((await errorOf(cancel('abc'), 400)).code).toBe('VALIDATION_ERROR');
  });

  it('answers 400 MISSING_CLIENT_ID without the X-Client-Id header', async () => {
    const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z');

    const response = await request(app.getHttpServer())
      .delete(`/api/reservations/${id}`)
      .expect(400);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('MISSING_CLIENT_ID');
    expect(await stored(id)).toMatchObject({ status: 'ACTIVE' });
  });
});
