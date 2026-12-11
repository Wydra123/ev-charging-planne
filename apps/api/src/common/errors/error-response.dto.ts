import { ErrorResponseSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

/** Error body `{ error: { code, message, details? } }` (D-31), for the OpenAPI document. */
export class ErrorResponseDto extends createZodDto(ErrorResponseSchema) {}
