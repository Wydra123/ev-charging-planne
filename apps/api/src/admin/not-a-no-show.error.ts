import { ErrorCode, type ReservationStatus } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** Only a no-show can be marked as attended (D-206); the reservation is something else now. */
export class NotANoShowError extends DomainError {
  readonly code = ErrorCode.NOT_A_NO_SHOW;

  constructor(status: ReservationStatus) {
    super('Only a no-show can be marked as attended.', { status });
  }
}
