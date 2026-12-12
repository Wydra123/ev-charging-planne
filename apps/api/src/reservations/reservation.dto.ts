import {
  BookingSchema,
  BookingsQuerySchema,
  CheckInRequestSchema,
  CreateReservationRequestSchema,
  ReservationSchema,
  UpdateReminderRequestSchema,
} from '@ev/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Body of `POST /api/reservations`: shape only; the booking rules are checked by the service. */
export class CreateReservationRequestDto extends createZodDto(CreateReservationRequestSchema) {}

/** A reservation in responses, for the OpenAPI document. */
export class ReservationDto extends createZodDto(ReservationSchema) {}

/** Body of `PATCH /api/reservations/:id/reminder`. */
export class UpdateReminderRequestDto extends createZodDto(UpdateReminderRequestSchema) {}

/** Body of `POST /api/reservations/:id/check-in`: the location or the charger's code (D-149). */
export class CheckInRequestDto extends createZodDto(CheckInRequestSchema) {}

/** Path of `DELETE /api/reservations/:id`: anything but a UUID is a 400, not a 404 (D-132). */
export class ReservationIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}

/** Query of `GET /api/chargers/:id/bookings`: `from` < `to`, at most 31 days apart. */
export class BookingsQueryDto extends createZodDto(BookingsQuerySchema) {}

/** A busy range of a charger, for the OpenAPI document. */
export class BookingDto extends createZodDto(BookingSchema) {}
