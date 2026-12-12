import { z } from 'zod';

import { ChargerSchema } from './chargers';
import { InstantSchema } from './primitives';

/**
 * Body of `POST /api/reservations`. Only the shape is checked here (wrong shape → 400
 * `VALIDATION_ERROR`); the booking rules of D-21 (1–6 whole hours, start on a half hour, not in the
 * past, at most 30 days ahead) are checked by the API and answered with their own 422 codes.
 */
export const CreateReservationRequestSchema = z.object({
  chargerId: z.uuid(),
  start: InstantSchema,
  hours: z.number(),
  /** Whether to e-mail a reminder before the start (D-193); left out, it is sent. */
  remind: z.boolean().optional(),
});
export type CreateReservationRequest = z.infer<typeof CreateReservationRequestSchema>;

/**
 * Cancelling is soft: the reservation stays, with `CANCELLED` and `cancelledAt` (D-23). `NO_SHOW`
 * is a reservation whose client did not confirm arrival in time; its charger is free again (D-149).
 */
export const RESERVATION_STATUSES = ['ACTIVE', 'CANCELLED', 'NO_SHOW'] as const;

export const ReservationStatusSchema = z.enum(RESERVATION_STATUSES);
export type ReservationStatus = z.infer<typeof ReservationStatusSchema>;

/**
 * How arrival was confirmed (D-149): the client's location near the charger, the code on its
 * screen, or an admin who corrected a no-show (D-206).
 */
export const CHECK_IN_METHODS = ['LOCATION', 'CODE', 'ADMIN'] as const;
export const CheckInMethodSchema = z.enum(CHECK_IN_METHODS);
export type CheckInMethod = z.infer<typeof CheckInMethodSchema>;

/** Who cancelled a reservation: its client or an admin (D-206). */
export const CANCELLED_BY = ['USER', 'ADMIN'] as const;
export const CancelledBySchema = z.enum(CANCELLED_BY);
export type CancelledBy = z.infer<typeof CancelledBySchema>;

/** One of the client's own reservations, with the charger it is for. */
export const ReservationSchema = z.object({
  id: z.uuid(),
  charger: ChargerSchema.pick({ id: true, code: true, name: true, city: true }),
  start: InstantSchema,
  /** Exclusive: a reservation ending at 12:00 does not overlap one starting at 12:00 (D-20). */
  end: InstantSchema,
  status: ReservationStatusSchema,
  createdAt: InstantSchema,
  cancelledAt: InstantSchema.nullable(),
  /** When the reminder e-mail is due; `null` for none (D-190). */
  remindAt: InstantSchema.nullable(),
  /** When the reminder went out; `null` until then. */
  reminderSentAt: InstantSchema.nullable(),
  /** When the client confirmed being at the charger (D-149); `null` until then. */
  checkedInAt: InstantSchema.nullable(),
});
export type Reservation = z.infer<typeof ReservationSchema>;

/** Arrival can be confirmed from this many minutes before the start to as many after it (D-149). */
export const CHECK_IN_WINDOW_MIN = 15;

/** How far from the charger a location still confirms arrival, in metres (D-149). */
export const CHECK_IN_MAX_DISTANCE_M = 150;

/** No-shows within {@link NO_SHOW_PERIOD_DAYS} days that block new reservations (D-198). */
export const NO_SHOW_LIMIT = 3;
export const NO_SHOW_PERIOD_DAYS = 30;
/** How long new reservations stay blocked after the limit is reached (D-198). */
export const NO_SHOW_BLOCK_DAYS = 7;

/** Wrong charger codes allowed per reservation; then only the location confirms (D-197). */
export const MAX_CHARGER_CODE_ATTEMPTS = 5;

/**
 * Body of `POST /api/reservations/:id/check-in`: either the client's location, which is not stored,
 * or the 4-digit code on the charger's screen (D-149). One object rather than a union, so the API
 * can document and validate it as one DTO.
 */
export const CheckInRequestSchema = z
  .strictObject({
    location: z
      .strictObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
      .optional(),
    code: z
      .string()
      .regex(/^\d{4}$/, 'The code has 4 digits.')
      .optional(),
  })
  .refine((body) => (body.location === undefined) !== (body.code === undefined), {
    message: 'Give either the location or the code.',
  });
export type CheckInRequest = z.infer<typeof CheckInRequestSchema>;

/** Body of `PATCH /api/reservations/:id/reminder`: the reminder of one reservation on or off. */
export const UpdateReminderRequestSchema = z.strictObject({ remind: z.boolean() });
export type UpdateReminderRequest = z.infer<typeof UpdateReminderRequestSchema>;

/**
 * A busy interval of a charger, from `GET /api/chargers/:id/bookings`. It carries no data about
 * other clients; `mine` marks the caller's own reservations (D-25).
 */
export const BookingSchema = z.object({
  start: InstantSchema,
  end: InstantSchema,
  mine: z.boolean(),
});
export type Booking = z.infer<typeof BookingSchema>;

/** Longest window of `GET /api/chargers/:id/bookings`; the calendar shows one week (D-41). */
export const MAX_BOOKINGS_RANGE_DAYS = 31;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Query of `GET /api/chargers/:id/bookings`: reservations overlapping `[from, to)` (D-20, D-25).
 * Both are required and the window is at most {@link MAX_BOOKINGS_RANGE_DAYS} days.
 */
export const BookingsQuerySchema = z
  .object({ from: InstantSchema, to: InstantSchema })
  .refine(({ from, to }) => Date.parse(from) < Date.parse(to), {
    path: ['to'],
    message: 'must be after from',
  })
  .refine(({ from, to }) => Date.parse(to) - Date.parse(from) <= MAX_BOOKINGS_RANGE_DAYS * DAY_MS, {
    path: ['to'],
    message: `must be at most ${MAX_BOOKINGS_RANGE_DAYS} days after from`,
  });
export type BookingsQuery = z.infer<typeof BookingsQuerySchema>;
