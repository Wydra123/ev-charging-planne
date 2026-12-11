import { CLIENT_ID_HEADER } from '@ev/shared';
import { ApiHeader } from '@nestjs/swagger';

/** A valid client id; Swagger UI fills it in, so "Try it out" works without typing a UUID. */
export const EXAMPLE_CLIENT_ID = '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f';

/** Documents the `X-Client-Id` header (D-24), required or optional (D-25). */
export function ApiClientIdHeader(
  required: boolean,
  description = 'Anonymous client id, a UUID v4 generated once by the client (D-24).',
): MethodDecorator & ClassDecorator {
  return ApiHeader({
    name: CLIENT_ID_HEADER,
    required,
    description,
    schema: { type: 'string', format: 'uuid' },
    example: EXAMPLE_CLIENT_ID,
  });
}
