import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class ReservationNotFoundError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor(reservationId: string) {
    super('Reservation not found.', { reservationId });
  }
}
