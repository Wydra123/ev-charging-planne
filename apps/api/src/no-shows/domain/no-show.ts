import {
  CHECK_IN_WINDOW_MIN,
  NO_SHOW_BLOCK_DAYS,
  NO_SHOW_LIMIT,
  NO_SHOW_PERIOD_DAYS,
} from '@ev/shared';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * How far back the no-show job looks (D-198). A reservation is marked by the first run after its
 * check-in closes; one the job missed for longer (it was off) stays as it was, so nobody is
 * blocked for the job's downtime, and old reservations from before check-in existed are left alone.
 */
export const NO_SHOW_LOOKBACK_MS = 2 * HOUR_MS;

/**
 * Which starts make an unconfirmed reservation a no-show at `now` (D-149): those whose check-in
 * has closed (start + 15 min < now), at most {@link NO_SHOW_LOOKBACK_MS} before that.
 */
export function noShowStarts(now: Date): { from: Date; before: Date } {
  const before = new Date(now.getTime() - CHECK_IN_WINDOW_MIN * MINUTE_MS);
  return { from: new Date(before.getTime() - NO_SHOW_LOOKBACK_MS), before };
}

/**
 * Until when a client may not book after no-shows (D-198): with 3 no-shows starting in the last 30
 * days, for 7 days from `now`; otherwise not at all.
 *
 * @param starts the starts of the client's no-shows.
 */
export function blockAfterNoShows(starts: readonly Date[], now: Date): Date | null {
  const since = now.getTime() - NO_SHOW_PERIOD_DAYS * DAY_MS;
  const recent = starts.filter((start) => start.getTime() >= since && start <= now).length;
  return recent >= NO_SHOW_LIMIT ? new Date(now.getTime() + NO_SHOW_BLOCK_DAYS * DAY_MS) : null;
}
