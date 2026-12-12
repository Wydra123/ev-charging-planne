import { CLEAN_FUELS } from '@ev/shared';

import type { GenerationSlot } from './generation-slot';
import type { TimeRange } from './normalize-slots';

/** How far ahead of `now` a charging window may end (D-14). */
export const WINDOW_HORIZON_HOURS = 48;

const SLOTS_PER_HOUR = 2;
const HOUR_MS = 60 * 60 * 1000;

/**
 * Whether a slot can be part of a charging window (D-14): it starts at or after `now`, so the slot
 * in progress is skipped, and it ends within `now + 48 h`.
 */
export function isInWindowHorizon(slot: GenerationSlot, now: Date): boolean {
  const earliest = now.getTime();
  return (
    slot.from.getTime() >= earliest &&
    slot.to.getTime() <= earliest + WINDOW_HORIZON_HOURS * HOUR_MS
  );
}

export interface BestWindow {
  start: Date;
  end: Date;
  hours: number;
  /** Average clean share over the window's slots, in percent. */
  cleanShare: number;
}

/**
 * Finds the charging window with the highest average clean share (D-14, D-15).
 *
 * Candidates are slots with `from >= now` and `to <= now + 48 h`, so a window never starts in the
 * past (the slot in progress is skipped) and never leaves the horizon. A window is `2 × hours`
 * contiguous slots (`previous.to === next.from`); it never spans a gap in the data, but it may cross
 * midnight. Clean shares are compared as whole tenths of a percent so that float noise cannot decide
 * a tie; on a tie the earliest window wins.
 *
 * With `busy` ranges (a charger's reservations, D-182) a window that overlaps any of them is
 * skipped; ranges are half-open (D-20), so a window may end exactly when a reservation starts.
 *
 * @param slots slots after `normalizeSlots` (sorted, no duplicates).
 * @param hours window length in whole hours, already validated to 1–6 at the edge.
 * @param busy time the window must not overlap, in any order.
 * @returns the best window, or `null` when no window of that length fits the data.
 */
export function bestWindow(
  slots: readonly GenerationSlot[],
  hours: number,
  now: Date,
  busy: readonly TimeRange[] = [],
): BestWindow | null {
  const size = hours * SLOTS_PER_HOUR;

  let best: { start: Date; end: Date; tenths: number } | null = null;
  // The last `size` slots of the current contiguous run and the sum of their clean tenths.
  const current: { slot: GenerationSlot; tenths: number }[] = [];
  let sum = 0;

  for (const slot of slots) {
    if (!isInWindowHorizon(slot, now)) {
      continue;
    }

    const previous = current.at(-1);
    if (previous && previous.slot.to.getTime() !== slot.from.getTime()) {
      current.length = 0;
      sum = 0;
    }

    const tenths = cleanTenths(slot);
    current.push({ slot, tenths });
    sum += tenths;
    if (current.length > size) {
      const dropped = current.shift();
      if (dropped) sum -= dropped.tenths;
    }

    const first = current[0];
    // Strictly greater, so the earliest window wins a tie.
    if (
      first &&
      current.length === size &&
      (best === null || sum > best.tenths) &&
      !overlapsAny(first.slot.from, slot.to, busy)
    ) {
      best = { start: first.slot.from, end: slot.to, tenths: sum };
    }
  }

  if (best === null) {
    return null;
  }
  return { start: best.start, end: best.end, hours, cleanShare: best.tenths / size / 10 };
}

/** Whether `[start, end)` overlaps any of the half-open `ranges` (D-20). */
function overlapsAny(start: Date, end: Date, ranges: readonly TimeRange[]): boolean {
  return ranges.some(
    (range) => range.start.getTime() < end.getTime() && range.end.getTime() > start.getTime(),
  );
}

/** Clean share of one slot in whole tenths of a percent (D-15). */
function cleanTenths(slot: GenerationSlot): number {
  return CLEAN_FUELS.reduce((sum, fuel) => sum + Math.round(slot.fuels[fuel] * 10), 0);
}
