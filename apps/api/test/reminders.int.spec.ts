import { ErrorResponseSchema, reservationNumber } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { auditLog, chargers, reservations, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { CarbonIntensityClient } from '../src/energy/carbon-intensity.client';
import { FakeMailer } from '../src/mail/fake.mailer';
import { Mailer } from '../src/mail/mailer';
import { RemindersModule } from '../src/reminders/reminders.module';
import { REMINDERS_CONFIG, type RemindersConfig } from '../src/reminders/reminders.tokens';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { loadGenerationFixture } from './fixtures/generation-fixture';
import { testClockModule } from './test-clock';

const NOW = '2026-12-10T02:00:00.000Z';
const SECRET = 'the-secret-of-the-reminder-job';
const CONFIG: RemindersConfig = { cronSecret: SECRET, appUrl: 'https://ev.example.com' };
const RunSchema = z.object({ sent: z.number(), failed: z.number() });

// Oracle (computed independently from the fixture, as for the best window): 03:00–06:00 UTC on
// 10 Dec has 79.17 % clean energy on average.
describe('POST /api/internal/reminders/run', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  const mailer = new FakeMailer();
  let app: INestApplication<App>;
  let london: string;
  let manchester: string;
  let alice: SignedInUser;

  const run = (secret = SECRET) =>
    request(app.getHttpServer())
      .post('/api/internal/reminders/run')
      .set('X-Cron-Secret', secret)
      .send({});

  /** A reservation of 3 h from `start` (UTC time on 10 Dec), with its reminder due at `remindAt`. */
  async function reserve(
    start: string,
    remindAt: string | null,
    values: Partial<typeof reservations.$inferInsert> = {},
  ): Promise<string> {
    const startAt = new Date(`2026-12-10T${start}:00Z`);
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: london,
        userId: alice.id,
        startAt,
        endAt: new Date(startAt.getTime() + 3 * 60 * 60 * 1000),
        remindAt: remindAt === null ? null : new Date(`2026-12-10T${remindAt}:00Z`),
        ...values,
      })
      .returning({ id: reservations.id });
    return row?.id ?? '';
  }

  const sentAtOf = async (id: string) => {
    const [row] = await db
      .select({ sentAt: reservations.reminderSentAt })
      .from(reservations)
      .where(eq(reservations.id, id));
    return row?.sentAt;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), RemindersModule],
    })
      .overrideProvider(Mailer)
      .useValue(mailer)
      .overrideProvider(REMINDERS_CONFIG)
      .useValue(CONFIG)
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
    const rows = await db.select({ id: chargers.id, code: chargers.code }).from(chargers);
    const idOf = (code: string) => rows.find((row) => row.code === code)?.id ?? '';
    london = idOf('LDN-01');
    manchester = idOf('MAN-01');
    alice = await insertSignedInUser(db, 'alice@example.com');
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('logs each e-mail and every run, also an empty one (D-203)', async () => {
    const id = await reserve('03:00', '02:00');

    await run().expect(200);
    await run().expect(200);

    const rows = await db
      .select({
        source: auditLog.source,
        action: auditLog.action,
        ok: auditLog.ok,
        actor: auditLog.actor,
        details: auditLog.details,
      })
      .from(auditLog);
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(
      expect.arrayContaining([
        {
          source: 'MAIL',
          action: 'mail.reminder',
          ok: true,
          actor: 'alice@example.com',
          details: { reservation: reservationNumber(id), charger: 'LDN-01' },
        },
        {
          source: 'CRON',
          action: 'cron.reminders',
          ok: true,
          actor: null,
          details: { sent: 1, failed: 0 },
        },
        {
          source: 'CRON',
          action: 'cron.reminders',
          ok: true,
          actor: null,
          details: { sent: 0, failed: 0 },
        },
      ]),
    );
  });

  it('e-mails a due reminder once, with the details of the reservation', async () => {
    const id = await reserve('03:00', '02:00');

    expect((await run().expect(200)).body).toEqual({ sent: 1, failed: 0 });
    expect((await run().expect(200)).body).toEqual({ sent: 0, failed: 0 });

    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]).toMatchObject({
      to: 'alice@example.com',
      subject: 'Za 1 godzinę ładowanie · LDN-01, czw 10.12, 03:00',
    });
    expect(mailer.sent[0]?.text).toContain('Cześć alice, Twoje ładowanie zaczyna się o 03:00.');
    expect(mailer.sent[0]?.text).toContain('Czysta energia w Twoim oknie: 79%');
    expect(mailer.sent[0]?.text).toContain('https://ev.example.com/reservations');
    expect(await sentAtOf(id)).toEqual(new Date(NOW));
  });

  it('waits for the reminder time', async () => {
    await reserve('03:00', '02:30');

    expect((await run().expect(200)).body).toEqual({ sent: 0, failed: 0 });

    clock.set('2026-12-10T02:30:00.000Z');
    expect((await run().expect(200)).body).toEqual({ sent: 1, failed: 0 });
  });

  it('skips cancelled, started and unreminded reservations, accounts with reminders off and the demo account', async () => {
    const bob = await insertSignedInUser(db, 'bob@example.com');
    await db.update(users).set({ remindLeadMin: null }).where(eq(users.id, bob.id));
    const demo = await insertSignedInUser(db, 'kasia.demo@example.com');
    await db.update(users).set({ isDemo: true }).where(eq(users.id, demo.id));

    await reserve('03:00', '02:00', {
      status: 'CANCELLED',
      cancelledAt: new Date('2026-12-09T20:00:00Z'),
    });
    await reserve('01:30', '00:30', { chargerId: manchester });
    await reserve('06:00', null);
    await reserve('09:00', '01:00', { userId: bob.id });
    await reserve('12:00', '01:00', { userId: demo.id });

    expect((await run().expect(200)).body).toEqual({ sent: 0, failed: 0 });
    expect(mailer.sent).toEqual([]);
  });

  it('never sends a reminder twice when runs overlap', async () => {
    await reserve('03:00', '01:00');
    await reserve('06:00', '01:30');
    await reserve('09:00', '02:00');

    const runs = await Promise.all([run(), run(), run()]);

    const sent = runs.reduce((sum, response) => sum + RunSchema.parse(response.body).sent, 0);
    expect(sent).toBe(3);
    expect(mailer.sent).toHaveLength(3);
    expect(new Set(mailer.sent.map((message) => message.subject)).size).toBe(3);
  });

  it('gives a reminder back when its e-mail fails, and sends it on the next run', async () => {
    const id = await reserve('03:00', '02:00');
    mailer.failNext();

    expect((await run().expect(200)).body).toEqual({ sent: 0, failed: 1 });
    expect(await sentAtOf(id)).toBeNull();

    expect((await run().expect(200)).body).toEqual({ sent: 1, failed: 0 });
  });

  it('refuses a call without the secret of the job', async () => {
    const id = await reserve('03:00', '02:00');

    const response = await run('a-guess-at-the-secret').expect(401);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('UNAUTHENTICATED');
    expect(await sentAtOf(id)).toBeNull();
  });
});
