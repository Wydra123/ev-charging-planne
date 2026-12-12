import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ActivityListSchema, AdminOverviewSchema, ErrorResponseSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { AdminModule } from '../src/admin/admin.module';
import { ADMIN_CONFIG } from '../src/admin/admin.tokens';
import { configureApp } from '../src/app.setup';
import { ChargersModule } from '../src/chargers/chargers.module';
import { FixedClock } from '../src/common/clock';
import { auditLog, chargers, reservations, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { CarbonIntensityClient } from '../src/energy/carbon-intensity.client';
import { FakeMailer } from '../src/mail/fake.mailer';
import { Mailer } from '../src/mail/mailer';
import { TrafficRecorder } from '../src/traffic/traffic-recorder';
import { MIGRATIONS_FOLDER } from './db/migrations-folder';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { loadGenerationFixture } from './fixtures/generation-fixture';
import { testClockModule } from './test-clock';

// Midday in London (GMT in December), so the UK day is the UTC day.
const STARTED = '2026-12-10T12:00:00.000Z';
const NOW = '2026-12-10T12:30:00.000Z';
// Every migration of the journal is applied by the global setup.
const MIGRATIONS = z
  .object({ entries: z.array(z.unknown()) })
  .parse(JSON.parse(readFileSync(join(MIGRATIONS_FOLDER, 'meta', '_journal.json'), 'utf8')))
  .entries.length;

describe('admin overview and activity (D-205)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(STARTED);
  let app: INestApplication<App>;
  let recorder: TrafficRecorder;
  let admin: SignedInUser;
  let kasia: SignedInUser;
  let london: string;
  const http = () => request(app.getHttpServer());

  /** A reservation of Kasia's at London, between two UTC times. */
  async function reserve(
    start: string,
    end: string,
    values: Partial<typeof reservations.$inferInsert> = {},
  ): Promise<void> {
    await db.insert(reservations).values({
      chargerId: london,
      userId: kasia.id,
      startAt: new Date(start),
      endAt: new Date(end),
      ...values,
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), ChargersModule, AdminModule],
    })
      .overrideProvider(Mailer)
      .useValue(new FakeMailer())
      .overrideProvider(ADMIN_CONFIG)
      .useValue({ appUrl: 'https://ev.example.com' })
      .overrideProvider(CarbonIntensityClient)
      .useValue({ fetchGeneration: () => Promise.resolve(loadGenerationFixture()) })
      .compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
    recorder = app.get(TrafficRecorder);
  });

  beforeEach(async () => {
    clock.set(NOW);
    // Counts of an earlier test must not land in this one's empty table.
    await recorder.flush();
    await resetDatabase(db);
    await seedChargers(db);
    const [charger] = await db
      .select({ id: chargers.id })
      .from(chargers)
      .where(eq(chargers.code, 'LDN-01'));
    london = charger?.id ?? '';
    admin = await insertSignedInUser(db, 'anna@example.com');
    await db.update(users).set({ role: 'ADMIN' }).where(eq(users.id, admin.id));
    kasia = await insertSignedInUser(db, 'kasia@example.com');
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it.each(['/api/admin/overview', '/api/admin/activity'])(
    'answers 401 at %s without a session',
    async (path) => {
      await http().get(path).expect(401);
    },
  );

  it.each(['/api/admin/overview', '/api/admin/activity'])(
    'answers 403 at %s for an account that is not an admin',
    async (path) => {
      const response = await http().get(path).set('Cookie', kasia.cookie).expect(403);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('FORBIDDEN');
    },
  );

  it('reports the traffic, the database, today’s reservations, e-mails and jobs', async () => {
    await reserve('2026-12-10T12:00:00Z', '2026-12-10T14:00:00Z');
    await reserve('2026-12-10T08:00:00Z', '2026-12-10T10:00:00Z', { status: 'NO_SHOW' });
    await reserve('2026-12-10T15:00:00Z', '2026-12-10T16:00:00Z', {
      status: 'CANCELLED',
      cancelledAt: new Date('2026-12-10T09:00:00Z'),
    });
    await reserve('2026-12-11T12:00:00Z', '2026-12-11T14:00:00Z');
    const mail = { source: 'MAIL', action: 'mail.reminder', ok: true } as const;
    await db.insert(auditLog).values([
      { ...mail, at: new Date('2026-12-10T07:00:00Z') },
      { ...mail, at: new Date('2026-12-10T08:00:00Z') },
      { ...mail, at: new Date('2026-12-10T09:00:00Z'), ok: false },
      // Yesterday, before UTC midnight: not today's.
      { ...mail, at: new Date('2026-12-09T23:59:00Z') },
      {
        source: 'CRON',
        action: 'cron.reminders',
        ok: true,
        at: new Date('2026-12-10T12:15:00Z'),
        details: { sent: 2, failed: 1 },
      },
    ]);
    await http().get('/api/chargers').expect(200);
    await http().get('/api/chargers/LDN-01').expect(400);
    await http().get('/api/energy/mix').expect(200);

    const response = await http()
      .get('/api/admin/overview')
      .set('Cookie', admin.cookie)
      .expect(200);

    expect(response.headers['cache-control']).toBe('no-store');
    const overview = AdminOverviewSchema.parse(response.body);
    expect(overview.generatedAt).toBe(NOW);
    // The requests of the last minute were still in memory; the overview saves them first.
    expect(overview.traffic).toMatchObject({ requests: 3, clientErrors: 1, serverErrors: 0 });
    expect(overview.traffic.hours.at(-1)).toMatchObject({
      hour: '2026-12-10T12:00:00.000Z',
      requests: 3,
    });
    expect(overview.database).toMatchObject({ ok: true, migrations: MIGRATIONS });
    expect(overview.database.pingMs).toEqual(expect.any(Number));
    expect(overview.database.sizeBytes).toBeGreaterThan(0);
    expect(overview.database.connections).toBeGreaterThan(0);
    expect(overview.reservationsToday).toEqual({ total: 2, ongoing: 1, noShows: 1 });
    expect(overview.mail).toEqual({
      delivers: true,
      sentToday: 2,
      failedToday: 1,
      dailyLimit: 100,
    });
    expect(overview.api).toEqual({ version: expect.any(String) as unknown, startedAt: STARTED });
    expect(overview.carbonIntensity).toEqual({ fetchedAt: NOW, failedAt: null });
    expect(overview.jobs).toEqual({
      reminders: { at: '2026-12-10T12:15:00.000Z', ok: true, details: { sent: 2, failed: 1 } },
      noShows: null,
    });
  });

  it('merges the log with the latest requests, newest first, leaving out its own', async () => {
    await db.insert(auditLog).values([
      {
        source: 'AUTH',
        action: 'auth.login',
        ok: true,
        at: new Date('2026-12-10T12:50:00Z'),
        actor: kasia.email,
      },
      { source: 'MAIL', action: 'mail.reminder', ok: true, at: new Date('2026-12-10T12:55:00Z') },
    ]);
    clock.set('2026-12-10T13:00:00Z');
    await http().get('/api/chargers').expect(200);
    await http().get('/api/admin/overview').set('Cookie', admin.cookie).expect(200);

    const response = await http()
      .get('/api/admin/activity')
      .query({ limit: 3 })
      .set('Cookie', admin.cookie)
      .expect(200);

    const { entries } = ActivityListSchema.parse(response.body);
    expect(entries).toEqual([
      {
        at: '2026-12-10T13:00:00.000Z',
        source: 'API',
        action: 'api.request',
        ok: true,
        actor: null,
        details: {
          method: 'GET',
          path: '/api/chargers',
          status: 200,
          ms: expect.any(Number) as unknown,
        },
      },
      {
        at: '2026-12-10T12:55:00.000Z',
        source: 'MAIL',
        action: 'mail.reminder',
        ok: true,
        actor: null,
        details: {},
      },
      {
        at: '2026-12-10T12:50:00.000Z',
        source: 'AUTH',
        action: 'auth.login',
        ok: true,
        actor: kasia.email,
        details: {},
      },
    ]);
  });

  it('keeps only the source asked for', async () => {
    await db.insert(auditLog).values([
      { source: 'AUTH', action: 'auth.login', ok: true, at: new Date('2026-12-10T12:10:00Z') },
      { source: 'MAIL', action: 'mail.reminder', ok: true, at: new Date('2026-12-10T12:20:00Z') },
    ]);
    await http().get('/api/chargers').expect(200);

    const response = await http()
      .get('/api/admin/activity')
      .query({ source: 'AUTH' })
      .set('Cookie', admin.cookie)
      .expect(200);

    const { entries } = ActivityListSchema.parse(response.body);
    expect(entries.map((entry) => entry.action)).toEqual(['auth.login']);
  });

  it('rejects a source the log does not have', async () => {
    const response = await http()
      .get('/api/admin/activity')
      .query({ source: 'SMS' })
      .set('Cookie', admin.cookie)
      .expect(400);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
  });
});
