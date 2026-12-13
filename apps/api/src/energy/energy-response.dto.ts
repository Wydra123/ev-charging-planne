import {
  BestWindowResponseSchema,
  EnergyMixResponseSchema,
  EnergySlotsResponseSchema,
} from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

export class EnergyMixResponseDto extends createZodDto(EnergyMixResponseSchema) {}

export class BestWindowResponseDto extends createZodDto(BestWindowResponseSchema) {}

export class EnergySlotsResponseDto extends createZodDto(EnergySlotsResponseSchema) {}
