import { ChargerSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Response of the chargers endpoints, for the OpenAPI document. */
export class ChargerDto extends createZodDto(ChargerSchema) {}

/** Path of `GET /api/chargers/:id`: anything but a UUID is a 400, not a 404 (D-132). */
export class ChargerIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}
