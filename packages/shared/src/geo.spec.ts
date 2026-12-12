import { describe, expect, it } from 'vitest';

import { distanceKm } from './geo';

const LONDON = { lat: 51.5074, lng: -0.1278 };
const MANCHESTER = { lat: 53.4808, lng: -2.2426 };
const EDINBURGH = { lat: 55.9533, lng: -3.1883 };
const CARDIFF = { lat: 51.4816, lng: -3.1791 };
const PARIS = { lat: 48.8566, lng: 2.3522 };

describe('distanceKm', () => {
  // Published great-circle distances between the city centres, ±1 km.
  it.each([
    ['London', 'Manchester', LONDON, MANCHESTER, 262],
    ['London', 'Edinburgh', LONDON, EDINBURGH, 534],
    ['London', 'Cardiff', LONDON, CARDIFF, 211],
    ['London', 'Paris', LONDON, PARIS, 344],
  ])('measures %s – %s as about %s km', (_from, _to, a, b, km) => {
    expect(Math.abs(distanceKm(a, b) - km)).toBeLessThanOrEqual(1);
  });

  it('is the same both ways and zero for one point', () => {
    expect(distanceKm(MANCHESTER, LONDON)).toBeCloseTo(distanceKm(LONDON, MANCHESTER), 9);
    expect(distanceKm(LONDON, LONDON)).toBe(0);
  });

  it('measures half of the Earth for opposite points', () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })).toBeCloseTo(Math.PI * 6371.0088);
  });
});
