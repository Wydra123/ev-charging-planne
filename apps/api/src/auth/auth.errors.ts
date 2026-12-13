import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class EmailTakenError extends DomainError {
  readonly code = ErrorCode.EMAIL_TAKEN;

  constructor() {
    super('An account with this e-mail already exists.');
  }
}

export class InvalidCredentialsError extends DomainError {
  readonly code = ErrorCode.INVALID_CREDENTIALS;

  constructor() {
    super('Wrong e-mail or password.');
  }
}

export class AccountBlockedError extends DomainError {
  readonly code = ErrorCode.ACCOUNT_BLOCKED;

  constructor() {
    super('This account has been blocked by an admin.');
  }
}

export class UnauthenticatedError extends DomainError {
  readonly code = ErrorCode.UNAUTHENTICATED;

  constructor() {
    super('Sign in to continue.');
  }
}

export class AdminOnlyError extends DomainError {
  readonly code = ErrorCode.FORBIDDEN;

  constructor() {
    super('Only an admin can do this.');
  }
}

export class DemoAccountMissingError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor() {
    super('The demo account is not set up.');
  }
}

export class DemoAccountReadOnlyError extends DomainError {
  readonly code = ErrorCode.FORBIDDEN;

  constructor(fields: readonly string[]) {
    super('The personal data of the demo account cannot be changed.', { fields });
  }
}
