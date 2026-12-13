import { type Charger, type ChargerNear, distanceKm, type LatLng } from '@ev/shared';

export function byDistance(chargers: readonly Charger[], point: LatLng): ChargerNear[] {
  return chargers
    .map((charger) => ({ charger, exact: distanceKm(point, charger) }))
    .sort((a, b) => a.exact - b.exact || a.charger.code.localeCompare(b.charger.code))
    .map(({ charger, exact }) => ({ ...charger, distanceKm: Math.round(exact * 10) / 10 }));
}
