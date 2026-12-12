import {
  AdminCancelResultSchema,
  AdminReservationSchema,
  ErrorResponseSchema,
  reservationNumber,
} from '@ev/shared';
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
import { FixedClock } from '../src/common/clock';
import { auditLog, chargers, reservations, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { CarbonIntensityClient } from '../src/energy/carbon-intensity.client';
import { FakeMailer } from '../src/mail/fake.mailer';
import { Mailer } from '../src/mail/mailer';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { loadGenerationFixture } from './fixtures/generation-fixture';
import { testClockModule } from './test-clock';

const NOW = '2026-12-10T12:30:00.000Z';
const DAY_MS = 24 * 60 * 60 * 1000;

describe('admin reservations (D-206)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  const mailer = new FakeMailer();
  let app: INestApplication<App>;
  let admin: SignedInUser;
  let kasia: SignedInUser;
  let london: string;
  const http = () => request(app.getHttpServer());

  /** A reservation of Kasia's at London, `hours` long from `start`. */
  async function reserve(
    start: string,
    values: Partial<typeof reservations.$inferInsert> = {},
    hours = 2,
  ): Promise<string> {
    const startAt = new Date(start);
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: london,
        userId: kasia.id,
        startAt,
        endAt: new Date(startAt.getTime() + hours * 60 * 60 * 1000),
        ...values,
      })
      .returning({ id: reservations.id });
    return row?.id ?? '';
  }

  const daysAgo = (days: number) => new Date(Date.parse(NOW) - days * DAY_MS).toISOString();

  const attend = (id: string, cookie = admin.cookie) =>
    http().post(`/api/admin/reservations/${id}/attended`).set('Cookie', cookie).send({});

  const cancel = (id: string, cookie = admin.cookie) =>
    http().post(`/api/admin/reservations/${id}/cancel`).set('Cookie', cookie).send({});

  const statusOf = async (id: string) => {
    const [row] = await db.select().from(reservations).where(eq(reservations.id, id));
    return row?.status;
  };

  const blockedUntil = async () => {
    const [row] = await db
      .select({ until: users.reservationsBlockedUntil })
      .from(users)
      .where(eq(users.id, kasia.id));
    return row?.until;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), AdminModule],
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
    await db.update(users).set({ role: 'ADMIN' }).where(eq(users.id, admin.id));
    kasia = await insertSignedInUser(db, 'kasia@example.com');
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  describe('GET /api/admin/reservations', () => {
    it('lists the reservations of the last 30 days and later, with clients, latest first', async () => {
      const upcoming = await reserve('2026-12-12T09:00:00Z');
      const cancelled = await reserve('2026-12-11T09:00:00Z', {
        status: 'CANCELLED',
        cancelledAt: new Date('2026-12-09T10:00:00Z'),
        cancelledBy: 'USER',
      });
      const checkedIn = await reserve('2026-12-10T12:00:00Z', {
        checkedInAt: new Date('2026-12-10T11:56:00Z'),
        checkInMethod: 'CODE',
      });
      const recent = await reserve(daysAgo(29));
      await reserve(daysAgo(31));

      const response = await http()
        .get('/api/admin/reservations')
        .set('Cookie', admin.cookie)
        .expect(200);

      expect(response.headers['cache-control']).toBe('no-store');
      const listed = z.array(AdminReservationSchema).parse(response.body);
      expect(listed.map((reservation) => reservation.id)).toEqual([
        upcoming,
        cancelled,
        checkedIn,
        recent,
      ]);
      expect(listed[1]).toMatchObject({
        status: 'CANCELLED',
        cancelledBy: 'USER',
        user: { id: kasia.id, email: kasia.email, firstName: 'kasia', lastName: null },
        charger: { id: london, code: 'LDN-01' },
      });
      expect(listed[2]).toMatchObject({
        checkedInAt: '2026-12-10T11:56:00.000Z',
        checkInMethod: 'CODE',
      });
    });

    it('answers 403 for an account that is not an admin', async () => {
      await http().get('/api/admin/reservations').set('Cookie', kasia.cookie).expect(403);
    });
  });

  describe('POST /api/admin/reservations/:id/attended', () => {
    it('makes a no-show active again, confirmed by the admin, and logs it', async () => {
      const id = await reserve('2026-12-10T10:00:00Z', { status: 'NO_SHOW' });

      const response = await attend(id).expect(200);

      expect(AdminReservationSchema.parse(response.body)).toMatchObject({
        id,
        status: 'ACTIVE',
        checkedInAt: NOW,
        checkInMethod: 'ADMIN',
      });
      const [entry] = await db.select().from(auditLog);
      expect(entry).toMatchObject({
        source: 'ADMIN',
        action: 'admin.attended',
        ok: true,
        actor: admin.email,
        details: {
          reservation: reservationNumber(id),
          user: kasia.email,
          charger: 'LDN-01',
          unblocked: false,
        },
      });
    });

    it('lifts the block when the user is below the no-show limit again', async () => {
      const id = await reserve(daysAgo(1), { status: 'NO_SHOW' });
      await reserve(daysAgo(5), { status: 'NO_SHOW' });
      await reserve(daysAgo(9), { status: 'NO_SHOW' });
      await db
        .update(users)
        .set({ reservationsBlockedUntil: new Date('2026-12-15T12:00:00Z') })
        .where(eq(users.id, kasia.id));

      await attend(id).expect(200);

      expect(await blockedUntil()).toBeNull();
      const [entry] = await db.select().from(auditLog);
      expect(entry?.details).toMatchObject({ unblocked: true });
    });

    it('keeps the block while the user still has 3 no-shows in 30 days', async () => {
      const until = new Date('2026-12-15T12:00:00Z');
      const id = await reserve(daysAgo(1), { status: 'NO_SHOW' });
      for (const days of [3, 5, 9]) {
        await reserve(daysAgo(days), { status: 'NO_SHOW' });
      }
      await db.update(users).set({ reservationsBlockedUntil: until }).where(eq(users.id, kasia.id));

      await attend(id).expect(200);

      expect(await blockedUntil()).toEqual(until);
    });

    it('answers 409 NOT_A_NO_SHOW for a reservation that is not a no-show', async () => {
      const id = await reserve('2026-12-12T09:00:00Z');

      const response = await attend(id).expect(409);

      expect(ErrorResponseSchema.parse(response.body).error).toMatchObject({
        code: 'NOT_A_NO_SHOW',
        details: { status: 'ACTIVE' },
      });
    });

    it('answers 409 SLOT_TAKEN when someone else booked the freed charger', async () => {
      const id = await reserve('2026-12-10T12:00:00Z', { status: 'NO_SHOW' });
      await reserve('2026-12-10T13:00:00Z', {}, 1);

      const response = await attend(id).expect(409);

      expect(ErrorResponseSchema.parse(response.body).error).toMatchObject({
        code: 'SLOT_TAKEN',
        details: {
          conflict: { start: '2026-12-10T13:00:00.000Z', end: '2026-12-10T14:00:00.000Z' },
        },
      });
      const [row] = await db.select().from(reservations).where(eq(reservations.id, id));
      expect(row?.status).toBe('NO_SHOW');
    });

    it('answers 404 NOT_FOUND for an unknown reservation', async () => {
      await attend('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10').expect(404);
    });

    it('answers 403 for an account that is not an admin and changes nothing', async () => {
      const id = await reserve('2026-12-10T10:00:00Z', { status: 'NO_SHOW' });

      await attend(id, kasia.cookie).expect(403);

      const [row] = await db.select().from(reservations).where(eq(reservations.id, id));
      expect(row?.status).toBe('NO_SHOW');
    });
  });

  describe('POST /api/admin/reservations/:id/cancel', () => {
    it('cancels an upcoming reservation, e-mails the client and logs both', async () => {
      const id = await reserve('2026-12-11T07:00:00Z');

      const response = await cancel(id).expect(200);

      expect(AdminCancelResultSchema.parse(response.body)).toMatchObject({
        reservation: { id, status: 'CANCELLED', cancelledAt: NOW, cancelledBy: 'ADMIN' },
        emailed: true,
      });
      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0]).toMatchObject({
        to: kasia.email,
        subject: 'Rezerwacja anulowana · LDN-01, pt 11.12, 07:00',
      });
      expect(mailer.sent[0]?.text).toContain('https://ev.example.com/reservations/new');
      const entries = await db.select().from(auditLog);
      expect(entries).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            source: 'ADMIN',
            action: 'admin.cancel',
            actor: admin.email,
            details: { reservation: reservationNumber(id), user: kasia.email, charger: 'LDN-01' },
          }),
          expect.objectContaining({ source: 'MAIL', action: 'mail.cancelled', ok: true }),
        ]),
      );
    });

    it('keeps the cancellation when the e-mail fails, and says so', async () => {
      const id = await reserve('2026-12-11T07:00:00Z');
      mailer.failNext();

      const response = await cancel(id).expect(200);

      expect(AdminCancelResultSchema.parse(response.body).emailed).toBe(false);
      expect(await statusOf(id)).toBe('CANCELLED');
      const [mail] = await db.select().from(auditLog).where(eq(auditLog.source, 'MAIL'));
      expect(mail?.ok).toBe(false);
    });

    it('answers 409 RESERVATION_STARTED for a reservation that has started', async () => {
      const id = await reserve('2026-12-10T12:00:00Z');

      const response = await cancel(id).expect(409);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('RESERVATION_STARTED');
      expect(await statusOf(id)).toBe('ACTIVE');
      expect(mailer.sent).toHaveLength(0);
    });

    it('answers 409 RESERVATION_CANCELLED for a cancelled reservation', async () => {
      const id = await reserve('2026-12-11T07:00:00Z', {
        status: 'CANCELLED',
        cancelledAt: new Date('2026-12-09T10:00:00Z'),
        cancelledBy: 'USER',
      });

      const response = await cancel(id).expect(409);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('RESERVATION_CANCELLED');
    });

    it('answers 404 NOT_FOUND for an unknown reservation', async () => {
      await cancel('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10').expect(404);
    });

    it('answers 403 for an account that is not an admin and cancels nothing', async () => {
      const id = await reserve('2026-12-11T07:00:00Z');

      await cancel(id, kasia.cookie).expect(403);

      expect(await statusOf(id)).toBe('ACTIVE');
    });
  });
});
