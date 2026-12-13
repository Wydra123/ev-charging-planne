import { CLEAN_FUELS } from '@ev/shared';

import type { GenerationSlot } from './generation-slot';
import type { TimeRange } from './normalize-slots';

export const WINDOW_HORIZON_HOURS = 48;

const SLOTS_PER_HOUR = 2;
const HOUR_MS = 60 * 60 * 1000;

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
  cleanShare: number;
}

export function bestWindow(
  slots: readonly GenerationSlot[],
  hours: number,
  now: Date,
  busy: readonly TimeRange[] = [],
): BestWindow | null {
  const size = hours * SLOTS_PER_HOUR;

  let best: { start: Date; end: Date; tenths: number } | null = null;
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

function overlapsAny(start: Date, end: Date, ranges: readonly TimeRange[]): boolean {
  return ranges.some(
    (range) => range.start.getTime() < end.getTime() && range.end.getTime() > start.getTime(),
  );
}

function cleanTenths(slot: GenerationSlot): number {
  return CLEAN_FUELS.reduce((sum, fuel) => sum + Math.round(slot.fuels[fuel] * 10), 0);
}
