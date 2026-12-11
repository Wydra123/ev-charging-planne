import { HealthResponseSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configureApp } from '../app.setup';
import { DRIZZLE } from '../database/database.tokens';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('GET /api/health', () => {
  let app: INestApplication<App> | undefined;

  async function startApp(execute: () => Promise<unknown>): Promise<INestApplication<App>> {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [HealthService, { provide: DRIZZLE, useValue: { execute: vi.fn(execute) } }],
    }).compile();

    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
    return app;
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('reports ok when the database answers', async () => {
    const server = (
      await startApp(() => Promise.resolve({ rows: [{ '?column?': 1 }] }))
    ).getHttpServer();

    const response = await request(server).get('/api/health').expect(200);

    const body = HealthResponseSchema.parse(response.body);
    expect(body).toMatchObject({ status: 'ok', db: 'ok' });
    expect(body.version).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('reports degraded when the database query fails', async () => {
    const server = (
      await startApp(() => Promise.reject(new Error('connection refused')))
    ).getHttpServer();

    const response = await request(server).get('/api/health').expect(200);

    expect(HealthResponseSchema.parse(response.body)).toMatchObject({
      status: 'degraded',
      db: 'error',
    });
  });

  it('serves health only under the /api prefix', async () => {
    const server = (await startApp(() => Promise.resolve({ rows: [] }))).getHttpServer();

    await request(server).get('/health').expect(404);
  });
});
