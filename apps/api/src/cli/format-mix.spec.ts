import type { DayMix, EnergyMixResponse } from '@ev/shared';
import pc from 'picocolors';
import { describe, expect, it } from 'vitest';

import { formatMix } from './format-mix';

const plain = pc.createColors(false);

const day = (date: string, wind: number, slotsAvailable = 48): DayMix => ({
  date,
  fuels: {
    biomass: 5,
    coal: 0,
    imports: 5,
    gas: 80 - wind,
    nuclear: 10,
    other: 0,
    hydro: 0,
    solar: 0,
    wind,
  },
  cleanShare: 15 + wind,
  slotsAvailable,
  slotsExpected: 48,
  isComplete: slotsAvailable === 48,
  // The table shows no single half-hours.
  slots: [],
});

const mix: EnergyMixResponse = {
  generatedAt: '2026-12-09T13:40:00.000Z',
  stale: false,
  cleanestDate: '2026-12-10',
  days: [day('2026-12-09', 40.35), day('2026-12-10', 50.71), day('2026-12-11', 36.16, 30)],
};

/** Table rows without borders, e.g. `['Wind', '40.4 %', '50.7 %', '36.2 %']`. */
function rows(text: string): string[][] {
  return text
    .split('\n')
    .filter((line) => line.startsWith('│'))
    .map((line) =>
      line
        .split('│')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
}

describe('formatMix', () => {
  it('shows one column per day and marks the cleanest one', () => {
    expect(rows(formatMix(mix, plain))[0]).toEqual([
      '',
      '2026-12-09',
      '2026-12-10 ★',
      '2026-12-11',
    ]);
  });

  it('shows the clean share first, then every fuel, rounded to 1 decimal', () => {
    const table = rows(formatMix(mix, plain));

    expect(table[1]).toEqual(['Clean energy', '55.4 %', '65.7 %', '51.2 %']);
    expect(table.slice(2, 11).map(([fuel]) => fuel)).toEqual([
      'Biomass',
      'Coal',
      'Imports',
      'Gas',
      'Nuclear',
      'Other',
      'Hydro',
      'Solar',
      'Wind',
    ]);
    expect(table[10]).toEqual(['Wind', '40.4 %', '50.7 %', '36.2 %']);
  });

  it('marks a day with incomplete data', () => {
    const text = formatMix(mix, plain);

    expect(rows(text)[11]).toEqual(['Half-hours', '48/48', '48/48', '30/48 ⚠']);
    expect(text).toContain('⚠ incomplete data');
  });

  it('shows a dash for a day without data', () => {
    const empty: DayMix = {
      date: '2026-12-11',
      fuels: {},
      cleanShare: null,
      slotsAvailable: 0,
      slotsExpected: 48,
      isComplete: false,
      slots: [],
    };
    const table = rows(
      formatMix({ ...mix, days: [day('2026-12-09', 40), day('2026-12-10', 50), empty] }, plain),
    );

    expect(table[1]?.[3]).toBe('—');
    expect(table[10]?.[3]).toBe('—');
    expect(table[11]?.[3]).toBe('0/48 ⚠');
  });

  it('says when the data was fetched and which fuels count as clean', () => {
    expect(formatMix(mix, plain)).toContain(
      'Data from 2026-12-09 13:40 UTC · clean = biomass, nuclear, hydro, wind, solar',
    );
  });

  it('warns about stale data and only then', () => {
    expect(formatMix({ ...mix, stale: true }, plain)).toContain('showing cached data');
    expect(formatMix(mix, plain)).not.toContain('cached');
  });

  it('omits the cleanest day when there is none', () => {
    const text = formatMix({ ...mix, cleanestDate: null }, plain);

    expect(text).not.toContain('★');
  });
});
