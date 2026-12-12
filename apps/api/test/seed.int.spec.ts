import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { chargers } from '../src/database/schema';
import { SAMPLE_CHARGERS } from '../src/database/seed/sample-chargers';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { connectTestDatabase, resetDatabase } from './db/test-database';

describe('seedChargers (D-51)', () => {
  const { db, close } = connectTestDatabase();
  const allChargers = () => db.select().from(chargers).orderBy(asc(chargers.code));

  beforeEach(async () => {
    await resetDatabase(db);
  });

  afterAll(async () => {
    await close();
  });

  it('writes the sample chargers', async () => {
    expect(await seedChargers(db)).toBe(SAMPLE_CHARGERS.length);

    const rows = await allChargers();
    expect(rows.map(({ id: _id, codeSecret: _secret, ...charger }) => charger)).toEqual(
      [...SAMPLE_CHARGERS].sort((a, b) => a.code.localeCompare(b.code)),
    );
    // Each charger gets its own key for the check-in code from the database (D-197).
    expect(new Set(rows.map((row) => row.codeSecret)).size).toBe(SAMPLE_CHARGERS.length);
  });

  it('can run again: same rows, same ids, edited values restored', async () => {
    await seedChargers(db);
    const first = await allChargers();
    await db
      .update(chargers)
      .set({ name: 'Broken', powerKw: 1 })
      .where(eq(chargers.code, 'LDN-01'));

    await seedChargers(db);

    expect(await allChargers()).toEqual(first);
  });

  it('keeps chargers that are not in the sample list', async () => {
    await db.insert(chargers).values({
      code: 'YRK-01',
      name: 'Added by hand',
      city: 'York',
      address: 'Station Road, York',
      lat: 53.958,
      lng: -1.093,
      powerKw: 11,
    });

    await seedChargers(db);

    expect(await db.$count(chargers)).toBe(SAMPLE_CHARGERS.length + 1);
  });
});
