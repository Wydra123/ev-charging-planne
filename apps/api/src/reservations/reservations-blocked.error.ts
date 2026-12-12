import { ErrorCode, NO_SHOW_LIMIT, NO_SHOW_PERIOD_DAYS } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/**
 * New reservations are blocked: for a while after repeated no-shows (D-198), or by an admin until
 * unblocked (D-209). `details.reason` says which; `details.until` is `null` for an admin's block.
 */
export class ReservationsBlockedError extends DomainError {
  readonly code = ErrorCode.RESERVATIONS_BLOCKED;

  /** @param until the end of a no-show block, or `null` for an admin's block. */
  constructor(until: Date | null) {
    super(
      until
        ? `After ${NO_SHOW_LIMIT} no-shows in ${NO_SHOW_PERIOD_DAYS} days, new reservations are blocked until ${until.toISOString()}.`
        : 'An admin has blocked new reservations of this account.',
      { reason: until ? 'noShows' : 'admin', until: until?.toISOString() ?? null },
    );
  }
}
