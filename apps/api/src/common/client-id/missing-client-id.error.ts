import { CLIENT_ID_HEADER, ErrorCode } from '@ev/shared';

import { DomainError } from '../errors/domain-error';

/** The request has no client id header, or its value is not a UUID v4 (D-24). */
export class MissingClientIdError extends DomainError {
  readonly code = ErrorCode.MISSING_CLIENT_ID;

  constructor() {
    super(`The ${CLIENT_ID_HEADER} header must be a UUID v4.`);
  }
}
