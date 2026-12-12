import { ErrorResponseSchema, MeSchema } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { AuthModule } from '../src/auth/auth.module';
import { SESSION_COOKIE_SECURE } from '../src/auth/auth.tokens';
import { FixedClock } from '../src/common/clock';
import { users } from '../src/database/schema';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

describe('PATCH /api/me (D-146, D-147, D-150)', () => {
  const { db, close } = connectTestDatabase();
  let app: INestApplication<App>;
  let kasia: SignedInUser;

  const update = (body: unknown, user: SignedInUser = kasia) =>
    request(app.getHttpServer())
      .patch('/api/me')
      .set('Cookie', user.cookie)
      .send(body as object);
  const stored = async (user: SignedInUser = kasia) => {
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    return row;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        testDatabaseModule(db),
        testClockModule(new FixedClock('2027-01-10T08:00:00Z')),
        AuthModule,
      ],
    })
      .overrideProvider(SESSION_COOKIE_SECURE)
      .useValue(true)
      .compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    await resetDatabase(db);
    kasia = await insertSignedInUser(db, 'kasia@example.com');
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('changes only the fields sent and returns the whole account', async () => {
    const response = await update({ theme: 'sakura', colorMode: 'dark' }).expect(200);

    expect(MeSchema.parse(response.body)).toEqual({
      id: kasia.id,
      email: 'kasia@example.com',
      firstName: 'kasia',
      lastName: null,
      phone: null,
      role: 'USER',
      theme: 'sakura',
      colorMode: 'dark',
      isDemo: false,
      remindLeadMin: 60,
    });
    const me = await request(app.getHttpServer()).get('/api/me').set('Cookie', kasia.cookie);
    expect(MeSchema.parse(me.body)).toMatchObject({ theme: 'sakura', colorMode: 'dark' });
  });

  it('saves the personal data with surrounding spaces removed', async () => {
    const response = await update({
      firstName: ' Kasia ',
      lastName: 'Dąbrowska ',
      phone: ' +44 7700 900123',
    }).expect(200);

    expect(MeSchema.parse(response.body)).toMatchObject({
      firstName: 'Kasia',
      lastName: 'Dąbrowska',
      phone: '+44 7700 900123',
      theme: 'classic',
    });
  });

  it('clears the last name and the phone with null', async () => {
    await update({ lastName: 'Dąbrowska', phone: '+44 7700 900123' }).expect(200);

    await update({ lastName: null, phone: null }).expect(200);

    expect(await stored()).toMatchObject({ firstName: 'kasia', lastName: null, phone: null });
  });

  it('changes nothing in other accounts', async () => {
    const bob = await insertSignedInUser(db, 'bob@example.com');

    await update({ firstName: 'Kasia', theme: 'paris' }).expect(200);

    expect(await stored(bob)).toMatchObject({ firstName: 'bob', theme: 'classic' });
  });

  describe('rejected with 400 VALIDATION_ERROR, changing nothing', () => {
    it.each([
      ['the e-mail', { email: 'kasia.new@example.com' }],
      ['the role', { role: 'ADMIN' }],
      ['the demo flag', { isDemo: true }],
      ['the password', { password: 'Charge#2027' }],
      ['an allowed field next to the e-mail', { theme: 'paris', email: 'kasia.new@example.com' }],
      ['no field at all', {}],
      ['an unknown theme', { theme: 'neon' }],
      ['an unknown colour mode', { colorMode: 'sepia' }],
      ['an empty first name', { firstName: '  ' }],
      ['a first name of null', { firstName: null }],
      ['a phone that is not a number', { phone: 'call me' }],
    ])('for %s', async (_case, body) => {
      const before = await stored();

      const response = await update(body).expect(400);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
      expect(await stored()).toEqual(before);
    });
  });

  describe('on the shared demo account (D-146)', () => {
    let demo: SignedInUser;

    beforeEach(async () => {
      demo = await insertSignedInUser(db, 'demo@example.com');
      await db.update(users).set({ isDemo: true }).where(eq(users.id, demo.id));
    });

    it.each([
      ['the first name', { firstName: 'Anna' }, ['firstName']],
      ['the last name', { lastName: null }, ['lastName']],
      ['the phone', { phone: '+44 7700 900999' }, ['phone']],
      ['the phone next to a theme', { phone: '+44 7700 900999', theme: 'paris' }, ['phone']],
    ])('answers 403 FORBIDDEN for %s and changes nothing', async (_case, body, fields) => {
      const before = await stored(demo);

      const response = await update(body, demo).expect(403);

      expect(ErrorResponseSchema.parse(response.body).error).toEqual({
        code: 'FORBIDDEN',
        message: 'The personal data of the demo account cannot be changed.',
        details: { fields },
      });
      expect(await stored(demo)).toEqual(before);
    });

    it('still changes the theme and the colour mode', async () => {
      const response = await update({ theme: 'sakura', colorMode: 'light' }, demo).expect(200);

      expect(MeSchema.parse(response.body)).toMatchObject({ theme: 'sakura', isDemo: true });
    });
  });

  it('answers 401 UNAUTHENTICATED without a session', async () => {
    const response = await request(app.getHttpServer())
      .patch('/api/me')
      .send({ theme: 'paris' })
      .expect(401);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
    expect(await stored()).toMatchObject({ theme: 'classic' });
  });

  it('requires JSON, like every request that changes data (D-152)', async () => {
    await request(app.getHttpServer())
      .patch('/api/me')
      .set('Cookie', kasia.cookie)
      .type('form')
      .send('theme=paris')
      .expect(400);

    expect(await stored()).toMatchObject({ theme: 'classic' });
  });
});
