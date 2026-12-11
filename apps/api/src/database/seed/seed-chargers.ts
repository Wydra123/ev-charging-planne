import { sql } from 'drizzle-orm';

import type { Database } from '../database.tokens';
import { chargers } from '../schema';
import { SAMPLE_CHARGERS } from './sample-chargers';

/**
 * Inserts the sample chargers or updates them by `code` (D-51), so running it again is safe.
 * Existing ids stay the same (reservations point to them) and chargers not in the list are kept.
 *
 * @returns the number of chargers written.
 */
export async function seedChargers(db: Database): Promise<number> {
  const rows = await db
    .insert(chargers)
    .values([...SAMPLE_CHARGERS])
    .onConflictDoUpdate({
      target: chargers.code,
      set: {
        // `excluded` is the row that failed to insert, i.e. the new values from the list.
        name: sql`excluded.name`,
        city: sql`excluded.city`,
        address: sql`excluded.address`,
        lat: sql`excluded.lat`,
        lng: sql`excluded.lng`,
        powerKw: sql`excluded.power_kw`,
      },
    })
    .returning({ id: chargers.id });
  return rows.length;
}
