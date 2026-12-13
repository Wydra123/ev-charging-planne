import {
  type AdminReservation,
  CHECK_IN_WINDOW_MIN,
  type CheckInMethod,
  reservationNumber,
} from '@ev/shared';

import { ukDate } from '@/features/reservations/start-slots';

const MINUTE_MS = 60_000;

export type AdminReservationState = 'upcoming' | 'inProgress' | 'finished' | 'noShow' | 'cancelled';

export function adminReservationState(
  reservation: AdminReservation,
  now: number,
): AdminReservationState {
  if (reservation.status === 'CANCELLED') {
    return 'cancelled';
  }
  if (reservation.status === 'NO_SHOW') {
    return 'noShow';
  }
  if (now >= Date.parse(reservation.end)) {
    return 'finished';
  }
  return now >= Date.parse(reservation.start) ? 'inProgress' : 'upcoming';
}

export type Presence =
  | { kind: 'waiting'; from: number; until: number }
  | { kind: 'confirmed'; at: string; method: CheckInMethod | null }
  | { kind: 'unconfirmed' }
  | { kind: 'absent'; until: number }
  | { kind: 'cancelled'; by: AdminReservation['cancelledBy'] };

export function presence(reservation: AdminReservation, now: number): Presence {
  const start = Date.parse(reservation.start);
  const window = CHECK_IN_WINDOW_MIN * MINUTE_MS;
  switch (adminReservationState(reservation, now)) {
    case 'cancelled':
      return { kind: 'cancelled', by: reservation.cancelledBy };
    case 'noShow':
      return { kind: 'absent', until: start + window };
    default:
      if (reservation.checkedInAt) {
        return {
          kind: 'confirmed',
          at: reservation.checkedInAt,
          method: reservation.checkInMethod,
        };
      }
      return now >= Date.parse(reservation.end)
        ? { kind: 'unconfirmed' }
        : { kind: 'waiting', from: start - window, until: start + window };
  }
}

export const ADMIN_RESERVATION_TABS = ['all', 'today', 'upcoming', 'noShow', 'cancelled'] as const;
export type AdminReservationTab = (typeof ADMIN_RESERVATION_TABS)[number];

export function inTab(tab: AdminReservationTab, reservation: AdminReservation, now: number) {
  switch (tab) {
    case 'all':
      return true;
    case 'today':
      return ukDate(reservation.start) === ukDate(now);
    default:
      return adminReservationState(reservation, now) === tab;
  }
}

export function fullName(user: Pick<AdminReservation['user'], 'firstName' | 'lastName'>) {
  return [user.firstName, user.lastName].filter(Boolean).join(' ');
}

export interface AdminReservationFilter {
  query: string;
  chargerId: string;
}

export function filterReservations(
  reservations: AdminReservation[],
  { query, chargerId }: AdminReservationFilter,
): AdminReservation[] {
  const needle = query.trim().toLocaleLowerCase();
  return reservations.filter(
    (reservation) =>
      (!chargerId || reservation.charger.id === chargerId) &&
      (!needle ||
        [reservationNumber(reservation.id), fullName(reservation.user), reservation.user.email]
          .join(' ')
          .toLocaleLowerCase()
          .includes(needle)),
  );
}
