import { ErrorResponseSchema, MeSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { AuthModule } from '../src/auth/auth.module';
import { SESSION_TTL_MS } from '../src/auth/auth.service';
import { SESSION_COOKIE_SECURE } from '../src/auth/auth.tokens';
import { hashSessionToken } from '../src/auth/session-token';
import { FixedClock } from '../src/common/clock';
import { auditLog, sessions, users } from '../src/database/schema';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';
const KASIA = { firstName: 'Kasia', email: 'kasia@example.com', password: 'Charge#2026' };

/** `name=value` of the session cookie a response sets, for the next request's `Cookie` header. */
function sessionCookieOf(response: Response): string {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((value) => value.startsWith('ev_session='));
  if (!cookie) {
    throw new Error('The response sets no session cookie.');
  }
  return cookie.split(';')[0] ?? '';
}

describe('accounts and sessions (D-143)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  let app: INestApplication<App>;

  const http = () => request(app.getHttpServer());
  const register = (body: object = KASIA) => http().post('/api/auth/register').send(body);
  const login = (body: object = { email: KASIA.email, password: KASIA.password }) =>
    http().post('/api/auth/login').send(body);
  const me = (cookie?: string) => {
    const pending = http().get('/api/me');
    return cookie ? pending.set('Cookie', cookie) : pending;
  };
  const errorOf = (response: Response) => ErrorResponseSchema.parse(response.body).error;
  const blockKasia = () =>
    db
      .update(users)
      .set({ blockedAt: new Date(NOW) })
      .where(eq(users.email, KASIA.email));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), AuthModule],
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
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  describe('POST /api/auth/register', () => {
    it('creates the account, signs it in and returns it', async () => {
      const response = await register({ ...KASIA, email: '  Kasia@Example.com ' }).expect(201);

      expect(MeSchema.parse(response.body)).toEqual({
        id: expect.any(String) as unknown,
        email: 'kasia@example.com',
        firstName: 'Kasia',
        lastName: null,
        phone: null,
        role: 'USER',
        theme: 'classic',
        colorMode: 'system',
        isDemo: false,
        remindLeadMin: 60,
      });
      expect(response.body).not.toHaveProperty('passwordHash');
      await me(sessionCookieOf(response)).expect(200);
    });

    it('sets an HttpOnly, SameSite=Lax, Secure cookie that lasts 30 days', async () => {
      const response = await register().expect(201);

      const [cookie] = response.headers['set-cookie'] as unknown as string[];
      expect(cookie).toMatch(
        /^ev_session=[A-Za-z0-9_-]{43}; Path=\/; Expires=Tue, 09 Feb 2027 08:00:00 GMT; HttpOnly; SameSite=Lax; Secure$/,
      );
    });

    it('stores a hash of the session token and of the password, never the secrets', async () => {
      const response = await register().expect(201);
      const token = sessionCookieOf(response).slice('ev_session='.length);

      const [session] = await db.select().from(sessions);
      expect(session?.tokenHash).toBe(hashSessionToken(token));
      expect(session?.expiresAt).toEqual(new Date(Date.parse(NOW) + SESSION_TTL_MS));
      const [user] = await db.select().from(users);
      expect(user?.passwordHash).toMatch(/^scrypt\$/);
      expect(user?.passwordHash).not.toContain(KASIA.password);
    });

    it('rejects an e-mail that already has an account, whatever its case', async () => {
      await register().expect(201);

      const response = await register({ ...KASIA, email: 'KASIA@example.com' }).expect(409);

      expect(errorOf(response).code).toBe('EMAIL_TAKEN');
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('gives one account and one 409 for two concurrent sign-ups', async () => {
      const statuses = (await Promise.all([register(), register()])).map((r) => r.status).sort();

      expect(statuses).toEqual([201, 409]);
      expect(await db.select().from(users)).toHaveLength(1);
    });

    it('lists every broken password rule', async () => {
      const response = await register({ ...KASIA, password: 'chargeme' }).expect(400);

      expect(errorOf(response)).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: {
          issues: [
            { path: 'password', message: 'must contain an uppercase letter' },
            { path: 'password', message: 'must contain a digit' },
            { path: 'password', message: 'must contain a special character' },
          ],
        },
      });
      expect(await db.select().from(users)).toHaveLength(0);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await register().expect(201);
    });

    it('signs in with the right password, the e-mail in any case', async () => {
      const response = await login({ email: 'Kasia@EXAMPLE.com', password: KASIA.password }).expect(
        200,
      );

      expect(MeSchema.parse(response.body).email).toBe(KASIA.email);
      await me(sessionCookieOf(response)).expect(200);
    });

    it('answers a wrong password and an unknown e-mail in the same way', async () => {
      const wrongPassword = await login({ email: KASIA.email, password: 'Charge#2027' }).expect(
        401,
      );
      const unknownEmail = await login({ email: 'nobody@example.com', password: 'x' }).expect(401);

      expect(errorOf(wrongPassword)).toEqual({
        code: 'INVALID_CREDENTIALS',
        message: 'Wrong e-mail or password.',
      });
      expect(unknownEmail.body).toEqual(wrongPassword.body);
      expect(wrongPassword.headers['set-cookie']).toBeUndefined();
    });

    it('refuses an account an admin has blocked, after the right password, and logs why', async () => {
      await blockKasia();

      const response = await login().expect(403);

      expect(errorOf(response)).toEqual({
        code: 'ACCOUNT_BLOCKED',
        message: 'This account has been blocked by an admin.',
      });
      expect(response.headers['set-cookie']).toBeUndefined();
      const entries = await db.select().from(auditLog).where(eq(auditLog.action, 'auth.login'));
      expect(entries).toEqual([
        expect.objectContaining({ ok: false, actor: KASIA.email, details: { reason: 'blocked' } }),
      ]);
    });

    it('answers a wrong password of a blocked account like any other', async () => {
      await blockKasia();

      const response = await login({ email: KASIA.email, password: 'Charge#2027' }).expect(401);

      expect(errorOf(response).code).toBe('INVALID_CREDENTIALS');
    });

    it('drops the expired sessions of the user', async () => {
      clock.advance(SESSION_TTL_MS);

      await login().expect(200);

      const left = await db.select().from(sessions);
      expect(left).toHaveLength(1);
      expect(left[0]?.expiresAt.getTime()).toBeGreaterThan(clock.now().getTime());
    });
  });

  describe('activity log (D-203)', () => {
    it('keeps new accounts and sign-ins, failed ones with the e-mail tried', async () => {
      await register().expect(201);
      await register().expect(409);
      await login({ email: 'nobody@example.com', password: KASIA.password }).expect(401);
      await login({ email: KASIA.email, password: 'Wrong#2026' }).expect(401);
      await login().expect(200);

      const rows = await db
        .select({ action: auditLog.action, ok: auditLog.ok, actor: auditLog.actor })
        .from(auditLog);
      expect(rows).toHaveLength(5);
      expect(rows).toEqual(
        expect.arrayContaining([
          { action: 'auth.register', ok: true, actor: KASIA.email },
          { action: 'auth.register', ok: false, actor: KASIA.email },
          { action: 'auth.login', ok: false, actor: 'nobody@example.com' },
          { action: 'auth.login', ok: false, actor: KASIA.email },
          { action: 'auth.login', ok: true, actor: KASIA.email },
        ]),
      );
      expect(await db.selectDistinct({ source: auditLog.source }).from(auditLog)).toEqual([
        { source: 'AUTH' },
      ]);
    });
  });

  describe('GET /api/me', () => {
    it('rejects a request without a session', async () => {
      expect(errorOf(await me().expect(401)).code).toBe('UNAUTHENTICATED');
    });

    it('rejects an unknown token', async () => {
      await register().expect(201);

      await me(`ev_session=${'x'.repeat(43)}`).expect(401);
    });

    it('rejects the session of an account blocked meanwhile (D-221)', async () => {
      const cookie = sessionCookieOf(await register().expect(201));

      await blockKasia();

      expect(errorOf(await me(cookie).expect(401)).code).toBe('UNAUTHENTICATED');
    });

    it('accepts a session until it expires, not after', async () => {
      const cookie = sessionCookieOf(await register().expect(201));

      clock.advance(SESSION_TTL_MS - 1);
      await me(cookie).expect(200);
      clock.advance(1);
      await me(cookie).expect(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('ends the session and clears the cookie', async () => {
      const cookie = sessionCookieOf(await register().expect(201));

      const response = await http()
        .post('/api/auth/logout')
        .set('Cookie', cookie)
        .set('Content-Type', 'application/json')
        .expect(204);

      expect(response.headers['set-cookie']).toEqual([
        'ev_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax; Secure',
      ]);
      await me(cookie).expect(401);
      expect(await db.select().from(sessions)).toHaveLength(0);
    });

    it('succeeds without a session', async () => {
      await http().post('/api/auth/logout').set('Content-Type', 'application/json').expect(204);
    });
  });

  describe('Content-Type (D-152)', () => {
    it.each([
      ['text/plain', 'text/plain'],
      ['a form', 'application/x-www-form-urlencoded'],
    ])('rejects a POST sent as %s', async (_case, type) => {
      const response = await http()
        .post('/api/auth/login')
        .set('Content-Type', type)
        .send(JSON.stringify({ email: KASIA.email, password: KASIA.password }))
        .expect(400);

      expect(errorOf(response)).toEqual({
        code: 'VALIDATION_ERROR',
        message: 'Content-Type must be application/json.',
      });
    });

    it('rejects a POST without a body and without the type', async () => {
      await http().post('/api/auth/logout').expect(400);
    });

    it('accepts JSON with a charset', async () => {
      await register().expect(201);

      await http()
        .post('/api/auth/login')
        .set('Content-Type', 'application/json; charset=utf-8')
        .send(JSON.stringify({ email: KASIA.email, password: KASIA.password }))
        .expect(200);
    });
  });
});
