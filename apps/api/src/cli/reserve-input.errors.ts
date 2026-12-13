import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class InvalidStartTimeError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor(start: string, reason: string) {
    super(`Invalid start "${start}": ${reason}.`, { start });
  }
}

export class UnknownChargerCodeError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor(code: string, available: string[]) {
    super(`Unknown charger "${code}". Available: ${available.join(', ')}.`, { code, available });
  }
}

export class MissingReserveOptionsError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor(missing: string[]) {
    super(
      `Missing ${missing.join(', ')}. Pass all options, or run in a terminal to be asked for them.`,
      { missing },
    );
  }
}
