import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class InvalidCliConfigError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor(path: string, reason: string) {
    super(
      `Invalid CLI config ${path}: ${reason}. Fix the file, or delete it and sign in again with ` +
        '`ev login` (reservations belong to the account, so none are lost).',
    );
  }
}
