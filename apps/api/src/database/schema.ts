// Drizzle table definitions. drizzle-kit diffs this file to generate SQL migrations
// (`pnpm --filter api db:generate`).
import {
  ACTIVITY_SOURCES,
  type ActivityAction,
  type ActivityDetails,
  CANCELLED_BY,
  CHECK_IN_METHODS,
  COLOR_MODES,
  DEFAULT_COLOR_MODE,
  DEFAULT_REMIND_LEAD_MIN,
  DEFAULT_THEME,
  REMIND_LEADS_MIN,
  type RemindLead,
  RESERVATION_STATUSES,
  THEMES,
  USER_ROLES,
} from '@ev/shared';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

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
    /**
     * Key of the code the charger's screen shows for confirming arrival (D-149, D-197). Random per
     * charger and never sent out by the API; `gen_random_uuid` is built into Postgres.
     */
    codeSecret: text('code_secret')
      .notNull()
      .default(sql`gen_random_uuid()::text`),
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
    // The account that made the reservation (D-144). No cascade, like chargers: an account with
    // reservations cannot be deleted by accident together with its history (D-154).
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    // text + CHECK rather than a Postgres enum, which is harder to change later.
    status: text('status', { enum: RESERVATION_STATUSES }).notNull().default('ACTIVE'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    /** Who cancelled (D-206); `null` for a reservation cancelled before this was recorded. */
    cancelledBy: text('cancelled_by', { enum: CANCELLED_BY }),
    /** When the reminder e-mail is due; `null` for a reservation without one (D-190). */
    remindAt: timestamp('remind_at', { withTimezone: true }),
    /** When the reminder went out; set once, so a reservation is reminded of at most once. */
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }),
    /** When the client confirmed being at the charger (D-149); `null` until then. */
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
    /** How arrival was confirmed; for the admin panel, not sent to the client (D-206). */
    checkInMethod: text('check_in_method', { enum: CHECK_IN_METHODS }),
    /** Wrong charger codes so far; capped, so the 4-digit code cannot be guessed (D-197). */
    checkInFailures: integer('check_in_failures').notNull().default(0),
  },
  (table) => [
    check('reservations_end_after_start', sql`${table.endAt} > ${table.startAt}`),
    check('reservations_status_valid', sql`${table.status} ${oneOf(RESERVATION_STATUSES)}`),
    check(
      'reservations_cancelled_at_matches_status',
      sql`(${table.status} = 'CANCELLED') = (${table.cancelledAt} IS NOT NULL)`,
    ),
    check('reservations_cancelled_by_valid', sql`${table.cancelledBy} ${oneOf(CANCELLED_BY)}`),
    check(
      'reservations_check_in_method_valid',
      sql`${table.checkInMethod} ${oneOf(CHECK_IN_METHODS)}`,
    ),
    check(
      'reservations_checked_in_matches_method',
      sql`(${table.checkedInAt} IS NULL) = (${table.checkInMethod} IS NULL)`,
    ),
    index('reservations_user_id_idx').on(table.userId),
    // The reminder dispatch looks only for due reminders not sent yet: a small partial index.
    index('reservations_reminder_due_idx')
      .on(table.remindAt)
      .where(
        sql`${table.status} = 'ACTIVE' AND ${table.remindAt} IS NOT NULL AND ${table.reminderSentAt} IS NULL`,
      ),
  ],
);

/** `IN ('a', 'b')` for a CHECK, built from the same constants as the Zod schemas so they cannot drift. */
function oneOf(values: readonly string[]) {
  return sql.raw(`IN (${values.map((value) => `'${value}'`).join(', ')})`);
}

/**
 * Accounts (D-143). The e-mail is the login: the API lowercases it (D-150) and the database
 * enforces that too, so a plain UNIQUE is enough for case-insensitive uniqueness.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name'),
    phone: text('phone'),
    /** `ADMIN` is granted by hand in the database (D-148). */
    role: text('role', { enum: USER_ROLES }).notNull().default('USER'),
    theme: text('theme', { enum: THEMES }).notNull().default(DEFAULT_THEME),
    colorMode: text('color_mode', { enum: COLOR_MODES }).notNull().default(DEFAULT_COLOR_MODE),
    /** The shared demo account, whose personal data is read-only (D-146). */
    isDemo: boolean('is_demo').notNull().default(false),
    /** Minutes before the start that reminders go out; `null` turns them off (D-190). */
    // Typed by the CHECK below, which allows only these values.
    remindLeadMin: integer('remind_lead_min').$type<RemindLead>().default(DEFAULT_REMIND_LEAD_MIN),
    /** Until when the user may not book, after 3 no-shows in 30 days (D-198); `null` if free. */
    reservationsBlockedUntil: timestamp('reservations_blocked_until', { withTimezone: true }),
    /** When an admin blocked the account's new reservations, until unblocked (D-209); `null` if not. */
    blockedAt: timestamp('blocked_at', { withTimezone: true }),
    /** `scrypt$N$r$p$salt$hash` (see `auth/password.ts`); never the password itself. */
    passwordHash: text('password_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('users_email_lowercase', sql`${table.email} = lower(${table.email})`),
    check('users_role_valid', sql`${table.role} ${oneOf(USER_ROLES)}`),
    check('users_theme_valid', sql`${table.theme} ${oneOf(THEMES)}`),
    check('users_color_mode_valid', sql`${table.colorMode} ${oneOf(COLOR_MODES)}`),
    check(
      'users_remind_lead_min_valid',
      sql`${table.remindLeadMin} IN (${sql.raw(REMIND_LEADS_MIN.join(', '))})`,
    ),
  ],
);

/**
 * Signed-in sessions (D-143). Only a SHA-256 hash of the cookie token is stored, so a leaked table
 * does not let anyone sign in. Deleting a session (logout) or the user ends it at once.
 */
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Cascade, unlike reservations: sessions are not history worth keeping without the account.
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
);

/**
 * The admin's activity log (D-203): sign-ins, e-mails, job runs, database refusals and admin
 * actions. API requests are counted apart (they would flood it); this keeps what matters later.
 */
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    at: timestamp('at', { withTimezone: true }).notNull(),
    source: text('source', { enum: ACTIVITY_SOURCES }).notNull(),
    // No CHECK: the list of actions grows with the app, and old rows keep their names.
    action: text('action').$type<ActivityAction>().notNull(),
    ok: boolean('ok').notNull(),
    /** The e-mail of who did it; `null` for the system and for visitors not signed in. */
    actor: text('actor'),
    details: jsonb('details').$type<ActivityDetails>().notNull().default({}),
  },
  (table) => [
    check('audit_log_source_valid', sql`${table.source} ${oneOf(ACTIVITY_SOURCES)}`),
    // The panel reads the latest entries first.
    index('audit_log_at_idx').on(table.at.desc()),
  ],
);

/**
 * Requests to the API per UTC hour (D-204), for the traffic chart of the admin panel. Counted in
 * memory and added here once a minute, so a request costs no database write of its own.
 */
export const apiTraffic = pgTable('api_traffic', {
  hour: timestamp('hour', { withTimezone: true }).primaryKey(),
  requests: integer('requests').notNull(),
  /** Answers 400–499: also the 401 of a visitor who is not signed in. */
  clientErrors: integer('client_errors').notNull(),
  /** Answers 500–599. */
  serverErrors: integer('server_errors').notNull(),
  /** Sum of the response times, for the average. */
  durationMs: bigint('duration_ms', { mode: 'number' }).notNull(),
});
