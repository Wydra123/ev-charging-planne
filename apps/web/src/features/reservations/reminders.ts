import type { Me, Reservation } from '@ev/shared';

import { canCancel } from './my-reservations';
import { ukDate } from './start-slots';

const MINUTE_MS = 60 * 1000;

export function reminderTime(start: string, leadMin: number, now: number): Date | null {
  const at = Date.parse(start) - leadMin * MINUTE_MS;
  return at > now ? new Date(at) : null;
}

export function isUkToday(instant: Date | string, now: number): boolean {
  return ukDate(instant) === ukDate(now);
}

export type ReminderStatus =
  | { kind: 'none' }
  | { kind: 'sent'; at: string }
  | { kind: 'accountOff' }
  | { kind: 'on'; at: string }
  | { kind: 'off'; at: Date | null };

export function reminderStatus(reservation: Reservation, me: Me, now: number): ReminderStatus {
  if (reservation.reminderSentAt) {
    return { kind: 'sent', at: reservation.reminderSentAt };
  }
  if (!canCancel(reservation, now)) {
    return { kind: 'none' };
  }
  if (me.remindLeadMin === null) {
    return { kind: 'accountOff' };
  }
  if (reservation.remindAt) {
    return { kind: 'on', at: reservation.remindAt };
  }
  return { kind: 'off', at: reminderTime(reservation.start, me.remindLeadMin, now) };
}
