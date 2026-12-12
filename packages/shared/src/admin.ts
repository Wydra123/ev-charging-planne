import { z } from 'zod';

import { MeSchema } from './accounts';
import { ActivityDetailsSchema, ActivityEntrySchema, ActivitySourceSchema } from './activity';
import { InstantSchema } from './primitives';
import { CancelledBySchema, CheckInMethodSchema, ReservationSchema } from './reservations';

/** E-mails a day on Resend's free plan, shown against the e-mails sent today (D-205). */
export const MAIL_DAILY_LIMIT = 100;

const Count = z.number().int().nonnegative();

/** One UTC hour of API traffic (D-204). */
export const TrafficHourSchema = z.object({
  hour: InstantSchema,
  requests: Count,
  clientErrors: Count,
  serverErrors: Count,
});
export type TrafficHour = z.infer<typeof TrafficHourSchema>;

/** The latest run of a job, from the activity log; `null` before the first one. */
export const JobRunSchema = z
  .object({ at: InstantSchema, ok: z.boolean(), details: ActivityDetailsSchema })
  .nullable();
export type JobRun = z.infer<typeof JobRunSchema>;

/** `GET /api/admin/overview`: the admin panel's overview (design `Admin`, D-205). */
export const AdminOverviewSchema = z.object({
  generatedAt: InstantSchema,
  traffic: z.object({
    /** The last 24 UTC hours, oldest first and the current one last; quiet hours are zeros. */
    hours: z.array(TrafficHourSchema),
    requests: Count,
    clientErrors: Count,
    serverErrors: Count,
    /** Average response time over the 24 hours, ms; `null` without requests. */
    averageMs: z.number().nonnegative().nullable(),
  }),
  database: z.object({
    ok: z.boolean(),
    /** `null` when the database did not answer. */
    pingMs: z.number().nonnegative().nullable(),
    sizeBytes: Count.nullable(),
    connections: Count.nullable(),
    /** Migrations applied. */
    migrations: Count.nullable(),
  }),
  /** Reservations starting today (UK day), cancelled ones left out. */
  reservationsToday: z.object({ total: Count, ongoing: Count, noShows: Count }),
  mail: z.object({
    /** `false` without `RESEND_API_KEY`: e-mails are only logged. */
    delivers: z.boolean(),
    /** Since UTC midnight, as Resend counts its limit. */
    sentToday: Count,
    failedToday: Count,
    dailyLimit: Count,
  }),
  api: z.object({ version: z.string(), startedAt: InstantSchema }),
  /** The latest fetch from the Carbon Intensity API since the API started. */
  carbonIntensity: z.object({
    fetchedAt: InstantSchema.nullable(),
    failedAt: InstantSchema.nullable(),
  }),
  jobs: z.object({ reminders: JobRunSchema, noShows: JobRunSchema }),
});
export type AdminOverview = z.infer<typeof AdminOverviewSchema>;

/** Most entries one `GET /api/admin/activity` returns. */
export const MAX_ACTIVITY_ENTRIES = 100;

/** Query of `GET /api/admin/activity`: one source or all, and how many of the latest entries. */
export const ActivityQuerySchema = z.object({
  source: ActivitySourceSchema.optional(),
  limit: z.coerce.number().int().min(1).max(MAX_ACTIVITY_ENTRIES).default(50),
});
export type ActivityQuery = z.infer<typeof ActivityQuerySchema>;

/** `GET /api/admin/activity`: the latest entries, newest first. */
export const ActivityListSchema = z.object({ entries: z.array(ActivityEntrySchema) });
export type ActivityList = z.infer<typeof ActivityListSchema>;

/** How many days back `GET /api/admin/reservations` goes; every later reservation is listed (D-206). */
export const ADMIN_RESERVATIONS_DAYS = 30;

/** A reservation in the admin panel, with its client and how arrival was confirmed (D-206). */
export const AdminReservationSchema = ReservationSchema.pick({
  id: true,
  charger: true,
  start: true,
  end: true,
  status: true,
  createdAt: true,
  cancelledAt: true,
  checkedInAt: true,
}).extend({
  user: MeSchema.pick({ id: true, email: true, firstName: true, lastName: true }),
  checkInMethod: CheckInMethodSchema.nullable(),
  cancelledBy: CancelledBySchema.nullable(),
});
export type AdminReservation = z.infer<typeof AdminReservationSchema>;

/** `POST /api/admin/reservations/:id/cancel`: the cancelled reservation and whether its client was e-mailed (D-207). */
export const AdminCancelResultSchema = z.object({
  reservation: AdminReservationSchema,
  emailed: z.boolean(),
});
export type AdminCancelResult = z.infer<typeof AdminCancelResultSchema>;

/** An account in the admin panel, with its reservation history (D-208). */
export const AdminUserSchema = MeSchema.pick({
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isDemo: true,
}).extend({
  createdAt: InstantSchema,
  /** The latest the API knows of: the sign-up, a sign-in still signed in, a reservation made. */
  lastActiveAt: InstantSchema,
  /** Reservations not cancelled, past and upcoming. */
  reservations: Count,
  noShows: Count,
  /** Until when new reservations are blocked after no-shows (D-198); `null` when they are not. */
  reservationsBlockedUntil: InstantSchema.nullable(),
  /** When an admin blocked new reservations, until unblocked (D-209); `null` when not. */
  blockedAt: InstantSchema.nullable(),
});
export type AdminUser = z.infer<typeof AdminUserSchema>;

/** Body of `POST /api/admin/users/:id/email`: a message from the admin, as plain text (D-210). */
export const AdminEmailRequestSchema = z.strictObject({
  subject: z.string().trim().min(1).max(150),
  /** Paragraphs are separated by blank lines. */
  body: z.string().trim().min(1).max(5000),
});
export type AdminEmailRequest = z.infer<typeof AdminEmailRequestSchema>;
