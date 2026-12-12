import type { Reservation } from '@ev/shared';

import { ukDate } from './start-slots';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Where a reservation stands at `now`, as the list shows it. Intervals are `[start, end)` (D-20),
 * so a reservation starting this minute is already in progress and can no longer be cancelled
 * (D-137).
 */
export type ReservationState =
  'today' | 'upcoming' | 'inProgress' | 'finished' | 'cancelled' | 'noShow';

/** The two tabs of „Moje rezerwacje”. */
export interface ReservationTabs {
  /** Not over yet and not cancelled; the soonest first. */
  upcoming: Reservation[];
  /** Over, cancelled or missed; the latest first. */
  past: Reservation[];
}

/**
 * The state of `reservation` at `now`: „today” is an active one that starts later on the same UK
 * day (the design's „Dziś”), the rest follow the CLI's states (D-140).
 */
export function reservationState(reservation: Reservation, now: number): ReservationState {
  if (reservation.status === 'CANCELLED') {
    return 'cancelled';
  }
  // Arrival was not confirmed in time, so the charger went back to others (D-198).
  if (reservation.status === 'NO_SHOW') {
    return 'noShow';
  }
  const start = Date.parse(reservation.start);
  if (now >= Date.parse(reservation.end)) {
    return 'finished';
  }
  if (now >= start) {
    return 'inProgress';
  }
  return ukDate(reservation.start) === ukDate(now) ? 'today' : 'upcoming';
}

/** Only an active reservation that has not started yet can be cancelled (D-23, D-137). */
export function canCancel(reservation: Reservation, now: number): boolean {
  return reservation.status === 'ACTIVE' && Date.parse(reservation.start) > now;
}

/** Whole hours, as booked (D-21): the API keeps every reservation 1–6 h long. */
export function reservationHours(reservation: Reservation): number {
  return Math.round((Date.parse(reservation.end) - Date.parse(reservation.start)) / HOUR_MS);
}

/**
 * Splits the account's reservations into the two tabs at `now`. The API sends them by start, then
 * by creation (D-136); the past tab turns that round, so the most recent comes first.
 */
export function reservationTabs(reservations: Reservation[], now: number): ReservationTabs {
  const upcoming: Reservation[] = [];
  const past: Reservation[] = [];
  for (const reservation of reservations) {
    const state = reservationState(reservation, now);
    (state === 'finished' || state === 'cancelled' || state === 'noShow' ? past : upcoming).push(
      reservation,
    );
  }
  return { upcoming, past: past.reverse() };
}
