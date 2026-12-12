import {
  ChargerNearSchema,
  ChargerSchema,
  ChargerScreenSchema,
  ErrorResponseSchema,
} from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { configureApp } from '../src/app.setup';
import { ChargersModule } from '../src/chargers/chargers.module';
import { FixedClock } from '../src/common/clock';
import { chargers as chargersTable } from '../src/database/schema';
import { SAMPLE_CHARGERS } from '../src/database/seed/sample-chargers';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { chargerCode } from '../src/reservations/domain/charger-code';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { testClockModule } from './test-clock';

describe('chargers endpoints', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;
  const server = () => app.getHttpServer();
  const clock = new FixedClock('2027-01-10T08:52:00Z');

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), ChargersModule],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    await resetDatabase(db);
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  describe('GET /api/chargers', () => {
    it('lists all chargers ordered by code', async () => {
      await seedChargers(db);

      const response = await request(server()).get('/api/chargers').expect(200);

      const chargers = ChargerSchema.array().parse(response.body);
      expect(chargers.map((charger) => charger.code)).toEqual([
        'BRS-01',
        'CDF-01',
        'EDI-01',
        'LDN-01',
        'MAN-01',
      ]);
      expect(chargers.find((charger) => charger.code === 'CDF-01')).toMatchObject(
        SAMPLE_CHARGERS.find((charger) => charger.code === 'CDF-01') ?? {},
      );
    });

    it('never sends the key of a charger’s check-in code (D-197)', async () => {
      await seedChargers(db);

      const response = await request(server()).get('/api/chargers').expect(200);

      const [first] = z.array(z.record(z.string(), z.unknown())).parse(response.body);
      expect(Object.keys(first ?? {}).sort()).toEqual(
        ['address', 'city', 'code', 'id', 'lat', 'lng', 'name', 'powerKw'].sort(),
      );
    });

    it('returns an empty list when there are no chargers', async () => {
      await request(server()).get('/api/chargers').expect(200, []);
    });

    // Oracle (haversine computed separately) from Birmingham city centre, 52.4862,-1.8904.
    it('lists the chargers from the nearest to `near`, with their distances', async () => {
      await seedChargers(db);

      const response = await request(server())
        .get('/api/chargers')
        .query({ near: '52.4862,-1.8904' })
        .expect(200);

      const chargers = ChargerNearSchema.array().parse(response.body);
      expect(chargers.map((charger) => [charger.code, charger.distanceKm])).toEqual([
        ['MAN-01', 112.8],
        ['BRS-01', 124.6],
        ['CDF-01', 142.8],
        ['LDN-01', 160.6],
        ['EDI-01', 394.4],
      ]);
    });

    it('lists the chargers without distances when `near` is not given', async () => {
      await seedChargers(db);

      const response = await request(server()).get('/api/chargers').expect(200);

      // Strict: a charger with any other field, such as `distanceKm`, fails.
      expect(ChargerSchema.strict().array().safeParse(response.body).success).toBe(true);
    });

    it.each(['London', '52.4862', '91,0', '0,181', '52.4862, -1.8904', ''])(
      'answers 400 VALIDATION_ERROR for near=%s',
      async (near) => {
        const response = await request(server()).get('/api/chargers').query({ near }).expect(400);

        const { error } = ErrorResponseSchema.parse(response.body);
        expect(error.code).toBe('VALIDATION_ERROR');
        expect(error.details).toEqual({
          issues: [expect.objectContaining({ path: expect.stringMatching(/^near/) as unknown })],
        });
      },
    );
  });

  describe('GET /api/chargers/:id', () => {
    it('returns the charger', async () => {
      await seedChargers(db);
      const listed = ChargerSchema.array().parse(
        (await request(server()).get('/api/chargers')).body,
      );
      const london = listed.find((charger) => charger.code === 'LDN-01');

      const response = await request(server()).get(`/api/chargers/${london?.id}`).expect(200);

      expect(ChargerSchema.parse(response.body)).toEqual(london);
    });

    it('answers 404 NOT_FOUND for an unknown id', async () => {
      const id = '0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10';

      const response = await request(server()).get(`/api/chargers/${id}`).expect(404);

      expect(ErrorResponseSchema.parse(response.body).error).toMatchObject({
        code: 'NOT_FOUND',
        details: { chargerId: id },
      });
    });

    it('answers 400 VALIDATION_ERROR for an id that is not a UUID', async () => {
      const response = await request(server()).get('/api/chargers/LDN-01').expect(400);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/chargers/:id/screen', () => {
    it('shows the charger’s current arrival code and when it changes (D-199)', async () => {
      await seedChargers(db);
      const [london] = await db
        .select({ id: chargersTable.id, codeSecret: chargersTable.codeSecret })
        .from(chargersTable)
        .where(eq(chargersTable.code, 'LDN-01'));

      const response = await request(server())
        .get(`/api/chargers/${london?.id}/screen`)
        .expect(200)
        .expect('Cache-Control', 'no-store');

      expect(ChargerScreenSchema.strict().parse(response.body)).toEqual({
        chargerCode: 'LDN-01',
        code: chargerCode(london?.codeSecret ?? '', clock.now()),
        validUntil: '2027-01-10T08:55:00.000Z',
      });
    });

    it('answers 404 NOT_FOUND for an unknown id', async () => {
      const id = '0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10';

      const response = await request(server()).get(`/api/chargers/${id}/screen`).expect(404);

      expect(ErrorResponseSchema.parse(response.body).error).toMatchObject({
        code: 'NOT_FOUND',
        details: { chargerId: id },
      });
    });

    it('answers 400 VALIDATION_ERROR for an id that is not a UUID', async () => {
      const response = await request(server()).get('/api/chargers/LDN-01/screen').expect(400);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
    });
  });
});
