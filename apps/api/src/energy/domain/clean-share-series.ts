import { isInWindowHorizon } from './best-window';
import { type GenerationSlot, slotCleanShare } from './generation-slot';

export interface CleanShareSlot {
  from: Date;
  to: Date;
  cleanShare: number;
}

export function cleanShareSeries(slots: readonly GenerationSlot[], now: Date): CleanShareSlot[] {
  return slots
    .filter((slot) => isInWindowHorizon(slot, now))
    .map((slot) => ({
      from: slot.from,
      to: slot.to,
      cleanShare: slotCleanShare(slot),
    }));
}
