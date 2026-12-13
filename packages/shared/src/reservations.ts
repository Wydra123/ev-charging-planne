import { z } from 'zod';

import { ChargerSchema } from './chargers';
import { InstantSchema } from './primitives';

export const CreateReservationRequestSchema = z.object({
  chargerId: z.uuid(),
  start: InstantSchema,
  hours: z.number(),
  remind: z.boolean().optional(),
});
export type CreateReservationRequest = z.infer<typeof CreateReservationRequestSchema>;

export const RESERVATION_STATUSES = ['ACTIVE', 'CANCELLED', 'NO_SHOW'] as const;

export const ReservationStatusSchema = z.enum(RESERVATION_STATUSES);
export type ReservationStatus = z.infer<typeof ReservationStatusSchema>;

export const CHECK_IN_METHODS = ['LOCATION', 'CODE', 'ADMIN'] as const;
export const CheckInMethodSchema = z.enum(CHECK_IN_METHODS);
export type CheckInMethod = z.infer<typeof CheckInMethodSchema>;

export const CANCELLED_BY = ['USER', 'ADMIN'] as const;
export const CancelledBySchema = z.enum(CANCELLED_BY);

export const ReservationSchema = z.object({
  id: z.uuid(),
  charger: ChargerSchema.pick({ id: true, code: true, name: true, city: true }),
  start: InstantSchema,
  end: InstantSchema,
  status: ReservationStatusSchema,
  createdAt: InstantSchema,
  cancelledAt: InstantSchema.nullable(),
  remindAt: InstantSchema.nullable(),
  reminderSentAt: InstantSchema.nullable(),
  checkedInAt: InstantSchema.nullable(),
});
export type Reservation = z.infer<typeof ReservationSchema>;

export const CHECK_IN_WINDOW_MIN = 15;

export const CHECK_IN_MAX_DISTANCE_M = 150;

export const NO_SHOW_LIMIT = 3;
export const NO_SHOW_PERIOD_DAYS = 30;
export const NO_SHOW_BLOCK_DAYS = 7;

export const MAX_CHARGER_CODE_ATTEMPTS = 5;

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

export const UpdateReminderRequestSchema = z.strictObject({ remind: z.boolean() });
export type UpdateReminderRequest = z.infer<typeof UpdateReminderRequestSchema>;

export const BookingSchema = z.object({
  start: InstantSchema,
  end: InstantSchema,
  mine: z.boolean(),
});
export type Booking = z.infer<typeof BookingSchema>;

export const MAX_BOOKINGS_RANGE_DAYS = 31;

const DAY_MS = 24 * 60 * 60 * 1000;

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
