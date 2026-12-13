import { ErrorResponseSchema, MeSchema, ReservationSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { AuthModule } from '../src/auth/auth.module';
import { SESSION_COOKIE_SECURE } from '../src/auth/auth.tokens';
import { DEMO_ACCOUNT } from '../src/auth/demo-account';
import { FixedClock } from '../src/common/clock';
import { sessions, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { seedDemoAccount } from '../src/database/seed/seed-demo-account';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';
const DAY_MS = 24 * 60 * 60 * 1000;

/** `name=value` of the session cookie a response sets, for the next request's `Cookie` header. */
function sessionCookieOf(response: Response): string {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.find((value) => value.startsWith('ev_session='))?.split(';')[0] ?? '';
}

describe('POST /api/auth/demo (D-146)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;

  const http = () => request(app.getHttpServer());
  const enterDemo = () => http().post('/api/auth/demo').set('Content-Type', 'application/json');
  const demoSessions = async () =>
    db
      .select({ expiresAt: sessions.expiresAt })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(users.isDemo, true));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), AuthModule, ReservationsModule],
    })
      .overrideProvider(SESSION_COOKIE_SECURE)
      .useValue(true)
      .compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    clock.set(NOW);
    await resetDatabase(db);
    await seedChargers(db);
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  describe('with the demo account seeded', () => {
    beforeEach(async () => {
      await seedDemoAccount(db, new Date(NOW));
    });

    it('signs in without a password and returns the demo account', async () => {
      const response = await enterDemo().expect(200);

      expect(MeSchema.parse(response.body)).toMatchObject({ ...DEMO_ACCOUNT, isDemo: true });
      const me = await http().get('/api/me').set('Cookie', sessionCookieOf(response));
      expect(MeSchema.parse(me.body).isDemo).toBe(true);
    });

    it('shows the demo reservations to the visitor', async () => {
      const cookie = sessionCookieOf(await enterDemo().expect(200));

      const response = await http().get('/api/reservations').set('Cookie', cookie).expect(200);

      expect(ReservationSchema.array().parse(response.body)).toHaveLength(5);
    });

    it('gives a session of one day, in the cookie and in the database', async () => {
      const response = await enterDemo().expect(200);

      const expires = new Date(NOW).getTime() + DAY_MS;
      expect(response.headers['set-cookie']?.[0]).toContain(
        `Expires=${new Date(expires).toUTCString()}`,
      );
      expect(await demoSessions()).toEqual([{ expiresAt: new Date(expires) }]);
    });

    it('gives every visit its own session and drops the expired ones', async () => {
      await enterDemo().expect(200);
      await enterDemo().expect(200);
      expect(await demoSessions()).toHaveLength(2);

      clock.advance(DAY_MS + 1);
      await enterDemo().expect(200);

      expect(await demoSessions()).toEqual([
        { expiresAt: new Date(new Date(NOW).getTime() + 2 * DAY_MS + 1) },
      ]);
    });

    it('cannot be entered with a password through the ordinary login', async () => {
      const response = await http()
        .post('/api/auth/login')
        .send({ email: DEMO_ACCOUNT.email, password: 'Charge#2026' })
        .expect(401);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('INVALID_CREDENTIALS');
    });

    it('answers 403 ACCOUNT_BLOCKED while an admin has blocked it (D-221)', async () => {
      await db
        .update(users)
        .set({ blockedAt: new Date(NOW) })
        .where(eq(users.email, DEMO_ACCOUNT.email));

      const response = await enterDemo().expect(403);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('ACCOUNT_BLOCKED');
      expect(await demoSessions()).toHaveLength(0);
    });

    it('requires JSON, like every POST (D-152)', async () => {
      await http().post('/api/auth/demo').expect(400);

      expect(await demoSessions()).toHaveLength(0);
    });
  });

  it('answers 404 NOT_FOUND before the seed has created the demo account', async () => {
    const response = await enterDemo().expect(404);

    expect(ErrorResponseSchema.parse(response.body).error).toEqual({
      code: 'NOT_FOUND',
      message: 'The demo account is not set up.',
    });
  });

  it('does not let an ordinary account with the demo e-mail in without a password', async () => {
    await insertSignedInUser(db, DEMO_ACCOUNT.email);

    await enterDemo().expect(404);
  });
});
