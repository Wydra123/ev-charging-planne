import { type Charger, type ChargerNear, distanceKm, type LatLng } from '@ev/shared';

/**
 * Chargers from the nearest to the farthest from `point` (D-187), each with its distance rounded
 * to 0.1 km. Sorted by the exact distance; chargers equally far keep the order of their codes.
 */
export function byDistance(chargers: readonly Charger[], point: LatLng): ChargerNear[] {
  return chargers
    .map((charger) => ({ charger, exact: distanceKm(point, charger) }))
    .sort((a, b) => a.exact - b.exact || a.charger.code.localeCompare(b.charger.code))
    .map(({ charger, exact }) => ({ ...charger, distanceKm: Math.round(exact * 10) / 10 }));
}
