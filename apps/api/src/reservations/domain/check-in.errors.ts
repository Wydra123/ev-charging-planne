import { CHECK_IN_MAX_DISTANCE_M, ErrorCode, MAX_CHARGER_CODE_ATTEMPTS } from '@ev/shared';

import { DomainError } from '../../common/errors/domain-error';

// Refused arrival confirmations (D-149, D-197).

/** 409: too early; `details.opensAt` says from when. */
export class CheckInNotOpenError extends DomainError {
  readonly code = ErrorCode.CHECK_IN_NOT_OPEN;

  constructor(opensAt: Date) {
    super('Arrival can be confirmed from 15 minutes before the start.', {
      opensAt: opensAt.toISOString(),
    });
  }
}

/** 409: too late; the reservation is about to be (or has been) marked as a no-show. */
export class CheckInClosedError extends DomainError {
  readonly code = ErrorCode.CHECK_IN_CLOSED;

  constructor(closedAt: Date) {
    super('Arrival could be confirmed until 15 minutes after the start.', {
      closedAt: closedAt.toISOString(),
    });
  }
}

/** 409: a cancelled reservation has nothing to arrive for. */
export class ReservationCancelledError extends DomainError {
  readonly code = ErrorCode.RESERVATION_CANCELLED;

  constructor() {
    super('The reservation is cancelled.');
  }
}

/** 422: the location is further than 150 m from the charger. */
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

/** 422: not the code on the charger's screen. */
export class InvalidChargerCodeError extends DomainError {
  readonly code = ErrorCode.INVALID_CHARGER_CODE;

  constructor(attemptsLeft: number) {
    super('The code is not the one on the charger’s screen.', { attemptsLeft });
  }
}

/** 429: too many wrong codes for this reservation; the location still works. */
export class TooManyCodeAttemptsError extends DomainError {
  readonly code = ErrorCode.TOO_MANY_ATTEMPTS;

  constructor() {
    super('Too many wrong codes for this reservation; confirm arrival with the location instead.', {
      maxAttempts: MAX_CHARGER_CODE_ATTEMPTS,
    });
  }
}
