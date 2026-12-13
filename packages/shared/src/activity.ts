import { z } from 'zod';

import { InstantSchema } from './primitives';

/** Where an entry of the admin's activity log comes from (design `Admin`, D-203). */
export const ACTIVITY_SOURCES = ['API', 'DB', 'AUTH', 'MAIL', 'CRON', 'ADMIN'] as const;
export const ActivitySourceSchema = z.enum(ACTIVITY_SOURCES);
export type ActivitySource = z.infer<typeof ActivitySourceSchema>;

/**
 * What the API writes to the activity log (D-203). The panel words each action in the visitor's
 * language from its details; an action it does not know yet is shown by its name.
 */
export const ACTIVITY_ACTIONS = [
  /** Sign-in with a password; not `ok` for a wrong e-mail or password. Details: none. */
  'auth.login',
  /** A new account; not `ok` when the e-mail is taken. */
  'auth.register',
  /** Sign-in to the shared demo account. */
  'auth.demo',
  /** A reminder e-mail. Details: `reservation` (number), `charger` (code). */
  'mail.reminder',
  /** A run of the reminder job. Details: `sent`, `failed`. */
  'cron.reminders',
  /** A run of the no-show job. Details: `marked`, `blocked`. */
  'cron.noShows',
  /** The database refused an overlapping reservation (EXCLUDE). Details: `charger` (code). */
  'db.slotTaken',
  /**
   * An admin marked a no-show as attended (D-206). Details: `reservation` (number), `user`
   * (e-mail), `charger` (code), `unblocked` (whether that lifted the user's block).
   */
  'admin.attended',
  /**
   * An admin cancelled a reservation (D-207). Details: `reservation` (number), `user` (e-mail),
   * `charger` (code).
   */
  'admin.cancel',
  /**
   * An admin blocked an account (D-209, D-221), cancelling its upcoming reservations (D-222).
   * Details: `user` (e-mail), `cancelled` (how many reservations).
   */
  'admin.block',
  /** An admin lifted every block of an account (D-209). Details: `user` (e-mail). */
  'admin.unblock',
  /** The e-mail about a reservation an admin cancelled. Details: `reservation`, `user`. */
  'mail.cancelled',
  /** An e-mail an admin wrote to a user (D-210). Details: `user` (e-mail), `subject`. */
  'mail.admin',
  /**
   * The e-mail sent right after booking, with when to confirm arrival (D-225). Details:
   * `reservation` (number), `user` (e-mail), `charger` (code).
   */
  'mail.booked',
  /**
   * An answered API request, kept in memory only (D-204). Details: `method`, `path`, `status`,
   * `ms`.
   */
  'api.request',
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

/** Values of an entry's details: plain values only, so any client can show them. */
export const ActivityDetailsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
);
export type ActivityDetails = z.infer<typeof ActivityDetailsSchema>;

/**
 * One entry of the activity log. `actor` is who did it — an e-mail, or `null` for the system and
 * for visitors who are not signed in.
 */
export const ActivityEntrySchema = z.object({
  at: InstantSchema,
  source: ActivitySourceSchema,
  // Any text, not the list above: an older web app keeps working when the API learns a new action.
  action: z.string().min(1),
  ok: z.boolean(),
  actor: z.string().nullable(),
  details: ActivityDetailsSchema,
});
export type ActivityEntry = z.infer<typeof ActivityEntrySchema>;
