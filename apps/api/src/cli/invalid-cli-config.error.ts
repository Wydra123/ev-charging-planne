import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** The CLI config file exists but cannot be used; it is never overwritten (D-140). */
export class InvalidCliConfigError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor(path: string, reason: string) {
    super(
      `Invalid CLI config ${path}: ${reason}. Fix the file, or delete it to get a new client id ` +
        '(reservations made with the old one will no longer be listed).',
    );
  }
}
