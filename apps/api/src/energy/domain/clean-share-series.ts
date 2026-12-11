import { CLEAN_FUELS } from '@ev/shared';

import { isInWindowHorizon } from './best-window';
import type { GenerationSlot } from './generation-slot';

export interface CleanShareSlot {
  from: Date;
  to: Date;
  /** Sum of the clean fuels' shares in this half-hour, in percent. */
  cleanShare: number;
}

/**
 * Clean share of every half-hour a charging window could use (the same horizon as `bestWindow`,
 * D-14), to show how clean energy changes over the forecast. Gaps in the data stay gaps.
 *
 * @param slots slots after `normalizeSlots` (sorted, no duplicates).
 */
export function cleanShareSeries(slots: readonly GenerationSlot[], now: Date): CleanShareSlot[] {
  return slots
    .filter((slot) => isInWindowHorizon(slot, now))
    .map((slot) => ({
      from: slot.from,
      to: slot.to,
      cleanShare: CLEAN_FUELS.reduce((sum, fuel) => sum + slot.fuels[fuel], 0),
    }));
}
