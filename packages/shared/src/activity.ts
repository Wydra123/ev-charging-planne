import { z } from 'zod';

import { InstantSchema } from './primitives';

export const ACTIVITY_SOURCES = ['API', 'DB', 'AUTH', 'MAIL', 'CRON', 'ADMIN'] as const;
export const ActivitySourceSchema = z.enum(ACTIVITY_SOURCES);
export type ActivitySource = z.infer<typeof ActivitySourceSchema>;

export const ACTIVITY_ACTIONS = [
  'auth.login',
  'auth.register',
  'auth.demo',
  'mail.reminder',
  'cron.reminders',
  'cron.noShows',
  'db.slotTaken',
  'admin.attended',
  'admin.cancel',
  'admin.block',
  'admin.unblock',
  'mail.cancelled',
  'mail.admin',
  'mail.booked',
  'api.request',
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export const ActivityDetailsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
);
export type ActivityDetails = z.infer<typeof ActivityDetailsSchema>;

export const ActivityEntrySchema = z.object({
  at: InstantSchema,
  source: ActivitySourceSchema,
  action: z.string().min(1),
  ok: z.boolean(),
  actor: z.string().nullable(),
  details: ActivityDetailsSchema,
});
export type ActivityEntry = z.infer<typeof ActivityEntrySchema>;
