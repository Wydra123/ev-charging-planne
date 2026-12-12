import { DEFAULT_REMIND_LEAD_MIN, type Me, type Reservation } from '@ev/shared';

import { canCancel } from './my-reservations';
import { ukDate } from './start-slots';

const MINUTE_MS = 60 * 1000;

/** The lead a reservation gets: the account's, or the default while reminders are off (D-190). */
export function leadOf(me: Me): number {
  return me.remindLeadMin ?? DEFAULT_REMIND_LEAD_MIN;
}

/**
 * When the reminder of a reservation starting at `start` would be due, as the API counts it
 * (D-190): `leadMin` before the start, or `null` when that moment is not after `now`.
 */
export function reminderTime(start: string, leadMin: number, now: number): Date | null {
  const at = Date.parse(start) - leadMin * MINUTE_MS;
  return at > now ? new Date(at) : null;
}

/** Whether `instant` falls on today's UK date: „dziś 18:00” instead of a date. */
export function isUkToday(instant: Date | string, now: number): boolean {
  return ukDate(instant) === ukDate(now);
}

/** What „Moje rezerwacje” says about the reminder of a reservation (design `Moje`, D-193). */
export type ReminderStatus =
  | { kind: 'none' }
  | { kind: 'sent'; at: string }
  | { kind: 'accountOff' }
  | { kind: 'on'; at: string }
  /** `at`: when it would be due if turned on; `null` when too late for one. */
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
