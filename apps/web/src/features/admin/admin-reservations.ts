import {
  type AdminReservation,
  CHECK_IN_WINDOW_MIN,
  type CheckInMethod,
  reservationNumber,
} from '@ev/shared';

import { ukDate } from '@/features/reservations/start-slots';

const MINUTE_MS = 60_000;

/** Where a reservation stands in the panel (design `AdminRezerwacje`, column „Status”). */
export type AdminReservationState = 'upcoming' | 'inProgress' | 'finished' | 'noShow' | 'cancelled';

/** The state of `reservation` at `now`: an active one by its hours `[start, end)` (D-20). */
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

/** Column „Obecność”: whether the client confirmed arriving (D-149) and what to add below. */
export type Presence =
  /** Arrival can be confirmed from `from` to `until`; `from` is past once the hours have begun. */
  | { kind: 'waiting'; from: number; until: number }
  | { kind: 'confirmed'; at: string; method: CheckInMethod | null }
  /** Over without a confirmation: from before check-in existed or the no-show job did not run. */
  | { kind: 'unconfirmed' }
  | { kind: 'absent'; until: number }
  | { kind: 'cancelled'; by: AdminReservation['cancelledBy'] };

/** The presence of `reservation` at `now`, as the design words it („check-in od 18:45”). */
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

/** The status tabs of the list (design `AdminRezerwacje`). */
export const ADMIN_RESERVATION_TABS = ['all', 'today', 'upcoming', 'noShow', 'cancelled'] as const;
export type AdminReservationTab = (typeof ADMIN_RESERVATION_TABS)[number];

/** Whether `reservation` belongs in `tab` at `now`; „Dziś” is any starting on today's UK date. */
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

/** First and last name, as the panel shows a client. */
export function fullName(user: Pick<AdminReservation['user'], 'firstName' | 'lastName'>) {
  return [user.firstName, user.lastName].filter(Boolean).join(' ');
}

/** What the list is narrowed to above the tabs. */
export interface AdminReservationFilter {
  /** Part of the reservation's number, the client's name or e-mail, in any case. */
  query: string;
  /** A charger's id; empty for all. */
  chargerId: string;
}

/** The reservations matching `filter`, in the API's order (the latest start first). */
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
