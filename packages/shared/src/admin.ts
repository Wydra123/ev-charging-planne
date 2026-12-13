import { z } from 'zod';

import { MeSchema } from './accounts';
import { ActivityDetailsSchema, ActivityEntrySchema, ActivitySourceSchema } from './activity';
import { InstantSchema } from './primitives';
import { CancelledBySchema, CheckInMethodSchema, ReservationSchema } from './reservations';

export const MAIL_DAILY_LIMIT = 100;

const Count = z.number().int().nonnegative();

export const TrafficHourSchema = z.object({
  hour: InstantSchema,
  requests: Count,
  clientErrors: Count,
  serverErrors: Count,
});
export type TrafficHour = z.infer<typeof TrafficHourSchema>;

export const JobRunSchema = z
  .object({ at: InstantSchema, ok: z.boolean(), details: ActivityDetailsSchema })
  .nullable();
export type JobRun = z.infer<typeof JobRunSchema>;

export const AdminOverviewSchema = z.object({
  generatedAt: InstantSchema,
  traffic: z.object({
    hours: z.array(TrafficHourSchema),
    requests: Count,
    clientErrors: Count,
    serverErrors: Count,
    averageMs: z.number().nonnegative().nullable(),
  }),
  database: z.object({
    ok: z.boolean(),
    pingMs: z.number().nonnegative().nullable(),
    sizeBytes: Count.nullable(),
    connections: Count.nullable(),
    migrations: Count.nullable(),
  }),
  reservationsToday: z.object({ total: Count, ongoing: Count, noShows: Count }),
  mail: z.object({
    delivers: z.boolean(),
    sentToday: Count,
    failedToday: Count,
    dailyLimit: Count,
  }),
  api: z.object({ version: z.string(), startedAt: InstantSchema }),
  carbonIntensity: z.object({
    fetchedAt: InstantSchema.nullable(),
    failedAt: InstantSchema.nullable(),
  }),
  jobs: z.object({ reminders: JobRunSchema, noShows: JobRunSchema }),
});
export type AdminOverview = z.infer<typeof AdminOverviewSchema>;

export const MAX_ACTIVITY_ENTRIES = 100;

export const ActivityQuerySchema = z.object({
  source: ActivitySourceSchema.optional(),
  limit: z.coerce.number().int().min(1).max(MAX_ACTIVITY_ENTRIES).default(50),
});
export type ActivityQuery = z.infer<typeof ActivityQuerySchema>;

export const ActivityListSchema = z.object({ entries: z.array(ActivityEntrySchema) });
export type ActivityList = z.infer<typeof ActivityListSchema>;

export const ADMIN_RESERVATIONS_DAYS = 30;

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

export const AdminCancelResultSchema = z.object({
  reservation: AdminReservationSchema,
  emailed: z.boolean(),
});
export type AdminCancelResult = z.infer<typeof AdminCancelResultSchema>;

export const AdminUserSchema = MeSchema.pick({
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isDemo: true,
}).extend({
  createdAt: InstantSchema,
  lastActiveAt: InstantSchema,
  reservations: Count,
  noShows: Count,
  reservationsBlockedUntil: InstantSchema.nullable(),
  blockedAt: InstantSchema.nullable(),
});
export type AdminUser = z.infer<typeof AdminUserSchema>;

export const AdminEmailRequestSchema = z.strictObject({
  subject: z.string().trim().min(1).max(150),
  body: z.string().trim().min(1).max(5000),
});
export type AdminEmailRequest = z.infer<typeof AdminEmailRequestSchema>;
