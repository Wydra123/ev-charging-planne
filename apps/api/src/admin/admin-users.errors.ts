import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class UserNotFoundError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor(userId: string) {
    super('User not found.', { userId });
  }
}

export class AdminNotBlockableError extends DomainError {
  readonly code = ErrorCode.FORBIDDEN;

  constructor() {
    super('An admin cannot be blocked.');
  }
}

export class EmailNotSentError extends DomainError {
  readonly code = ErrorCode.UPSTREAM_UNAVAILABLE;

  constructor() {
    super('The e-mail was not sent. Please try again later.');
  }
}
