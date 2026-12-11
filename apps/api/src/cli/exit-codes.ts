import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/**
 * Process exit code for each error code (D-31): 1 = invalid input, 2 = conflict,
 * 3 = energy data unavailable, 4 = unexpected error. Exhaustive like `ERROR_HTTP_STATUS`,
 * so a new error code does not compile without an exit code.
 */
export const ERROR_EXIT_CODE: Record<ErrorCode, number> = {
  [ErrorCode.VALIDATION_ERROR]: 1,
  [ErrorCode.NOT_FOUND]: 1,
  [ErrorCode.INSUFFICIENT_DATA]: 3,
  [ErrorCode.UPSTREAM_UNAVAILABLE]: 3,
  [ErrorCode.INTERNAL_ERROR]: 4,
};

/** Exit code for anything a command throws; errors that are not domain errors count as internal. */
export function exitCodeFor(error: unknown): number {
  return error instanceof DomainError
    ? ERROR_EXIT_CODE[error.code]
    : ERROR_EXIT_CODE[ErrorCode.INTERNAL_ERROR];
}
