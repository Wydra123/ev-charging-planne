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

/** Cancelling is soft: the reservation stays, with `CANCELLED` and `cancelledAt` (D-23). */
export const RESERVATION_STATUSES = ['ACTIVE', 'CANCELLED'] as const;

export const ReservationStatusSchema = z.enum(RESERVATION_STATUSES);
export type ReservationStatus = z.infer<typeof ReservationStatusSchema>;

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
});
export type Reservation = z.infer<typeof ReservationSchema>;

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
