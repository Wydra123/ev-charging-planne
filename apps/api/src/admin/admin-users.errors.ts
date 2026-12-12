import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** No account has this id. */
export class UserNotFoundError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor(userId: string) {
    super('User not found.', { userId });
  }
}

/** Admins cannot be blocked, so the panel always has someone to unblock others (D-209). */
export class AdminNotBlockableError extends DomainError {
  readonly code = ErrorCode.FORBIDDEN;

  constructor() {
    super('An admin cannot be blocked.');
  }
}
