import { MAX_CHARGING_HOURS, MIN_CHARGING_HOURS } from '@ev/shared';

import {
  InvalidDurationError,
  InvalidStartAlignmentError,
  ReservationInPastError,
  ReservationTooFarError,
} from './reservation-rule.errors';

/** Reservations start on a slot boundary, the same half hours as the energy data (D-21). */
export const RESERVATION_SLOT_MINUTES = 30;

/** The latest allowed start is this many days (of 24 h) after `now` (D-21). */
export const MAX_DAYS_AHEAD = 30;

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export interface ReservationRequest {
  start: Date;
  hours: number;
}

export interface ReservationTime {
  start: Date;
  /** Exclusive end, `start + hours` (D-20). */
  end: Date;
}

/**
 * Checks the booking rules of D-21 and returns the reserved range `[start, end)`.
 *
 * Rules, checked in this order (the first broken one is reported):
 * 1. `hours` is a whole number from 1 to 6;
 * 2. `start` is on a 30-minute boundary (UTC; UK offsets are whole hours, so the same in UK time);
 * 3. `start` is not before `now` (`start == now` is allowed);
 * 4. `start` is at most 30 × 24 h after `now` (inclusive).
 *
 * Works on UTC instants only, so a UK clock change inside the range does not change its length.
 *
 * @throws InvalidDurationError, InvalidStartAlignmentError, ReservationInPastError or
 *   ReservationTooFarError.
 */
export function validateReservation(request: ReservationRequest, now: Date): ReservationTime {
  const { start, hours } = request;

  if (!Number.isInteger(hours) || hours < MIN_CHARGING_HOURS || hours > MAX_CHARGING_HOURS) {
    throw new InvalidDurationError(hours);
  }
  if (start.getTime() % (RESERVATION_SLOT_MINUTES * MINUTE_MS) !== 0) {
    throw new InvalidStartAlignmentError(start, RESERVATION_SLOT_MINUTES);
  }
  if (start.getTime() < now.getTime()) {
    throw new ReservationInPastError(start);
  }
  const latestStart = new Date(now.getTime() + MAX_DAYS_AHEAD * DAY_MS);
  if (start.getTime() > latestStart.getTime()) {
    throw new ReservationTooFarError(start, latestStart, MAX_DAYS_AHEAD);
  }

  return { start, end: new Date(start.getTime() + hours * HOUR_MS) };
}
