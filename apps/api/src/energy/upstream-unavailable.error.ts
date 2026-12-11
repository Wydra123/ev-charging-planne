import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** The Carbon Intensity API failed, timed out or returned unusable data. */
export class UpstreamUnavailableError extends DomainError {
  readonly code = ErrorCode.UPSTREAM_UNAVAILABLE;

  constructor() {
    super('The Carbon Intensity API is unavailable. Please try again later.');
  }
}
