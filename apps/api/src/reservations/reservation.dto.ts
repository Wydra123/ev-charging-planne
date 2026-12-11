import { CreateReservationRequestSchema, ReservationSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Body of `POST /api/reservations`: shape only; the booking rules are checked by the service. */
export class CreateReservationRequestDto extends createZodDto(CreateReservationRequestSchema) {}

/** A reservation in responses, for the OpenAPI document. */
export class ReservationDto extends createZodDto(ReservationSchema) {}

/** Path of `DELETE /api/reservations/:id`: anything but a UUID is a 400, not a 404 (D-132). */
export class ReservationIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}
