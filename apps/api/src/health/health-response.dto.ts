import { HealthResponseSchema, LivenessResponseSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

/** Response of `GET /api/health`, for the OpenAPI document. */
export class HealthResponseDto extends createZodDto(HealthResponseSchema) {}

/** Response of `GET /api/health/live`, for the OpenAPI document. */
export class LivenessResponseDto extends createZodDto(LivenessResponseSchema) {}
