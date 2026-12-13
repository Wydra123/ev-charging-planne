import type { Reservation } from '@ev/shared';

import { ukDate } from './start-slots';

const HOUR_MS = 60 * 60 * 1000;

export type ReservationState =
  'today' | 'upcoming' | 'inProgress' | 'finished' | 'cancelled' | 'noShow';

export interface ReservationTabs {
  upcoming: Reservation[];
  past: Reservation[];
}

export function reservationState(reservation: Reservation, now: number): ReservationState {
  if (reservation.status === 'CANCELLED') {
    return 'cancelled';
  }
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

export function canCancel(reservation: Reservation, now: number): boolean {
  return reservation.status === 'ACTIVE' && Date.parse(reservation.start) > now;
}

export function reservationHours(reservation: Reservation): number {
  return Math.round((Date.parse(reservation.end) - Date.parse(reservation.start)) / HOUR_MS);
}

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
