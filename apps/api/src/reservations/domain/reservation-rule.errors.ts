import { ErrorCode, MAX_CHARGING_HOURS, MIN_CHARGING_HOURS } from '@ev/shared';

import { DomainError } from '../../common/errors/domain-error';

// Broken booking rules (D-21). All map to 422: the request is well-formed, the time is not allowed.

export class InvalidDurationError extends DomainError {
  readonly code = ErrorCode.INVALID_DURATION;

  constructor(hours: number) {
    super(
      `A reservation lasts a whole number of hours from ${MIN_CHARGING_HOURS} to ${MAX_CHARGING_HOURS}.`,
      { hours, min: MIN_CHARGING_HOURS, max: MAX_CHARGING_HOURS },
    );
  }
}

export class InvalidStartAlignmentError extends DomainError {
  readonly code = ErrorCode.INVALID_START_ALIGNMENT;

  constructor(start: Date, slotMinutes: number) {
    super(`A reservation starts on the hour or half past (every ${slotMinutes} minutes).`, {
      start: start.toISOString(),
      slotMinutes,
    });
  }
}

export class ReservationInPastError extends DomainError {
  readonly code = ErrorCode.RESERVATION_IN_PAST;

  constructor(start: Date) {
    super('A reservation cannot start in the past.', { start: start.toISOString() });
  }
}

export class ReservationTooFarError extends DomainError {
  readonly code = ErrorCode.RESERVATION_TOO_FAR;

  constructor(start: Date, latestStart: Date, maxDaysAhead: number) {
    super(`A reservation can start at most ${maxDaysAhead} days ahead.`, {
      start: start.toISOString(),
      latestStart: latestStart.toISOString(),
    });
  }
}
