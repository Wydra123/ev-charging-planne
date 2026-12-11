import { ChargerSchema, ErrorResponseSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { ChargersModule } from '../src/chargers/chargers.module';
import { SAMPLE_CHARGERS } from '../src/database/seed/sample-chargers';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';

describe('chargers endpoints', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), ChargersModule],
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

    it('returns an empty list when there are no chargers', async () => {
      await request(server()).get('/api/chargers').expect(200, []);
    });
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
});
