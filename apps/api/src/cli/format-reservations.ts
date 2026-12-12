import type { Reservation } from '@ev/shared';
import Table from 'cli-table3';
import type { Colors } from 'picocolors/types';

import { formatRange } from './format-time';

export type ReservationState = 'Upcoming' | 'In progress' | 'Finished' | 'Cancelled' | 'No-show';

/** Where a reservation stands at `now`; ranges are half-open `[start, end)` (D-20). */
export function reservationState(reservation: Reservation, now: Date): ReservationState {
  if (reservation.status === 'CANCELLED') {
    return 'Cancelled';
  }
  if (reservation.status === 'NO_SHOW') {
    return 'No-show';
  }
  if (now.getTime() < Date.parse(reservation.start)) {
    return 'Upcoming';
  }
  return now.getTime() < Date.parse(reservation.end) ? 'In progress' : 'Finished';
}

/**
 * Renders the client's reservations as a table in the order given (by start from the API).
 * The full id is shown because `ev cancel <id>` needs it.
 */
export function formatReservations(reservations: Reservation[], now: Date, colors: Colors): string {
  if (reservations.length === 0) {
    return colors.dim('No reservations yet.');
  }

  const stateColor: Record<ReservationState, (text: string) => string> = {
    Upcoming: colors.green,
    'In progress': colors.yellow,
    Finished: colors.dim,
    Cancelled: colors.red,
    'No-show': colors.red,
  };

  const table = new Table({
    head: ['ID', 'Charger', 'Time', 'State'].map((title) => colors.bold(title)),
    chars: { mid: '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
    style: { head: [], border: [] },
  });
  table.push(
    ...reservations.map((reservation) => {
      const state = reservationState(reservation, now);
      return [
        reservation.id,
        `${colors.bold(reservation.charger.code)} ${reservation.charger.name}`,
        formatRange(reservation.start, reservation.end),
        stateColor[state](state),
      ];
    }),
  );
  return table.toString();
}
