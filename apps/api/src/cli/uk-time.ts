import { TZDate, tzOffset } from '@date-fns/tz';
import { format } from 'date-fns';

import { UK_TIME_ZONE } from '../energy/domain/uk-day-ranges';
import { InvalidStartTimeError } from './reserve-input.errors';
import { joinRange } from './format-time';

/** How `ev reserve --start` is written: a wall-clock time in London. */
export const UK_TIME_FORMAT = 'YYYY-MM-DD HH:mm';

const UK_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;
const MINUTE_MS = 60 * 1000;
// UK offsets from UTC in minutes: BST first, so a time that happens twice resolves to the first one.
const UK_OFFSETS = [60, 0];

/**
 * The UTC instant of a London wall-clock time `YYYY-MM-DD HH:mm` (D-141).
 * When the clocks go back, 01:00–01:59 happens twice; the first occurrence (BST) is used.
 *
 * @throws InvalidStartTimeError when the text is not a real date and time, or when the time is
 * skipped by the clocks going forward (01:00–01:59 on the last Sunday of March).
 */
export function parseUkTime(text: string): Date {
  const match = UK_TIME_PATTERN.exec(text.trim());
  if (!match) {
    throw new InvalidStartTimeError(text, `use ${UK_TIME_FORMAT}, UK time`);
  }
  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  // Date.UTC rolls over (Feb 30 → Mar 2, 24:00 → next day); a real date maps back to itself.
  const check = new Date(asUtc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute
  ) {
    throw new InvalidStartTimeError(text, 'there is no such date or time');
  }

  for (const offset of UK_OFFSETS) {
    const instant = new Date(asUtc - offset * MINUTE_MS);
    if (tzOffset(UK_TIME_ZONE, instant) === offset) {
      return instant;
    }
  }
  throw new InvalidStartTimeError(text, 'this time is skipped when the UK clocks go forward');
}

/** `2027-07-10T09:00:00.000Z` → `2027-07-10 10:00`, the London wall-clock time. */
export function formatUkTime(iso: string): string {
  return format(new TZDate(iso, UK_TIME_ZONE), 'yyyy-MM-dd HH:mm');
}

/** `2027-07-10 10:00–12:00 UK time`, or both dates when the range crosses midnight in London. */
export function formatUkRange(startIso: string, endIso: string): string {
  return joinRange(formatUkTime(startIso), formatUkTime(endIso), 'UK time');
}
