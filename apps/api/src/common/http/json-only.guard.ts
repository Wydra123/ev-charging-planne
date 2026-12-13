import type { IncomingMessage } from 'node:http';

import { ErrorCode } from '@ev/shared';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';

import { DomainError } from '../errors/domain-error';

const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH']);

export class JsonRequiredError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor() {
    super('Content-Type must be application/json.');
  }
}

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
