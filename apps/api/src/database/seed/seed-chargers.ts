import { sql } from 'drizzle-orm';

import type { Database } from '../database.tokens';
import { chargers } from '../schema';
import { SAMPLE_CHARGERS } from './sample-chargers';

export async function seedChargers(db: Database): Promise<number> {
  const rows = await db
    .insert(chargers)
    .values([...SAMPLE_CHARGERS])
    .onConflictDoUpdate({
      target: chargers.code,
      set: {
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
