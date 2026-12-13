import { CHECK_IN_WINDOW_MIN, type Reservation } from '@ev/shared';

import { ukDate } from './start-slots';

const MINUTE_MS = 60_000;

export interface CheckInWindow {
  opensAt: number;
  closesAt: number;
}

export type CheckInStage =
  | { kind: 'cancelled' }
  | { kind: 'noShow' }
  | { kind: 'done'; at: string }
  | { kind: 'early' }
  | {
      kind: 'open';
      minutesLeft: number;
    }
  | { kind: 'closed' };

export function checkInWindow(start: string): CheckInWindow {
  const startMs = Date.parse(start);
  return {
    opensAt: startMs - CHECK_IN_WINDOW_MIN * MINUTE_MS,
    closesAt: startMs + CHECK_IN_WINDOW_MIN * MINUTE_MS,
  };
}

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

export function checkInProgress(start: string, at: number): number {
  const { opensAt, closesAt } = checkInWindow(start);
  return Math.min(1, Math.max(0, (at - opensAt) / (closesAt - opensAt)));
}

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
