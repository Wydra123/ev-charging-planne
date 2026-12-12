import type { Charger } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { byDistance } from './by-distance';

function charger(code: string, lat: number, lng: number): Charger {
  return {
    id: `00000000-0000-4000-8000-00000000000${code.length}`,
    code,
    name: code,
    city: code,
    address: code,
    lat,
    lng,
    powerKw: 22,
  };
}

const LONDON = charger('LDN-01', 51.5347, -0.1246);
const MANCHESTER = charger('MAN-01', 53.4774, -2.2309);
const EDINBURGH = charger('EDI-01', 55.9521, -3.1895);

describe('byDistance', () => {
  it('orders the chargers from the nearest, with distances rounded to 0.1 km', () => {
    // Birmingham: Manchester ~114 km, London ~163 km, Edinburgh ~401 km.
    const sorted = byDistance([EDINBURGH, LONDON, MANCHESTER], { lat: 52.4862, lng: -1.8904 });

    expect(sorted.map((item) => item.code)).toEqual(['MAN-01', 'LDN-01', 'EDI-01']);
    for (const item of sorted) {
      expect(item.distanceKm * 10).toBe(Math.round(item.distanceKm * 10));
    }
    expect(sorted[0]?.distanceKm).toBeGreaterThan(110);
    expect(sorted[0]?.distanceKm).toBeLessThan(118);
  });

  it('keeps the charger itself at 0 km', () => {
    expect(byDistance([LONDON], { lat: LONDON.lat, lng: LONDON.lng })[0]?.distanceKm).toBe(0);
  });

  it('orders chargers equally far by code', () => {
    const twinB = charger('B-02', 51, 0);
    const twinA = charger('A-01', 51, 0);

    expect(byDistance([twinB, twinA], { lat: 50, lng: 0 }).map((item) => item.code)).toEqual([
      'A-01',
      'B-02',
    ]);
  });

  it('returns no chargers for none', () => {
    expect(byDistance([], { lat: 0, lng: 0 })).toEqual([]);
  });
});
