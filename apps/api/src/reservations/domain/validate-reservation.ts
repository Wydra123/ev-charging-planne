import { MAX_CHARGING_HOURS, MIN_CHARGING_HOURS } from '@ev/shared';

import {
  InvalidDurationError,
  InvalidStartAlignmentError,
  ReservationInPastError,
  ReservationTooFarError,
} from './reservation-rule.errors';

export const RESERVATION_SLOT_MINUTES = 30;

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
  end: Date;
}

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
