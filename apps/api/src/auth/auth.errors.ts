import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** Registration with an e-mail that already has an account (D-143). */
export class EmailTakenError extends DomainError {
  readonly code = ErrorCode.EMAIL_TAKEN;

  constructor() {
    super('An account with this e-mail already exists.');
  }
}

/**
 * Wrong e-mail or password. One error for both, so the answer does not reveal whether an account
 * exists (D-152).
 */
export class InvalidCredentialsError extends DomainError {
  readonly code = ErrorCode.INVALID_CREDENTIALS;

  constructor() {
    super('Wrong e-mail or password.');
  }
}

/**
 * A sign-in to an account an admin has blocked (D-221). Said only after the right password, so it
 * does not reveal to a stranger which accounts exist.
 */
export class AccountBlockedError extends DomainError {
  readonly code = ErrorCode.ACCOUNT_BLOCKED;

  constructor() {
    super('This account has been blocked by an admin.');
  }
}

/** No session, or one that is unknown or expired (D-143). */
export class UnauthenticatedError extends DomainError {
  readonly code = ErrorCode.UNAUTHENTICATED;

  constructor() {
    super('Sign in to continue.');
  }
}

/** A route of the admin panel for someone without the admin role (D-148). */
export class AdminOnlyError extends DomainError {
  readonly code = ErrorCode.FORBIDDEN;

  constructor() {
    super('Only an admin can do this.');
  }
}

/** `POST /api/auth/demo` before the seed has created the demo account (D-146). */
export class DemoAccountMissingError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor() {
    super('The demo account is not set up.');
  }
}

/** A change of the demo account's personal data, which is shared by every visitor (D-146). */
export class DemoAccountReadOnlyError extends DomainError {
  readonly code = ErrorCode.FORBIDDEN;

  constructor(fields: readonly string[]) {
    super('The personal data of the demo account cannot be changed.', { fields });
  }
}
