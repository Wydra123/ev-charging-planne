// Drizzle table definitions. drizzle-kit diffs this file to generate SQL migrations
// (`pnpm --filter api db:generate`).
import { RESERVATION_STATUSES } from '@ev/shared';
import { sql } from 'drizzle-orm';
import { check, doublePrecision, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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

/**
 * Reservations of chargers (R-BE-4, R-BE-7), `[start_at, end_at)` (D-20). Cancelling is soft (D-23).
 *
 * The migration adds by hand what Drizzle cannot express: the `btree_gist` extension and the
 * `reservations_no_overlap` EXCLUDE constraint, which rejects overlapping ACTIVE reservations of
 * the same charger even for concurrent requests (D-22, error `23P01`).
 */
export const reservations = pgTable(
  'reservations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // No cascade: deleting a charger must not silently delete its reservation history.
    chargerId: uuid('charger_id')
      .notNull()
      .references(() => chargers.id),
    /** Anonymous `X-Client-Id` of the client who made the reservation (D-24). */
    clientId: uuid('client_id').notNull(),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    // text + CHECK rather than a Postgres enum, which is harder to change later.
    status: text('status', { enum: RESERVATION_STATUSES }).notNull().default('ACTIVE'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  },
  (table) => [
    check('reservations_end_after_start', sql`${table.endAt} > ${table.startAt}`),
    check('reservations_status_valid', sql`${table.status} IN ('ACTIVE', 'CANCELLED')`),
    check(
      'reservations_cancelled_at_matches_status',
      sql`(${table.status} = 'CANCELLED') = (${table.cancelledAt} IS NOT NULL)`,
    ),
    index('reservations_client_id_idx').on(table.clientId),
  ],
);
