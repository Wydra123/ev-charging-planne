import { CLIENT_ID_HEADER, ClientIdSchema } from '@ev/shared';
import type { IncomingMessage } from 'node:http';

import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import { MissingClientIdError } from './missing-client-id.error';

/**
 * Reads the client id from the `X-Client-Id` header (D-24), so services receive a plain string
 * and stay usable from the CLI. Lower-cased because Postgres returns `uuid` in lower case and
 * ownership checks (e.g. `mine`, D-25) compare the two.
 *
 * @throws MissingClientIdError (400) when the header is missing or not a UUID v4.
 */
export const ClientId = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<IncomingMessage>();
  // Node lower-cases header names and joins a repeated header with ", ", which is then rejected.
  const result = ClientIdSchema.safeParse(request.headers[CLIENT_ID_HEADER.toLowerCase()]);
  if (!result.success) {
    throw new MissingClientIdError();
  }
  return result.data.toLowerCase();
});
