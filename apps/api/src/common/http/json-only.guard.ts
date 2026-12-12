import type { IncomingMessage } from 'node:http';

import { ErrorCode } from '@ev/shared';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';

import { DomainError } from '../errors/domain-error';

/** Methods an HTML form or another site could send with the session cookie (D-143). */
const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH']);

/** A request that changes data, sent without `Content-Type: application/json`. */
export class JsonRequiredError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor() {
    super('Content-Type must be application/json.');
  }
}

/**
 * Requires `Content-Type: application/json` on requests that change data, also without a body.
 * A form on another site cannot send that type without a CORS preflight, which the API refuses
 * for unknown origins, so the session cookie cannot be used for cross-site requests (D-152).
 */
@Injectable()
export class JsonOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    if (!BODY_METHODS.has(request.method ?? '')) {
      return true;
    }
    const mediaType = request.headers['content-type']?.split(';')[0]?.trim().toLowerCase();
    if (mediaType !== 'application/json') {
      throw new JsonRequiredError();
    }
    return true;
  }
}
