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
});
export type Reservation = z.infer<typeof ReservationSchema>;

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
