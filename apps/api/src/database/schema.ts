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

export const chargers = pgTable(
  'chargers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    city: text('city').notNull(),
    address: text('address').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    powerKw: doublePrecision('power_kw').notNull(),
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

export const reservations = pgTable(
  'reservations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    chargerId: uuid('charger_id')
      .notNull()
      .references(() => chargers.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    status: text('status', { enum: RESERVATION_STATUSES }).notNull().default('ACTIVE'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledBy: text('cancelled_by', { enum: CANCELLED_BY }),
    remindAt: timestamp('remind_at', { withTimezone: true }),
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
    checkInMethod: text('check_in_method', { enum: CHECK_IN_METHODS }),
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
    index('reservations_reminder_due_idx')
      .on(table.remindAt)
      .where(
        sql`${table.status} = 'ACTIVE' AND ${table.remindAt} IS NOT NULL AND ${table.reminderSentAt} IS NULL`,
      ),
  ],
);

function oneOf(values: readonly string[]) {
  return sql.raw(`IN (${values.map((value) => `'${value}'`).join(', ')})`);
}

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name'),
    phone: text('phone'),
    role: text('role', { enum: USER_ROLES }).notNull().default('USER'),
    theme: text('theme', { enum: THEMES }).notNull().default(DEFAULT_THEME),
    colorMode: text('color_mode', { enum: COLOR_MODES }).notNull().default(DEFAULT_COLOR_MODE),
    isDemo: boolean('is_demo').notNull().default(false),
    remindLeadMin: integer('remind_lead_min').$type<RemindLead>().default(DEFAULT_REMIND_LEAD_MIN),
    reservationsBlockedUntil: timestamp('reservations_blocked_until', { withTimezone: true }),
    blockedAt: timestamp('blocked_at', { withTimezone: true }),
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

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    at: timestamp('at', { withTimezone: true }).notNull(),
    source: text('source', { enum: ACTIVITY_SOURCES }).notNull(),
    action: text('action').$type<ActivityAction>().notNull(),
    ok: boolean('ok').notNull(),
    actor: text('actor'),
    details: jsonb('details').$type<ActivityDetails>().notNull().default({}),
  },
  (table) => [
    check('audit_log_source_valid', sql`${table.source} ${oneOf(ACTIVITY_SOURCES)}`),
    index('audit_log_at_idx').on(table.at.desc()),
  ],
);

export const apiTraffic = pgTable('api_traffic', {
  hour: timestamp('hour', { withTimezone: true }).primaryKey(),
  requests: integer('requests').notNull(),
  clientErrors: integer('client_errors').notNull(),
  serverErrors: integer('server_errors').notNull(),
  durationMs: bigint('duration_ms', { mode: 'number' }).notNull(),
});
