import { ErrorCode } from '@ev/shared';
import { ZodError } from 'zod';

import { DomainError } from '../common/errors/domain-error';

export const ERROR_EXIT_CODE: Record<ErrorCode, number> = {
  [ErrorCode.VALIDATION_ERROR]: 1,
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
  [ErrorCode.RESERVATION_CANCELLED]: 2,
  [ErrorCode.CHECK_IN_NOT_OPEN]: 2,
  [ErrorCode.CHECK_IN_CLOSED]: 2,
  [ErrorCode.TOO_FAR_FROM_CHARGER]: 1,
  [ErrorCode.INVALID_CHARGER_CODE]: 1,
  [ErrorCode.TOO_MANY_ATTEMPTS]: 1,
  [ErrorCode.RESERVATIONS_BLOCKED]: 1,
  [ErrorCode.NOT_A_NO_SHOW]: 2,
  [ErrorCode.INSUFFICIENT_DATA]: 3,
  [ErrorCode.UPSTREAM_UNAVAILABLE]: 3,
  [ErrorCode.INTERNAL_ERROR]: 4,
};

export function exitCodeFor(error: unknown): number {
  if (error instanceof DomainError) {
    return ERROR_EXIT_CODE[error.code];
  }
  if (error instanceof ZodError) {
    return ERROR_EXIT_CODE[ErrorCode.VALIDATION_ERROR];
  }
  return ERROR_EXIT_CODE[ErrorCode.INTERNAL_ERROR];
}
