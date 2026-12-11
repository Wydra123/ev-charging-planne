// Drizzle table definitions. drizzle-kit diffs this file to generate SQL migrations
// (`pnpm --filter api db:generate`).
import { sql } from 'drizzle-orm';
import { check, doublePrecision, pgTable, text, uuid } from 'drizzle-orm/pg-core';

/** Charging stations (R-BE-3). The same limits as `ChargerSchema` are enforced by the database. */
export const chargers = pgTable(
  'chargers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Unique human-readable code; the seed upserts by it (D-51) and the CLI selects by it. */
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    city: text('city').notNull(),
    address: text('address').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    // double precision rather than numeric: pg returns numeric as a string.
    powerKw: doublePrecision('power_kw').notNull(),
  },
  (table) => [
    check('chargers_lat_range', sql`${table.lat} BETWEEN -90 AND 90`),
    check('chargers_lng_range', sql`${table.lng} BETWEEN -180 AND 180`),
    check('chargers_power_kw_positive', sql`${table.powerKw} > 0`),
  ],
);
