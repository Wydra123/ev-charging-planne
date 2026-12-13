import { HealthResponseSchema, LivenessResponseSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

export class HealthResponseDto extends createZodDto(HealthResponseSchema) {}

export class LivenessResponseDto extends createZodDto(LivenessResponseSchema) {}
