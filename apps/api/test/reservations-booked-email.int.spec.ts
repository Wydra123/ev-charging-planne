import { ReservationSchema, reservationNumber } from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { configureApp } from '../src/app.setup';
import { FixedClock } from '../src/common/clock';
import { auditLog, chargers, users } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { FakeMailer } from '../src/mail/fake.mailer';
import { Mailer } from '../src/mail/mailer';
import { ReservationsModule } from '../src/reservations/reservations.module';
import { RESERVATIONS_CONFIG } from '../src/reservations/reservations.tokens';
import { connectTestDatabase, resetDatabase, testDatabaseModule } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { testClockModule } from './test-clock';

const NOW = '2027-01-10T08:00:00.000Z';

describe('the e-mail after booking (D-225)', () => {
  const { db, close } = connectTestDatabase();
  const clock = new FixedClock(NOW);
  const mailer = new FakeMailer();
  let app: INestApplication<App>;
  let london: string;
  let alice: SignedInUser;

  const book = (start = '2027-01-11T10:00:00.000Z') =>
    request(app.getHttpServer())
      .post('/api/reservations')
      .set('Cookie', alice.cookie)
      .send({ chargerId: london, start, hours: 2 });
  const mailEntries = () =>
    db
      .select({ ok: auditLog.ok, actor: auditLog.actor, details: auditLog.details })
      .from(auditLog)
      .where(eq(auditLog.action, 'mail.booked'));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [testDatabaseModule(db), testClockModule(clock), ReservationsModule],
    })
      .overrideProvider(Mailer)
      .useValue(mailer)
      .overrideProvider(RESERVATIONS_CONFIG)
      .useValue({ appUrl: 'https://ev.example.com' })
      .compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  beforeEach(async () => {
    clock.set(NOW);
    mailer.sent.length = 0;
    await resetDatabase(db);
    await seedChargers(db);
    alice = await insertSignedInUser(db, 'alice@example.com');
    const [charger] = await db
      .select({ id: chargers.id })
      .from(chargers)
      .where(eq(chargers.code, 'LDN-01'));
    london = charger?.id ?? '';
  });

  afterAll(async () => {
    await app.close();
    await close();
  });

  it('e-mails the booker when to confirm arrival, with a link to it, and logs it', async () => {
    const response = await book().expect(201);
    const { id } = ReservationSchema.parse(response.body);

    expect(mailer.sent).toHaveLength(1);
    const [mail] = mailer.sent;
    expect(mail?.to).toBe('alice@example.com');
    expect(mail?.subject).toBe('Rezerwacja potwierdzona · LDN-01, pon 11.01, 10:00');
    expect(mail?.text).toContain('między 09:45 a 10:15 czasu UK');
    expect(mail?.text).toContain(`https://ev.example.com/reservations/${id}/check-in`);
    expect(await mailEntries()).toEqual([
      {
        ok: true,
        actor: 'alice@example.com',
        details: {
          reservation: reservationNumber(id),
          user: alice.email,
          charger: 'LDN-01',
        },
      },
    ]);
  });

  it('keeps the reservation when the e-mail fails, and logs the failure', async () => {
    mailer.failNext();

    await book().expect(201);

    expect(mailer.sent).toEqual([]);
    expect((await mailEntries()).map((entry) => entry.ok)).toEqual([false]);
  });

  it('sends nothing to the demo account, whose address is not real', async () => {
    await db.update(users).set({ isDemo: true }).where(eq(users.id, alice.id));

    await book().expect(201);

    expect(mailer.sent).toEqual([]);
    expect(await mailEntries()).toEqual([]);
  });

  it('sends nothing for a refused booking', async () => {
    await book().expect(201);
    mailer.sent.length = 0;

    await book().expect(409);

    expect(mailer.sent).toEqual([]);
  });
});
