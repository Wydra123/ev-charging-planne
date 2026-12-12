import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** `--start` of `ev reserve` is not a London wall-clock time that exists (D-141). */
export class InvalidStartTimeError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor(start: string, reason: string) {
    super(`Invalid start "${start}": ${reason}.`, { start });
  }
}

/** No charger has the code given to `ev reserve --charger`. */
export class UnknownChargerCodeError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor(code: string, available: string[]) {
    super(`Unknown charger "${code}". Available: ${available.join(', ')}.`, { code, available });
  }
}

/** `ev reserve` lacks options and cannot ask for them, because there is no terminal (D-141). */
export class MissingReserveOptionsError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor(missing: string[]) {
    super(
      `Missing ${missing.join(', ')}. Pass all options, or run in a terminal to be asked for them.`,
      { missing },
    );
  }
}
