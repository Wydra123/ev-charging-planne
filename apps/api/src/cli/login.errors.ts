import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** `ev login` lacks the e-mail or the password and cannot ask, because there is no terminal. */
export class MissingLoginInputError extends DomainError {
  readonly code = ErrorCode.VALIDATION_ERROR;

  constructor(missingEmail: boolean, missingPassword: boolean) {
    const missing = [
      ...(missingEmail ? ['--email'] : []),
      ...(missingPassword ? ['the EV_PASSWORD environment variable'] : []),
    ];
    const them = missing.length > 1 ? 'them' : 'it';
    super(`Missing ${missing.join(' and ')}. Provide ${them}, or run in a terminal to be asked.`, {
      missing,
    });
  }
}
