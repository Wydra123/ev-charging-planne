import type { Reservation } from '@ev/shared';

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;

export type ConfirmedState =
  | {
      kind: 'upcoming';
      days: number;
      hours: number;
      minutes: number;
    }
  | { kind: 'ongoing' }
  | { kind: 'ended' }
  | { kind: 'cancelled' }
  | { kind: 'noShow' };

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
