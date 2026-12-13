import { CHECK_IN_MAX_DISTANCE_M, ErrorCode, MAX_CHARGER_CODE_ATTEMPTS } from '@ev/shared';

import { DomainError } from '../../common/errors/domain-error';

export class CheckInNotOpenError extends DomainError {
  readonly code = ErrorCode.CHECK_IN_NOT_OPEN;

  constructor(opensAt: Date) {
    super('Arrival can be confirmed from 15 minutes before the start.', {
      opensAt: opensAt.toISOString(),
    });
  }
}

export class CheckInClosedError extends DomainError {
  readonly code = ErrorCode.CHECK_IN_CLOSED;

  constructor(closedAt: Date) {
    super('Arrival could be confirmed until 15 minutes after the start.', {
      closedAt: closedAt.toISOString(),
    });
  }
}

export class ReservationCancelledError extends DomainError {
  readonly code = ErrorCode.RESERVATION_CANCELLED;

  constructor() {
    super('The reservation is cancelled.');
  }
}

export class TooFarFromChargerError extends DomainError {
  readonly code = ErrorCode.TOO_FAR_FROM_CHARGER;

  constructor(distanceM: number) {
    super(
      `The location is ${distanceM} m from the charger; it must be within ${CHECK_IN_MAX_DISTANCE_M} m.`,
      {
        distanceM,
        maxDistanceM: CHECK_IN_MAX_DISTANCE_M,
      },
    );
  }
}

export class InvalidChargerCodeError extends DomainError {
  readonly code = ErrorCode.INVALID_CHARGER_CODE;

  constructor(attemptsLeft: number) {
    super('The code is not the one on the charger’s screen.', { attemptsLeft });
  }
}

export class TooManyCodeAttemptsError extends DomainError {
  readonly code = ErrorCode.TOO_MANY_ATTEMPTS;

  constructor() {
    super('Too many wrong codes for this reservation; confirm arrival with the location instead.', {
      maxAttempts: MAX_CHARGER_CODE_ATTEMPTS,
    });
  }
}
