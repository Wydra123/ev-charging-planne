import { ErrorCode } from '@ev/shared';
import { ZodError } from 'zod';

import { DomainError } from '../common/errors/domain-error';

/**
 * Process exit code for each error code (D-31): 1 = invalid input, 2 = conflict,
 * 3 = energy data unavailable, 4 = unexpected error. Exhaustive like `ERROR_HTTP_STATUS`,
 * so a new error code does not compile without an exit code.
 */
export const ERROR_EXIT_CODE: Record<ErrorCode, number> = {
  [ErrorCode.VALIDATION_ERROR]: 1,
  // Account errors are about who is asking, not a booking conflict, so 1 like other bad input (D-143).
  [ErrorCode.UNAUTHENTICATED]: 1,
  [ErrorCode.INVALID_CREDENTIALS]: 1,
  [ErrorCode.ACCOUNT_BLOCKED]: 1,
  [ErrorCode.FORBIDDEN]: 1,
  [ErrorCode.EMAIL_TAKEN]: 1,
  [ErrorCode.RESERVATION_IN_PAST]: 1,
  [ErrorCode.INVALID_DURATION]: 1,
  [ErrorCode.INVALID_START_ALIGNMENT]: 1,
  [ErrorCode.RESERVATION_TOO_FAR]: 1,
  [ErrorCode.NOT_FOUND]: 1,
  [ErrorCode.SLOT_TAKEN]: 2,
  [ErrorCode.RESERVATION_STARTED]: 2,
  // Arrival is confirmed only in the app (D-149); the CLI never meets these, but the map is exhaustive.
  [ErrorCode.RESERVATION_CANCELLED]: 2,
  [ErrorCode.CHECK_IN_NOT_OPEN]: 2,
  [ErrorCode.CHECK_IN_CLOSED]: 2,
  [ErrorCode.TOO_FAR_FROM_CHARGER]: 1,
  [ErrorCode.INVALID_CHARGER_CODE]: 1,
  [ErrorCode.TOO_MANY_ATTEMPTS]: 1,
  // Who is asking, like FORBIDDEN (D-198).
  [ErrorCode.RESERVATIONS_BLOCKED]: 1,
  // The admin panel's only (D-206); the CLI never meets it, but the map is exhaustive.
  [ErrorCode.NOT_A_NO_SHOW]: 2,
  [ErrorCode.INSUFFICIENT_DATA]: 3,
  [ErrorCode.UPSTREAM_UNAVAILABLE]: 3,
  [ErrorCode.INTERNAL_ERROR]: 4,
};

/**
 * Exit code for anything a command throws. Invalid input (`ZodError`) is a validation error, as in
 * the HTTP exception filter; anything else that is not a domain error counts as internal.
 */
export function exitCodeFor(error: unknown): number {
  if (error instanceof DomainError) {
    return ERROR_EXIT_CODE[error.code];
  }
  if (error instanceof ZodError) {
    return ERROR_EXIT_CODE[ErrorCode.VALIDATION_ERROR];
  }
  return ERROR_EXIT_CODE[ErrorCode.INTERNAL_ERROR];
}
