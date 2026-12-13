import {
  CHECK_IN_WINDOW_MIN,
  NO_SHOW_BLOCK_DAYS,
  NO_SHOW_LIMIT,
  NO_SHOW_PERIOD_DAYS,
} from '@ev/shared';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const NO_SHOW_LOOKBACK_MS = 2 * HOUR_MS;

export function noShowStarts(now: Date): { from: Date; before: Date } {
  const before = new Date(now.getTime() - CHECK_IN_WINDOW_MIN * MINUTE_MS);
  return { from: new Date(before.getTime() - NO_SHOW_LOOKBACK_MS), before };
}

export function blockAfterNoShows(starts: readonly Date[], now: Date): Date | null {
  const since = now.getTime() - NO_SHOW_PERIOD_DAYS * DAY_MS;
  const recent = starts.filter((start) => start.getTime() >= since && start <= now).length;
  return recent >= NO_SHOW_LIMIT ? new Date(now.getTime() + NO_SHOW_BLOCK_DAYS * DAY_MS) : null;
}
