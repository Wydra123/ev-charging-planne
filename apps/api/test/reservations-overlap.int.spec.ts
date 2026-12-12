import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { chargers, reservations } from '../src/database/schema';
import { connectTestDatabase, pgErrorCode, resetDatabase } from './db/test-database';
import { insertSignedInUser } from './db/test-users';

const EXCLUSION_VIOLATION = '23P01';

describe('reservations_no_overlap (D-22)', () => {
  const { db, close } = connectTestDatabase();
  let chargerA: string;
  let chargerB: string;
  let owner: string;

  beforeEach(async () => {
    await resetDatabase(db);
    owner = (await insertSignedInUser(db, 'owner@example.com')).id;
    const rows = await db
      .insert(chargers)
      .values(
        ['A', 'B'].map((name) => ({
          code: `TEST-${name}`,
          name: `Charger ${name}`,
          city: 'London',
          address: 'Test Street',
          lat: 51.5,
          lng: -0.12,
          powerKw: 50,
        })),
      )
      .returning({ id: chargers.id });
    [chargerA, chargerB] = rows.map((row) => row.id) as [string, string];
  });

  afterAll(async () => {
    await close();
  });

  /** Books `charger` on 2027-01-10 from `from` to `to` (hours, UTC). */
  const book = (charger: string, from: string, to: string) =>
    db
      .insert(reservations)
      .values({
        chargerId: charger,
        userId: owner,
        startAt: new Date(`2027-01-10T${from}:00Z`),
        endAt: new Date(`2027-01-10T${to}:00Z`),
      })
      .returning({ id: reservations.id });

  /** The error code the insert fails with, or `undefined` when it succeeds. */
  const failureOf = async (insert: Promise<unknown>) => {
    try {
      await insert;
      return undefined;
    } catch (error) {
      return pgErrorCode(error);
    }
  };

  it.each([
    ['starts inside it', '11:00', '13:00'],
    ['ends inside it', '09:00', '11:00'],
    ['contains it', '09:00', '13:00'],
    ['lies inside it', '10:30', '11:30'],
    ['has the same times', '10:00', '12:00'],
  ])('rejects a reservation of the same charger that %s', async (_case, from, to) => {
    await book(chargerA, '10:00', '12:00');

    expect(await failureOf(book(chargerA, from, to))).toBe(EXCLUSION_VIOLATION);
  });

  it('allows reservations that only touch (half-open ranges, D-20)', async () => {
    await book(chargerA, '10:00', '12:00');

    expect(await failureOf(book(chargerA, '12:00', '14:00'))).toBeUndefined();
    expect(await failureOf(book(chargerA, '08:00', '10:00'))).toBeUndefined();
  });

  it('allows the same time on a different charger', async () => {
    await book(chargerA, '10:00', '12:00');

    expect(await failureOf(book(chargerB, '10:00', '12:00'))).toBeUndefined();
  });

  it('ignores cancelled reservations', async () => {
    const [cancelled] = await book(chargerA, '10:00', '12:00');
    await db
      .update(reservations)
      .set({ status: 'CANCELLED', cancelledAt: new Date() })
      .where(eq(reservations.id, cancelled?.id ?? ''));

    expect(await failureOf(book(chargerA, '10:00', '12:00'))).toBeUndefined();
  });

  it('rejects reactivating a cancelled reservation whose time is taken again', async () => {
    const [cancelled] = await book(chargerA, '10:00', '12:00');
    await db
      .update(reservations)
      .set({ status: 'CANCELLED', cancelledAt: new Date() })
      .where(eq(reservations.id, cancelled?.id ?? ''));
    await book(chargerA, '11:00', '13:00');

    const reactivate = db
      .update(reservations)
      .set({ status: 'ACTIVE', cancelledAt: null })
      .where(eq(reservations.id, cancelled?.id ?? ''));

    expect(await failureOf(reactivate)).toBe(EXCLUSION_VIOLATION);
  });

  it('lets exactly one of two concurrent reservations of the same time succeed', async () => {
    const results = await Promise.all([
      failureOf(book(chargerA, '10:00', '12:00')),
      failureOf(book(chargerA, '10:00', '12:00')),
    ]);

    expect(results.sort()).toEqual([EXCLUSION_VIOLATION, undefined]);
    expect(await db.$count(reservations)).toBe(1);
  });
});
