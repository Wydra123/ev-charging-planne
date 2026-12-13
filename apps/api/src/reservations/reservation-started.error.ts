import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class ReservationStartedError extends DomainError {
  readonly code = ErrorCode.RESERVATION_STARTED;

  constructor(start: Date) {
    super('The reservation has already started and cannot be cancelled.', {
      start: start.toISOString(),
    });
  }
}
