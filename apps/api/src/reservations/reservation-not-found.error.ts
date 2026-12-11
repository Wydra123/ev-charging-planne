import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** No reservation of the caller has this id. Also used for other clients' reservations (D-23). */
export class ReservationNotFoundError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor(reservationId: string) {
    super('Reservation not found.', { reservationId });
  }
}
