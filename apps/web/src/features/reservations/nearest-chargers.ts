import { type Charger, distanceKm, type LatLng } from '@ev/shared';

/** A box around Great Britain and Northern Ireland, as in the design: enough to tell „in the UK”. */
const UK_BOUNDS = { south: 49.8, north: 60.9, west: -8.7, east: 1.8 };

/** Whether a point lies in the UK's box; outside it the visitor is planning a trip (D-188). */
export function isInUk(point: LatLng): boolean {
  return (
    point.lat > UK_BOUNDS.south &&
    point.lat < UK_BOUNDS.north &&
    point.lng > UK_BOUNDS.west &&
    point.lng < UK_BOUNDS.east
  );
}

export interface NearestChargers {
  /** The chargers from the nearest; equally far ones keep their order. */
  chargers: Charger[];
  /** Distance of each charger in kilometres, by id. */
  km: ReadonlyMap<string, number>;
  /** The nearest charger, if there is any. */
  nearestId: string | undefined;
}

/**
 * The chargers sorted by distance from `point`, measured in the browser with the same formula as
 * the API (D-186), so the visitor's location never leaves the device (D-188).
 */
export function nearestChargers(chargers: readonly Charger[], point: LatLng): NearestChargers {
  const km = new Map(chargers.map((charger) => [charger.id, distanceKm(point, charger)]));
  const sorted = [...chargers].sort(
    (a, b) => (km.get(a.id) ?? Infinity) - (km.get(b.id) ?? Infinity),
  );
  return { chargers: sorted, km, nearestId: sorted[0]?.id };
}
