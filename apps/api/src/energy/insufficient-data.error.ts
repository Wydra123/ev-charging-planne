import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class InsufficientDataError extends DomainError {
  readonly code = ErrorCode.INSUFFICIENT_DATA;

  constructor(hours: number) {
    super(`Not enough forecast data to find a ${hours}-hour charging window.`, { hours });
  }
}
