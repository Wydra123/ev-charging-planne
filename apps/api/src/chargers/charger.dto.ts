import {
  ChargerNearSchema,
  ChargerSchema,
  ChargerScreenSchema,
  ChargersQuerySchema,
} from '@ev/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class ChargerDto extends createZodDto(ChargerSchema) {}

export class ChargerScreenDto extends createZodDto(ChargerScreenSchema) {}

export class ChargerIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}

export class ChargerListItemDto extends createZodDto(
  ChargerNearSchema.partial({ distanceKm: true }),
) {}

export class ChargersQueryDto extends createZodDto(ChargersQuerySchema) {}
