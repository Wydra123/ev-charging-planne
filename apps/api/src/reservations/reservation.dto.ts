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

export class CreateReservationRequestDto extends createZodDto(CreateReservationRequestSchema) {}

export class ReservationDto extends createZodDto(ReservationSchema) {}

export class UpdateReminderRequestDto extends createZodDto(UpdateReminderRequestSchema) {}

export class CheckInRequestDto extends createZodDto(CheckInRequestSchema) {}

export class ReservationIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}

export class BookingsQueryDto extends createZodDto(BookingsQuerySchema) {}

export class BookingDto extends createZodDto(BookingSchema) {}
