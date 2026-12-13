import { ErrorCode, NO_SHOW_LIMIT, NO_SHOW_PERIOD_DAYS } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class ReservationsBlockedError extends DomainError {
  readonly code = ErrorCode.RESERVATIONS_BLOCKED;

  constructor(until: Date | null) {
    super(
      until
        ? `After ${NO_SHOW_LIMIT} no-shows in ${NO_SHOW_PERIOD_DAYS} days, new reservations are blocked until ${until.toISOString()}.`
        : 'An admin has blocked new reservations of this account.',
      { reason: until ? 'noShows' : 'admin', until: until?.toISOString() ?? null },
    );
  }
}
