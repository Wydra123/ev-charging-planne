import { CLEAN_FUELS, FUELS } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { MIX } from '@/test/energy-mix';

import {
  CLEAN_FUEL_ORDER,
  donutGradient,
  fuelShares,
  MIX_FUEL_ORDER,
  mixSegments,
  OTHER_FUEL_ORDER,
  sumShares,
  turbineSeconds,
} from './mix-shares';

const [today] = MIX.days;

describe('fuel order', () => {
  it('lists every fuel once', () => {
    expect([...MIX_FUEL_ORDER].sort()).toEqual([...FUELS].sort());
  });

  it('puts exactly the clean fuels on the clean side', () => {
    expect([...CLEAN_FUEL_ORDER].sort()).toEqual([...CLEAN_FUELS].sort());
    expect(OTHER_FUEL_ORDER.some((fuel) => (CLEAN_FUELS as readonly string[]).includes(fuel))).toBe(
      false,
    );
  });
});

describe('fuelShares', () => {
  it('takes the shares in the order asked for and counts a missing fuel as 0', () => {
    expect(fuelShares({ wind: 40.35, gas: 38.18 }, ['gas', 'coal', 'wind'])).toEqual([
      { fuel: 'gas', share: 38.18 },
      { fuel: 'coal', share: 0 },
      { fuel: 'wind', share: 40.35 },
    ]);
  });

  it('adds the shares up', () => {
    expect(sumShares(fuelShares(today?.fuels ?? {}, OTHER_FUEL_ORDER))).toBeCloseTo(40.58);
  });
});

describe('mixSegments', () => {
  it('lists the fuels clean ones first, without those at 0', () => {
    expect(mixSegments({ gas: 30, coal: 0, wind: 50, nuclear: 20 })).toEqual([
      { fuel: 'wind', share: 50 },
      { fuel: 'nuclear', share: 20 },
      { fuel: 'gas', share: 30 },
    ]);
  });

  it('makes the parts add up to 100 when the averages from the API do not', () => {
    // 99.96 in all on 9 December.
    expect(sumShares(mixSegments(today?.fuels ?? {}))).toBeCloseTo(100, 10);
  });

  it('has no parts for a day without data', () => {
    expect(mixSegments({})).toEqual([]);
  });
});

describe('donutGradient', () => {
  it('draws the slices clean fuels first, each as wide as its share', () => {
    const fuels = { wind: 50, gas: 30, nuclear: 20 };

    expect(donutGradient(fuels)).toBe(
      'conic-gradient(#2456E6 0% 50%, #7A5AF0 50% 70%, #E0702F 70% 100%)',
    );
  });

  it('closes the ring when the shares do not add up to 100', () => {
    // 99.96 in all, as on 9 December: the last slice still ends at 100%.
    expect(donutGradient(today?.fuels ?? {})).toMatch(/ 100%\)$/);
  });

  it('leaves out fuels without a share', () => {
    expect(donutGradient({ wind: 60, coal: 0, gas: 40 })).toBe(
      'conic-gradient(#2456E6 0% 60%, #E0702F 60% 100%)',
    );
  });

  it('has nothing to draw for a day without data', () => {
    expect(donutGradient({})).toBeNull();
  });
});

describe('turbineSeconds', () => {
  it('turns faster the more wind there is', () => {
    expect(turbineSeconds(40)).toBe(3);
    expect(turbineSeconds(60)).toBe(2);
  });

  it('keeps turning slowly on a calm day', () => {
    expect(turbineSeconds(0)).toBe(24);
    expect(turbineSeconds(2)).toBe(24);
  });
});
