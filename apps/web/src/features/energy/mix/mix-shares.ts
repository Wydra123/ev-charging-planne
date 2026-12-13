import type { DayMix, Fuel } from '@ev/shared';

import { FUEL_COLORS } from '@/shared/ui/fuel-colors';

export const CLEAN_FUEL_ORDER = [
  'wind',
  'nuclear',
  'biomass',
  'hydro',
  'solar',
] as const satisfies readonly Fuel[];

export const OTHER_FUEL_ORDER = [
  'gas',
  'imports',
  'other',
  'coal',
] as const satisfies readonly Fuel[];

export const MIX_FUEL_ORDER: readonly Fuel[] = [...CLEAN_FUEL_ORDER, ...OTHER_FUEL_ORDER];

export interface FuelShare {
  fuel: Fuel;
  share: number;
}

export function fuelShares(fuels: DayMix['fuels'], order: readonly Fuel[]): FuelShare[] {
  return order.map((fuel) => ({ fuel, share: fuels[fuel] ?? 0 }));
}

export function sumShares(shares: readonly FuelShare[]): number {
  return shares.reduce((sum, { share }) => sum + share, 0);
}

export function mixSegments(fuels: DayMix['fuels']): FuelShare[] {
  const shares = fuelShares(fuels, MIX_FUEL_ORDER).filter(({ share }) => share > 0);
  const total = sumShares(shares);
  return shares.map(({ fuel, share }) => ({ fuel, share: (share / total) * 100 }));
}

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

export function turbineSeconds(windShare: number): number {
  return 120 / Math.max(windShare, 5);
}
