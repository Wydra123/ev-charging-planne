import { CHECK_IN_WINDOW_MIN, type Reservation } from '@ev/shared';

import { ukDate } from './start-slots';

const MINUTE_MS = 60_000;

/** When arrival can be confirmed: from 15 min before the start to 15 min after it, both included. */
export interface CheckInWindow {
  opensAt: number;
  closesAt: number;
}

/** Where confirming the arrival of a reservation stands at `now` (D-149, D-197). */
export type CheckInStage =
  | { kind: 'cancelled' }
  /** Not confirmed in time: the charger went back to others (D-198). */
  | { kind: 'noShow' }
  | { kind: 'done'; at: string }
  | { kind: 'early' }
  | {
      kind: 'open';
      /** Minutes until the window closes, rounded up: „zostało 23 min” at 18:52 for 19:15. */
      minutesLeft: number;
    }
  /** The window has closed, but the job that marks no-shows has not run yet. */
  | { kind: 'closed' };

/** The check-in window of a reservation that starts at `start` (D-149). */
export function checkInWindow(start: string): CheckInWindow {
  const startMs = Date.parse(start);
  return {
    opensAt: startMs - CHECK_IN_WINDOW_MIN * MINUTE_MS,
    closesAt: startMs + CHECK_IN_WINDOW_MIN * MINUTE_MS,
  };
}

/** The stage of `reservation` at `now`, in the order the API checks it (D-197). */
export function checkInStage(
  reservation: Pick<Reservation, 'start' | 'status' | 'checkedInAt'>,
  now: number,
): CheckInStage {
  if (reservation.status === 'CANCELLED') {
    return { kind: 'cancelled' };
  }
  if (reservation.status === 'NO_SHOW') {
    return { kind: 'noShow' };
  }
  if (reservation.checkedInAt) {
    return { kind: 'done', at: reservation.checkedInAt };
  }
  const { opensAt, closesAt } = checkInWindow(reservation.start);
  if (now < opensAt) {
    return { kind: 'early' };
  }
  if (now <= closesAt) {
    return { kind: 'open', minutesLeft: Math.ceil((closesAt - now) / MINUTE_MS) };
  }
  return { kind: 'closed' };
}

/**
 * How far into the check-in window `at` is, from 0 to 1: the bar under the window, as in the
 * design (23% at 18:52 for 18:45–19:15).
 */
export function checkInProgress(start: string, at: number): number {
  const { opensAt, closesAt } = checkInWindow(start);
  return Math.min(1, Math.max(0, (at - opensAt) / (closesAt - opensAt)));
}

/**
 * Whether „Moje rezerwacje” offers to confirm arrival (design `Moje`): for a reservation that still
 * waits for it and starts on the same UK day, or whose window is already open. `open` says
 * whether it can be done right now or only from `opensAt`.
 */
export function checkInPrompt(
  reservation: Pick<Reservation, 'start' | 'status' | 'checkedInAt'>,
  now: number,
): { open: boolean; opensAt: number } | null {
  const stage = checkInStage(reservation, now);
  const { opensAt } = checkInWindow(reservation.start);
  if (stage.kind === 'open') {
    return { open: true, opensAt };
  }
  if (stage.kind === 'early' && ukDate(reservation.start) === ukDate(now)) {
    return { open: false, opensAt };
  }
  return null;
}
