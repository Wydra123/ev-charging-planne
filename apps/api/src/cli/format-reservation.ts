import type { Reservation } from '@ev/shared';
import type { Colors } from 'picocolors/types';

import type { ConflictingRange } from '../reservations/slot-taken.error';
import { formatRange } from './format-time';
import { formatUkRange } from './uk-time';

export function formatReservedConfirmation(reservation: Reservation, colors: Colors): string {
  const { charger } = reservation;
  return [
    `${colors.green('Reserved')} ${colors.bold(charger.code)} ${charger.name}, ${charger.city}`,
    `  ${formatRange(reservation.start, reservation.end)} (${formatUkRange(reservation.start, reservation.end)})`,
    colors.dim(`  Reservation id ${reservation.id}`),
  ].join('\n');
}

export function formatConflictHint(conflict: ConflictingRange | undefined): string {
  if (!conflict) {
    return 'Try again: the other reservation was just cancelled.';
  }
  const start = conflict.start.toISOString();
  const end = conflict.end.toISOString();
  return `Already booked ${formatRange(start, end)} (${formatUkRange(start, end)}). Choose another time or charger.`;
}
