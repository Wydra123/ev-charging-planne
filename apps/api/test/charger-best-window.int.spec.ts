import { BestWindowResponseSchema, ErrorResponseSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { chargers, reservations } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { CarbonIntensityClient } from '../src/energy/carbon-intensity.client';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser } from './db/test-users';
import { loadGenerationFixture } from './fixtures/generation-fixture';
import { testClockModule } from './test-clock';

// Oracle (computed independently from the fixture): with 03:00–06:00 on 10 Dec taken, the cleanest
// 3-hour window is 06:00–09:00 at 70.65 %; without reservations it is 03:00–06:00 at 79.17 %.
describe('GET /api/chargers/:id/best-window', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;
  let london: string;
  let manchester: string;

  const bestWindow = (chargerId: string, hours: string) =>
    request(app.getHttpServer()).get(`/api/chargers/${chargerId}/best-window`).query({ hours });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        testDatabaseModule(db),
        testClockModule(new FixedClock('2026-12-09T13:40:00Z')),
        ReservationsModule,
      ],
    })
      .overrideProvider(CarbonIntensityClient)
      .useValue({ fetchGeneration: () => Promise.resolve(loadGenerationFixture()) })
      .compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    await resetDatabase(db);
    await seedChargers(db);
    const rows = await db.select({ id: chargers.id, code: chargers.code }).from(chargers);
    const idOf = (code: string) => rows.find((row) => row.code === code)?.id ?? '';
    london = idOf('LDN-01');
    manchester = idOf('MAN-01');
    const owner = await insertSignedInUser(db, 'alice@example.com');

    await db.insert(reservations).values([
      {
        chargerId: london,
        userId: owner.id,
        startAt: new Date('2026-12-10T03:00:00Z'),
        endAt: new Date('2026-12-10T06:00:00Z'),
      },
      // Cancelled: frees its time again.
      {
        chargerId: manchester,
        userId: owner.id,
        startAt: new Date('2026-12-10T03:00:00Z'),
        endAt: new Date('2026-12-10T06:00:00Z'),
        status: 'CANCELLED',
        cancelledAt: new Date('2026-12-09T10:00:00Z'),
      },
    ]);
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('skips the windows that overlap an active reservation of the charger', async () => {
    const response = await bestWindow(london, '3').expect(200);

    expect(BestWindowResponseSchema.parse(response.body).window).toEqual({
      start: '2026-12-10T06:00:00.000Z',
      end: '2026-12-10T09:00:00.000Z',
      hours: 3,
      cleanShare: 70.65,
    });
  });

  it('ignores cancelled reservations', async () => {
    const response = await bestWindow(manchester, '3').expect(200);

    expect(BestWindowResponseSchema.parse(response.body).window).toMatchObject({
      start: '2026-12-10T03:00:00.000Z',
      end: '2026-12-10T06:00:00.000Z',
      cleanShare: 79.17,
    });
  });

  it('answers 404 NOT_FOUND for an unknown charger', async () => {
    const response = await bestWindow('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10', '3').expect(404);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('NOT_FOUND');
  });

  it('answers 400 VALIDATION_ERROR for hours outside 1–6', async () => {
    const response = await bestWindow(london, '7').expect(400);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
  });
});
