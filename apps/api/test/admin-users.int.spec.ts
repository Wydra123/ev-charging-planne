import { AdminUserSchema, ErrorResponseSchema } from '@ev/shared';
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
import { SESSION_COOKIE_NAME } from '../src/auth/session-cookie';
import { createSessionToken, hashSessionToken } from '../src/auth/session-token';
import { FixedClock } from '../src/common/clock';
import { auditLog, chargers, reservations, sessions, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { CarbonIntensityClient } from '../src/energy/carbon-intensity.client';
import { FakeMailer } from '../src/mail/fake.mailer';
import { Mailer } from '../src/mail/mailer';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { ReservationsService } from '../src/reservations/reservations.service';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { loadGenerationFixture } from './fixtures/generation-fixture';
import { testClockModule } from './test-clock';

const NOW = '2026-12-10T12:30:00.000Z';

describe('admin users (D-208)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  const mailer = new FakeMailer();
  let app: INestApplication<App>;
  let admin: SignedInUser;
  let kasia: SignedInUser;
  let london: string;
  const http = () => request(app.getHttpServer());

  async function reserve(
    start: string,
    values: Partial<typeof reservations.$inferInsert> = {},
  ): Promise<void> {
    const startAt = new Date(start);
    await db.insert(reservations).values({
      chargerId: london,
      userId: kasia.id,
      startAt,
      endAt: new Date(startAt.getTime() + 60 * 60 * 1000),
      ...values,
    });
  }

  const list = async () => {
    const response = await http().get('/api/admin/users').set('Cookie', admin.cookie).expect(200);
    return z.array(AdminUserSchema).parse(response.body);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      // Reservations too: a block must stop the account's new reservations, also past the sign-in.
      imports: [testDatabaseModule(db), testClockModule(clock), AdminModule, ReservationsModule],
    })
      .overrideProvider(Mailer)
      .useValue(mailer)
      .overrideProvider(ADMIN_CONFIG)
      .useValue({ appUrl: 'https://ev.example.com' })
      .overrideProvider(CarbonIntensityClient)
      .useValue({ fetchGeneration: () => Promise.resolve(loadGenerationFixture()) })
      .compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    clock.set(NOW);
    mailer.sent.length = 0;
    await resetDatabase(db);
    await seedChargers(db);
    const [charger] = await db
      .select({ id: chargers.id })
      .from(chargers)
      .where(eq(chargers.code, 'LDN-01'));
    london = charger?.id ?? '';
    admin = await insertSignedInUser(db, 'anna@example.com');
    await db
      .update(users)
      .set({ role: 'ADMIN', createdAt: new Date('2026-11-01T10:00:00Z') })
      .where(eq(users.id, admin.id));
    await db
      .update(sessions)
      .set({ createdAt: new Date('2026-12-09T08:00:00Z') })
      .where(eq(sessions.userId, admin.id));
    kasia = await insertSignedInUser(db, 'kasia@example.com');
    await db
      .update(users)
      .set({ createdAt: new Date('2026-11-20T10:00:00Z'), lastName: 'Dąbrowska' })
      .where(eq(users.id, kasia.id));
    // Signed out since: only her reservations tell when she was last active.
    await db.delete(sessions).where(eq(sessions.userId, kasia.id));
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('lists every account, the newest first, with its reservations and no-shows', async () => {
    await reserve('2026-12-12T09:00:00Z', { createdAt: new Date('2026-12-08T18:00:00Z') });
    await reserve('2026-12-05T09:00:00Z', {
      status: 'NO_SHOW',
      createdAt: new Date('2026-12-01T18:00:00Z'),
    });
    await reserve('2026-12-06T09:00:00Z', {
      status: 'CANCELLED',
      cancelledAt: new Date('2026-12-02T10:00:00Z'),
      cancelledBy: 'USER',
      createdAt: new Date('2026-12-02T09:00:00Z'),
    });
    await db
      .update(users)
      .set({ reservationsBlockedUntil: new Date('2026-12-14T10:00:00Z') })
      .where(eq(users.id, kasia.id));

    expect(await list()).toEqual([
      {
        id: kasia.id,
        email: kasia.email,
        firstName: 'kasia',
        lastName: 'Dąbrowska',
        role: 'USER',
        isDemo: false,
        createdAt: '2026-11-20T10:00:00.000Z',
        lastActiveAt: '2026-12-08T18:00:00.000Z',
        reservations: 2,
        noShows: 1,
        reservationsBlockedUntil: '2026-12-14T10:00:00.000Z',
        blockedAt: null,
      },
      {
        id: admin.id,
        email: admin.email,
        firstName: 'anna',
        lastName: null,
        role: 'ADMIN',
        isDemo: false,
        createdAt: '2026-11-01T10:00:00.000Z',
        lastActiveAt: '2026-12-09T08:00:00.000Z',
        reservations: 0,
        noShows: 0,
        reservationsBlockedUntil: null,
        blockedAt: null,
      },
    ]);
  });

  it('takes the sign-up as the last activity of an account that did nothing since', async () => {
    const [listedKasia] = await list();

    expect(listedKasia?.lastActiveAt).toBe('2026-11-20T10:00:00.000Z');
  });

  it('answers 403 for an account that is not an admin', async () => {
    const other = await insertSignedInUser(db, 'tomek@example.com');

    await http().get('/api/admin/users').set('Cookie', other.cookie).expect(403);
  });

  describe('blocking (D-209)', () => {
    const block = (id: string, cookie = admin.cookie) =>
      http().post(`/api/admin/users/${id}/block`).set('Cookie', cookie).send({});
    const unblock = (id: string) =>
      http().post(`/api/admin/users/${id}/unblock`).set('Cookie', admin.cookie).send({});
    const book = (start: string) =>
      http()
        .post('/api/reservations')
        .set('Cookie', kasia.cookie)
        .send({ chargerId: london, start, hours: 1 });

    beforeEach(async () => {
      // Signed in again, to book.
      const token = createSessionToken();
      await db.insert(sessions).values({
        userId: kasia.id,
        tokenHash: hashSessionToken(token),
        expiresAt: new Date('2100-01-01T00:00:00Z'),
      });
      kasia = { ...kasia, token, cookie: `${SESSION_COOKIE_NAME}=${token}` };
    });

    it('signs the account out and keeps it out until unblocked, and logs both', async () => {
      const response = await block(kasia.id).expect(200);

      expect(AdminUserSchema.parse(response.body)).toMatchObject({ id: kasia.id, blockedAt: NOW });
      await book('2026-12-11T10:00:00.000Z').expect(401);
      expect(await db.select().from(sessions).where(eq(sessions.userId, kasia.id))).toEqual([]);

      const unblocked = await unblock(kasia.id).expect(200);

      expect(AdminUserSchema.parse(unblocked.body).blockedAt).toBeNull();
      const entries = await db.select().from(auditLog).where(eq(auditLog.source, 'ADMIN'));
      expect(entries.map((entry) => [entry.action, entry.actor, entry.details])).toEqual(
        expect.arrayContaining([
          ['admin.block', admin.email, { user: kasia.email, cancelled: 0 }],
          ['admin.unblock', admin.email, { user: kasia.email }],
        ]),
      );
    });

    it('still refuses a reservation of the account that got past the sign-in', async () => {
      await block(kasia.id).expect(200);

      await expect(
        app
          .get(ReservationsService)
          .create(kasia.id, { chargerId: london, start: '2026-12-11T10:00:00.000Z', hours: 1 }),
      ).rejects.toMatchObject({
        code: 'RESERVATIONS_BLOCKED',
        details: { reason: 'admin', until: null },
      });
    });

    it('leaves the other accounts signed in', async () => {
      await block(kasia.id).expect(200);

      await http().get('/api/admin/users').set('Cookie', admin.cookie).expect(200);
    });

    it('cancels the reservations that have not started, and only those (D-222)', async () => {
      await reserve('2026-12-11T10:00:00.000Z');
      await reserve('2026-12-12T10:00:00.000Z');
      // Started half an hour ago: it runs to its end.
      await reserve('2026-12-10T12:00:00.000Z');
      await reserve('2026-12-09T10:00:00.000Z');
      await reserve('2026-12-13T10:00:00.000Z', { userId: admin.id });

      const response = await block(kasia.id).expect(200);

      expect(AdminUserSchema.parse(response.body).reservations).toBe(2);
      const rows = await db
        .select({
          start: reservations.startAt,
          userId: reservations.userId,
          status: reservations.status,
          cancelledAt: reservations.cancelledAt,
          cancelledBy: reservations.cancelledBy,
        })
        .from(reservations)
        .orderBy(reservations.startAt);
      expect(rows).toEqual([
        {
          start: new Date('2026-12-09T10:00:00.000Z'),
          userId: kasia.id,
          status: 'ACTIVE',
          cancelledAt: null,
          cancelledBy: null,
        },
        {
          start: new Date('2026-12-10T12:00:00.000Z'),
          userId: kasia.id,
          status: 'ACTIVE',
          cancelledAt: null,
          cancelledBy: null,
        },
        {
          start: new Date('2026-12-11T10:00:00.000Z'),
          userId: kasia.id,
          status: 'CANCELLED',
          cancelledAt: new Date(NOW),
          cancelledBy: 'ADMIN',
        },
        {
          start: new Date('2026-12-12T10:00:00.000Z'),
          userId: kasia.id,
          status: 'CANCELLED',
          cancelledAt: new Date(NOW),
          cancelledBy: 'ADMIN',
        },
        {
          start: new Date('2026-12-13T10:00:00.000Z'),
          userId: admin.id,
          status: 'ACTIVE',
          cancelledAt: null,
          cancelledBy: null,
        },
      ]);
      const [entry] = await db.select().from(auditLog).where(eq(auditLog.action, 'admin.block'));
      expect(entry?.details).toEqual({ user: kasia.email, cancelled: 2 });
      expect(mailer.sent).toEqual([]);
    });

    it('keeps the first time when blocking a blocked account', async () => {
      await block(kasia.id).expect(200);
      clock.set('2026-12-10T13:00:00.000Z');

      const response = await block(kasia.id).expect(200);

      expect(AdminUserSchema.parse(response.body).blockedAt).toBe(NOW);
    });

    it('lifts the block after no-shows too', async () => {
      await db
        .update(users)
        .set({ reservationsBlockedUntil: new Date('2026-12-14T10:00:00Z') })
        .where(eq(users.id, kasia.id));

      const response = await unblock(kasia.id).expect(200);

      expect(AdminUserSchema.parse(response.body).reservationsBlockedUntil).toBeNull();
      await book('2026-12-11T10:00:00.000Z').expect(201);
    });

    it('answers 403 FORBIDDEN for an admin, the caller included', async () => {
      const response = await block(admin.id).expect(403);

      expect(ErrorResponseSchema.parse(response.body).error).toMatchObject({
        code: 'FORBIDDEN',
        message: 'An admin cannot be blocked.',
      });
    });

    it('answers 404 NOT_FOUND for an unknown account', async () => {
      await block('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10').expect(404);
      await unblock('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10').expect(404);
    });

    it('answers 403 for an account that is not an admin and blocks nothing', async () => {
      await block(kasia.id, kasia.cookie).expect(403);

      const [row] = await db.select().from(users).where(eq(users.id, kasia.id));
      expect(row?.blockedAt).toBeNull();
    });
  });

  describe('e-mail (D-210)', () => {
    const MESSAGE = { subject: 'Awaria ładowarki', body: 'Dzień dobry,\n\nładowarka nie działa.' };
    const email = (id: string, body: object = MESSAGE, cookie = admin.cookie) =>
      http().post(`/api/admin/users/${id}/email`).set('Cookie', cookie).send(body);

    it('sends the message to the user and logs its subject', async () => {
      await email(kasia.id).expect(204);

      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0]).toMatchObject({ to: kasia.email, subject: 'Awaria ładowarki' });
      expect(mailer.sent[0]?.text).toContain('ładowarka nie działa.');
      const [entry] = await db.select().from(auditLog);
      expect(entry).toMatchObject({
        source: 'MAIL',
        action: 'mail.admin',
        ok: true,
        actor: admin.email,
        details: { user: kasia.email, subject: 'Awaria ładowarki' },
      });
    });

    it('answers 503 when the mail service fails, and logs the failure', async () => {
      mailer.failNext();

      const response = await email(kasia.id).expect(503);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UPSTREAM_UNAVAILABLE');
      const [entry] = await db.select().from(auditLog);
      expect(entry?.ok).toBe(false);
    });

    it('answers 400 for an empty subject and sends nothing', async () => {
      await email(kasia.id, { subject: '  ', body: 'Treść' }).expect(400);

      expect(mailer.sent).toHaveLength(0);
    });

    it('answers 404 NOT_FOUND for an unknown account', async () => {
      await email('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10').expect(404);
    });

    it('answers 403 for an account that is not an admin and sends nothing', async () => {
      const other = await insertSignedInUser(db, 'tomek@example.com');

      await email(kasia.id, MESSAGE, other.cookie).expect(403);

      expect(mailer.sent).toHaveLength(0);
    });
  });
});
