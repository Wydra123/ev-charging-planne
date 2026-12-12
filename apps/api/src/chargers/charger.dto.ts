import {
  ChargerNearSchema,
  ChargerSchema,
  ChargerScreenSchema,
  ChargersQuerySchema,
} from '@ev/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Response of the chargers endpoints, for the OpenAPI document. */
export class ChargerDto extends createZodDto(ChargerSchema) {}

/** Response of `GET /api/chargers/:id/screen` (D-199). */
export class ChargerScreenDto extends createZodDto(ChargerScreenSchema) {}

/** Path of `GET /api/chargers/:id`: anything but a UUID is a 400, not a 404 (D-132). */
export class ChargerIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}

/**
 * An item of `GET /api/chargers`, for the OpenAPI document: `distanceKm` comes only with `near`.
 */
export class ChargerListItemDto extends createZodDto(
  ChargerNearSchema.partial({ distanceKm: true }),
) {}

/** Query of `GET /api/chargers`: the optional point to sort by (D-187). */
export class ChargersQueryDto extends createZodDto(ChargersQuerySchema) {}
