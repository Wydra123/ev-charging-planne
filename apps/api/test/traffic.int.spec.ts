import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { ChargersModule } from '../src/chargers/chargers.module';
import { FixedClock } from '../src/common/clock';
import { apiTraffic } from '../src/database/schema';
import { TrafficRecorder } from '../src/traffic/traffic-recorder';
import { TrafficModule } from '../src/traffic/traffic.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { testClockModule } from './test-clock';

describe('API traffic (D-204)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock('2027-01-10T08:52:00Z');
  let app: INestApplication<App>;
  let recorder: TrafficRecorder;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), ChargersModule, TrafficModule],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
    recorder = app.get(TrafficRecorder);
  });

  beforeEach(async () => {
    await resetDatabase(db);
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('counts the requests of each hour and adds later counts to the same hour', async () => {
    await http().get('/api/chargers').expect(200);
    await http().get('/api/chargers/LDN-01').expect(400);
    await recorder.flush();
    await http().get('/api/chargers').expect(200);
    await recorder.flush();

    const [hour] = await db.select().from(apiTraffic);
    expect(hour).toMatchObject({
      hour: new Date('2027-01-10T08:00:00Z'),
      requests: 3,
      clientErrors: 1,
      serverErrors: 0,
    });
  });

  it('keeps the latest requests without their query strings', async () => {
    await http().get('/api/chargers').query({ near: '51.5074,-0.1278' }).expect(200);

    expect(recorder.recent()[0]).toMatchObject({
      at: new Date('2027-01-10T08:52:00Z'),
      method: 'GET',
      path: '/api/chargers',
      status: 200,
      actor: null,
    });
  });
});
