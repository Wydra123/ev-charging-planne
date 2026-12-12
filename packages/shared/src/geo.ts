/** A point on Earth in degrees, as chargers store it. */
export interface LatLng {
  lat: number;
  lng: number;
}

/** Mean radius of the Earth (IUGG), the usual choice for distances on a sphere. */
const EARTH_RADIUS_KM = 6371.0088;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * Great-circle distance between two points in kilometres (haversine formula). Treating the Earth as
 * a sphere is off by up to about 0.5 %, which is fine for sorting chargers by distance (D-186).
 */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  // `min` keeps rounding from pushing the root above 1 for points on opposite sides of the Earth.
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
