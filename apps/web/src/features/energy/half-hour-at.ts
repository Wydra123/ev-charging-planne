import type { DayMix, HalfHourShare } from '@ev/shared';

const HALF_HOUR_MS = 30 * 60 * 1000;

/**
 * The half-hour of the mix that `now` falls in, for „Teraz 55% czystej energii”. The API gives no
 * clean share for the present moment, but the mix has one for every half-hour of the three days
 * (D-169). `null` when the forecast has no such half-hour.
 */
export function halfHourAt(days: readonly DayMix[], now: Date | number): HalfHourShare | null {
  const time = new Date(now).getTime();
  for (const day of days) {
    for (const slot of day.slots) {
      const from = Date.parse(slot.from);
      if (from <= time && time < from + HALF_HOUR_MS) {
        return slot;
      }
    }
  }
  return null;
}
