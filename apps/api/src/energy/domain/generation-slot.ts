import { CLEAN_FUELS, type Fuel } from '@ev/shared';

export interface GenerationSlot {
  from: Date;
  to: Date;
  fuels: Record<Fuel, number>;
}

export function slotCleanShare(slot: GenerationSlot): number {
  return CLEAN_FUELS.reduce((sum, fuel) => sum + slot.fuels[fuel], 0);
}
