import {
  BestWindowResponseSchema,
  EnergyMixResponseSchema,
  EnergySlotsResponseSchema,
} from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

// Response DTOs exist only for the OpenAPI document; the shapes come from the shared schemas.

export class EnergyMixResponseDto extends createZodDto(EnergyMixResponseSchema) {}

export class BestWindowResponseDto extends createZodDto(BestWindowResponseSchema) {}

export class EnergySlotsResponseDto extends createZodDto(EnergySlotsResponseSchema) {}
