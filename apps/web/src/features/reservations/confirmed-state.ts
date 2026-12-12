import type { Reservation } from '@ev/shared';

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;

/** Where a reservation stands, for the confirmation screen (D-196). */
export type ConfirmedState =
  | {
      kind: 'upcoming';
      /** Time to the start, rounded up to a minute and split, e.g. 13 h 20 min. */
      days: number;
      hours: number;
      minutes: number;
    }
  | { kind: 'ongoing' }
  | { kind: 'ended' }
  | { kind: 'cancelled' }
  /** Arrival was not confirmed in time (D-198). */
  | { kind: 'noShow' };

/**
 * The reservation's state at `now`: the screen can be opened again later from its address, so it
 * says what holds then, not only what held when the reservation was made.
 */
export function confirmedState(
  reservation: Pick<Reservation, 'start' | 'end' | 'status'>,
  now: number,
): ConfirmedState {
  if (reservation.status === 'CANCELLED') {
    return { kind: 'cancelled' };
  }
  if (reservation.status === 'NO_SHOW') {
    return { kind: 'noShow' };
  }
  if (Date.parse(reservation.end) <= now) {
    return { kind: 'ended' };
  }
  const left = Math.ceil((Date.parse(reservation.start) - now) / MINUTE_MS);
  if (left <= 0) {
    return { kind: 'ongoing' };
  }
  return {
    kind: 'upcoming',
    days: Math.floor(left / DAY_MINUTES),
    hours: Math.floor((left % DAY_MINUTES) / 60),
    minutes: left % 60,
  };
}
