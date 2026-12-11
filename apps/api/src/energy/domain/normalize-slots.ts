import type { GenerationSlot } from './generation-slot';

/** Half-open interval of instants, `[start, end)`. */
export interface TimeRange {
  start: Date;
  end: Date;
}

/**
 * Cleans the slots returned by the Carbon Intensity API (D-11):
 * keeps slots whose `from` lies in `[range.start, range.end)` (the API adds a slot ending at the
 * requested start), removes duplicates by `from` keeping the first occurrence, and sorts by `from`.
 *
 * Does not fill gaps: missing slots stay missing, and later steps account for them.
 *
 * @returns a new array; the input is not modified.
 */
export function normalizeSlots(
  slots: readonly GenerationSlot[],
  range: TimeRange,
): GenerationSlot[] {
  const start = range.start.getTime();
  const end = range.end.getTime();
  const byStart = new Map<number, GenerationSlot>();

  for (const slot of slots) {
    const from = slot.from.getTime();
    if (from >= start && from < end && !byStart.has(from)) {
      byStart.set(from, slot);
    }
  }

  return [...byStart.entries()].sort(([a], [b]) => a - b).map(([, slot]) => slot);
}
