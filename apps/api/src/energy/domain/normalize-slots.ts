import type { GenerationSlot } from './generation-slot';

export interface TimeRange {
  start: Date;
  end: Date;
}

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
