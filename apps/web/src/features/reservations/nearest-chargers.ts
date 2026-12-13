import { type Charger, distanceKm, type LatLng } from '@ev/shared';

const UK_BOUNDS = { south: 49.8, north: 60.9, west: -8.7, east: 1.8 };

export function isInUk(point: LatLng): boolean {
  return (
    point.lat > UK_BOUNDS.south &&
    point.lat < UK_BOUNDS.north &&
    point.lng > UK_BOUNDS.west &&
    point.lng < UK_BOUNDS.east
  );
}

export interface NearestChargers {
  chargers: Charger[];
  km: ReadonlyMap<string, number>;
  nearestId: string | undefined;
}

export function nearestChargers(chargers: readonly Charger[], point: LatLng): NearestChargers {
  const km = new Map(chargers.map((charger) => [charger.id, distanceKm(point, charger)]));
  const sorted = [...chargers].sort(
    (a, b) => (km.get(a.id) ?? Infinity) - (km.get(b.id) ?? Infinity),
  );
  return { chargers: sorted, km, nearestId: sorted[0]?.id };
}
