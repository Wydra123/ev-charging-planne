import type { Fuel } from '@ev/shared';

/** One half-hour interval of the generation mix, `[from, to)` in UTC. */
export interface GenerationSlot {
  from: Date;
  to: Date;
  /** Percentage share of each fuel in this interval. */
  fuels: Record<Fuel, number>;
}
