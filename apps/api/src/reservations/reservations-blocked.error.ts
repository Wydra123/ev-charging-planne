import { ErrorCode, NO_SHOW_LIMIT, NO_SHOW_PERIOD_DAYS } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** New reservations are blocked for a while after repeated no-shows (D-198). */
export class ReservationsBlockedError extends DomainError {
  readonly code = ErrorCode.RESERVATIONS_BLOCKED;

  constructor(until: Date) {
    super(
      `After ${NO_SHOW_LIMIT} no-shows in ${NO_SHOW_PERIOD_DAYS} days, new reservations are blocked until ${until.toISOString()}.`,
      { until: until.toISOString() },
    );
  }
}
