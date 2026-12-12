import { describe, expect, it } from 'vitest';

import { CHARGERS } from '@/test/chargers';

import { isInUk, nearestChargers } from './nearest-chargers';

const BIRMINGHAM = { lat: 52.4862, lng: -1.8904 };
const KRAKOW = { lat: 50.0647, lng: 19.945 };

describe('isInUk', () => {
  it.each([
    ['Birmingham', BIRMINGHAM, true],
    ['Belfast', { lat: 54.5973, lng: -5.9301 }, true],
    ['Lerwick', { lat: 60.155, lng: -1.145 }, true],
    ['Kraków', KRAKOW, false],
    ['Paris', { lat: 48.8566, lng: 2.3522 }, false],
    ['Dublin', { lat: 53.3498, lng: -6.2603 }, true],
  ])('says whether %s is in the UK box', (_place, point, inUk) => {
    expect(isInUk(point)).toBe(inUk);
  });
});

describe('nearestChargers', () => {
  it('sorts the chargers from the nearest, with their distances', () => {
    const nearest = nearestChargers(CHARGERS, BIRMINGHAM);

    expect(nearest.chargers.map((charger) => charger.code)).toEqual([
      'MAN-01',
      'BRS-01',
      'CDF-01',
      'LDN-01',
      'EDI-01',
    ]);
    expect(nearest.nearestId).toBe(nearest.chargers[0]?.id);
    const manchester = nearest.chargers[0];
    expect(manchester && Math.round(nearest.km.get(manchester.id) ?? 0)).toBe(113);
  });

  it('sorts from far away too: the visitor may be planning a trip', () => {
    const nearest = nearestChargers(CHARGERS, KRAKOW);

    expect(nearest.chargers.at(0)?.code).toBe('LDN-01');
    expect(nearest.chargers.at(-1)?.code).toBe('EDI-01');
  });

  it('has no nearest charger without chargers', () => {
    expect(nearestChargers([], BIRMINGHAM)).toEqual({
      chargers: [],
      km: new Map(),
      nearestId: undefined,
    });
  });
});
