import { HealthResponseSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

/** Response of `GET /api/health`, for the OpenAPI document. */
export class HealthResponseDto extends createZodDto(HealthResponseSchema) {}
