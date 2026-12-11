import { describe, expect, it } from 'vitest';

import { loadGenerationFixture } from '../../../test/fixtures/generation-fixture';
import { cleanShareSeries } from './clean-share-series';
import { normalizeSlots } from './normalize-slots';

describe('cleanShareSeries', () => {
  const slots = normalizeSlots(loadGenerationFixture(), {
    start: new Date('2026-12-09T00:00:00Z'),
    end: new Date('2026-12-12T00:00:00Z'),
  });

  it('covers the charging window horizon: from the next full slot to now + 48 h', () => {
    const series = cleanShareSeries(slots, new Date('2026-12-09T13:40:00Z'));

    expect(series).toHaveLength(95);
    expect(series[0]?.from.toISOString()).toBe('2026-12-09T14:00:00.000Z');
    expect(series.at(-1)?.to.toISOString()).toBe('2026-12-11T13:30:00.000Z');
  });

  it('sums only biomass, nuclear, hydro, wind and solar', () => {
    const slot = {
      from: new Date('2026-12-09T14:00:00Z'),
      to: new Date('2026-12-09T14:30:00Z'),
      fuels: {
        biomass: 5,
        coal: 4,
        imports: 5,
        gas: 40,
        nuclear: 10,
        other: 1,
        hydro: 2,
        solar: 3,
        wind: 30,
      },
    };

    expect(cleanShareSeries([slot], new Date('2026-12-09T14:00:00Z'))).toEqual([
      { from: slot.from, to: slot.to, cleanShare: 50 },
    ]);
  });

  it('agrees with the best 1-hour window (80.7 % from 04:00)', () => {
    const series = cleanShareSeries(slots, new Date('2026-12-09T13:40:00Z'));
    const start = series.findIndex((s) => s.from.toISOString() === '2026-12-10T04:00:00.000Z');
    const pair = series.slice(start, start + 2);

    expect(pair.reduce((sum, s) => sum + s.cleanShare, 0) / 2).toBeCloseTo(80.7, 1);
  });

  it('returns nothing when there is no data in the horizon', () => {
    expect(cleanShareSeries(slots, new Date('2026-12-12T00:00:00Z'))).toEqual([]);
  });
});
