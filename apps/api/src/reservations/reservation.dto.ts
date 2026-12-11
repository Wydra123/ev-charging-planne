import { CreateReservationRequestSchema, ReservationSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

/** Body of `POST /api/reservations`: shape only; the booking rules are checked by the service. */
export class CreateReservationRequestDto extends createZodDto(CreateReservationRequestSchema) {}

/** A reservation in responses, for the OpenAPI document. */
export class ReservationDto extends createZodDto(ReservationSchema) {}
