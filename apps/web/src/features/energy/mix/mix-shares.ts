import type { DayMix, Fuel } from '@ev/shared';

import { FUEL_COLORS } from '@/shared/ui/fuel-colors';

/** Clean fuels in the design's order: the biggest sources of the UK grid first. */
export const CLEAN_FUEL_ORDER = [
  'wind',
  'nuclear',
  'biomass',
  'hydro',
  'solar',
] as const satisfies readonly Fuel[];

/** The other fuels, in the design's order too. */
export const OTHER_FUEL_ORDER = [
  'gas',
  'imports',
  'other',
  'coal',
] as const satisfies readonly Fuel[];

/** Every fuel as charts of the mix show it: clean ones first, then the rest. */
export const MIX_FUEL_ORDER: readonly Fuel[] = [...CLEAN_FUEL_ORDER, ...OTHER_FUEL_ORDER];

export interface FuelShare {
  fuel: Fuel;
  /** Average share of the day, 0–100. */
  share: number;
}

/** A day's shares of the given fuels, in that order; a fuel the API left out counts as 0. */
export function fuelShares(fuels: DayMix['fuels'], order: readonly Fuel[]): FuelShare[] {
  return order.map((fuel) => ({ fuel, share: fuels[fuel] ?? 0 }));
}

export function sumShares(shares: readonly FuelShare[]): number {
  return shares.reduce((sum, { share }) => sum + share, 0);
}

/**
 * The day's fuels as parts of a whole, clean ones first, for a ring or a stacked bar. Each part is
 * the fuel's share of all fuels together, so the parts add up to 100 even when the averages from
 * the API do not. Fuels at 0 are left out; a day without data has no parts.
 */
export function mixSegments(fuels: DayMix['fuels']): FuelShare[] {
  const shares = fuelShares(fuels, MIX_FUEL_ORDER).filter(({ share }) => share > 0);
  const total = sumShares(shares);
  return shares.map(({ fuel, share }) => ({ fuel, share: (share / total) * 100 }));
}

/** The day's donut as a CSS conic gradient of its `mixSegments`; `null` for a day without data. */
export function donutGradient(fuels: DayMix['fuels']): string | null {
  const segments = mixSegments(fuels);
  if (segments.length === 0) {
    return null;
  }

  let from = 0;
  const stops = segments.map(({ fuel, share }) => {
    const to = from + share;
    const stop = `${FUEL_COLORS[fuel]} ${percent(from)} ${percent(to)}`;
    from = to;
    return stop;
  });
  return `conic-gradient(${stops.join(', ')})`;
}

function percent(value: number): string {
  return `${Number(value.toFixed(2))}%`;
}

/**
 * Seconds per turn of the donut's turbine: the more wind in the mix, the faster it turns, as in the
 * design. Below 5% wind it keeps the slowest speed instead of nearly stopping.
 */
export function turbineSeconds(windShare: number): number {
  return 120 / Math.max(windShare, 5);
}
