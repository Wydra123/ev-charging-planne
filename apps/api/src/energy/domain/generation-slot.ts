import { CLEAN_FUELS, type Fuel } from '@ev/shared';

/** One half-hour interval of the generation mix, `[from, to)` in UTC. */
export interface GenerationSlot {
  from: Date;
  to: Date;
  /** Percentage share of each fuel in this interval. */
  fuels: Record<Fuel, number>;
}

/** Sum of the clean fuels' shares in one slot, in percent (R-DATA-3). */
export function slotCleanShare(slot: GenerationSlot): number {
  return CLEAN_FUELS.reduce((sum, fuel) => sum + slot.fuels[fuel], 0);
}
