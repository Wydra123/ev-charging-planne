import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class UpstreamUnavailableError extends DomainError {
  readonly code = ErrorCode.UPSTREAM_UNAVAILABLE;

  constructor() {
    super('The Carbon Intensity API is unavailable. Please try again later.');
  }
}
