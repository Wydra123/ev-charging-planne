import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { DEMO_ACCOUNT } from '../src/auth/demo-account';
import { verifyPassword } from '../src/auth/password';
import { chargers, reservations, users } from '../src/database/schema';
import { demoReservations } from '../src/database/seed/demo-reservations';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { seedDemoAccount } from '../src/database/seed/seed-demo-account';
import { connectTestDatabase, resetDatabase } from './db/test-database';
import { insertSignedInUser } from './db/test-users';

const NOW = new Date('2027-01-10T08:00:00Z');

describe('seedDemoAccount (D-146)', () => {
  const { db, close } = connectTestDatabase();

  const demoUser = async () => {
    const [row] = await db.select().from(users).where(eq(users.email, DEMO_ACCOUNT.email));
    return row;
  };
  const demoRows = async () =>
    db
      .select({ start: reservations.startAt, status: reservations.status, code: chargers.code })
      .from(reservations)
      .innerJoin(users, eq(reservations.userId, users.id))
      .innerJoin(chargers, eq(reservations.chargerId, chargers.id))
      .where(eq(users.isDemo, true))
      .orderBy(asc(reservations.startAt));

  beforeEach(async () => {
    await resetDatabase(db);
    await seedChargers(db);
  });

  afterAll(async () => {
    await close();
  });

  it('creates the demo account of the design', async () => {
    await seedDemoAccount(db, NOW);

    expect(await demoUser()).toMatchObject({
      ...DEMO_ACCOUNT,
      role: 'USER',
      theme: 'classic',
      colorMode: 'system',
      isDemo: true,
    });
  });

  it('gives it a password nobody knows', async () => {
    await seedDemoAccount(db, NOW);

    const user = await demoUser();
    expect(await verifyPassword('', user?.passwordHash ?? '')).toBe(false);
    expect(await verifyPassword(DEMO_ACCOUNT.email, user?.passwordHash ?? '')).toBe(false);
  });

  it('writes the reservations of demoReservations, the past cancelled one included', async () => {
    expect(await seedDemoAccount(db, NOW)).toEqual({ reservations: 5, skipped: 0 });

    const expected = demoReservations(NOW)
      .map((reservation) => ({
        start: reservation.start,
        status: reservation.cancelledAt ? 'CANCELLED' : 'ACTIVE',
        code: reservation.chargerCode,
      }))
      .sort((a, b) => a.start.getTime() - b.start.getTime());
    expect(await demoRows()).toEqual(expected);
  });

  it('can run again: one account, fresh reservations, visitors’ changes undone', async () => {
    await seedDemoAccount(db, NOW);
    const { id } = (await demoUser()) ?? { id: '' };
    // What visitors may do: cancel a reservation and pick another theme.
    await db
      .update(reservations)
      .set({ status: 'CANCELLED', cancelledAt: NOW })
      .where(eq(reservations.userId, id));
    await db.update(users).set({ theme: 'paris', colorMode: 'dark' }).where(eq(users.id, id));

    const later = new Date('2027-01-11T08:00:00Z');
    await seedDemoAccount(db, later);

    expect(await db.$count(users)).toBe(1);
    expect(await demoUser()).toMatchObject({ id, theme: 'classic', colorMode: 'system' });
    expect((await demoRows()).map((row) => row.start)).toEqual(
      demoReservations(later)
        .map((reservation) => reservation.start)
        .sort((a, b) => a.getTime() - b.getTime()),
    );
    expect((await demoRows()).filter((row) => row.status === 'CANCELLED')).toHaveLength(1);
  });

  it('takes over an ordinary account registered with the demo e-mail', async () => {
    const squatter = await insertSignedInUser(db, DEMO_ACCOUNT.email);

    await seedDemoAccount(db, NOW);

    expect(await demoUser()).toMatchObject({ id: squatter.id, isDemo: true, firstName: 'Kasia' });
  });

  it('leaves other users’ reservations alone and skips a demo one whose time is taken', async () => {
    const bob = await insertSignedInUser(db, 'bob@example.com');
    const [london] = await db
      .select({ id: chargers.id })
      .from(chargers)
      .where(eq(chargers.code, 'LDN-01'));
    // Overlaps the first demo reservation (LDN-01, 11:00–13:00 for this `now`).
    const [first] = demoReservations(NOW);
    await db.insert(reservations).values({
      chargerId: london?.id ?? '',
      userId: bob.id,
      startAt: first?.start ?? NOW,
      endAt: first?.end ?? NOW,
    });

    expect(await seedDemoAccount(db, NOW)).toEqual({ reservations: 4, skipped: 1 });
    expect(await seedDemoAccount(db, NOW)).toEqual({ reservations: 4, skipped: 1 });

    const bobs = await db.select().from(reservations).where(eq(reservations.userId, bob.id));
    expect(bobs).toMatchObject([{ status: 'ACTIVE', startAt: first?.start }]);
  });
});
