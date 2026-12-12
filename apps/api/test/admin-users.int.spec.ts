import { AdminUserSchema } from '@ev/shared';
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
import { chargers, reservations, sessions, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { CarbonIntensityClient } from '../src/energy/carbon-intensity.client';
import { FakeMailer } from '../src/mail/fake.mailer';
import { Mailer } from '../src/mail/mailer';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { loadGenerationFixture } from './fixtures/generation-fixture';
import { testClockModule } from './test-clock';

const NOW = '2026-12-10T12:30:00.000Z';

describe('admin users (D-208)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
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
      imports: [testDatabaseModule(db), testClockModule(clock), AdminModule],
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
  });

  beforeEach(async () => {
    clock.set(NOW);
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
});
