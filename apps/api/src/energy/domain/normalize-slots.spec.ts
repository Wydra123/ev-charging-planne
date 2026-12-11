import type { Fuel } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { loadGenerationFixture } from '../../../test/fixtures/generation-fixture';
import type { GenerationSlot } from './generation-slot';
import { normalizeSlots } from './normalize-slots';

const HALF_HOUR_MS = 30 * 60 * 1000;

/** Half-hour slot starting at `from`; `wind` tells otherwise identical slots apart. */
function slot(from: string, wind = 50): GenerationSlot {
  const start = new Date(from);
  const fuels: Record<Fuel, number> = {
    biomass: 5,
    coal: 0,
    imports: 5,
    gas: 30,
    nuclear: 10,
    other: 0,
    hydro: 0,
    solar: 0,
    wind,
  };
  return { from: start, to: new Date(start.getTime() + HALF_HOUR_MS), fuels };
}

const iso = (slots: GenerationSlot[]) => slots.map((s) => s.from.toISOString());

const range = {
  start: new Date('2026-12-09T00:00:00Z'),
  end: new Date('2026-12-12T00:00:00Z'),
};

describe('normalizeSlots', () => {
  describe('with the 2026-12-09 fixture', () => {
    const fixture = loadGenerationFixture();
    const slots = normalizeSlots(fixture, range);

    it('drops the slot ending at the range start (127 → 126)', () => {
      expect(fixture).toHaveLength(127);
      expect(slots).toHaveLength(126);
    });

    it('starts at the range start and ends at the last forecast slot', () => {
      expect(slots[0]?.from.toISOString()).toBe('2026-12-09T00:00:00.000Z');
      expect(slots.at(-1)?.to.toISOString()).toBe('2026-12-11T15:00:00.000Z');
    });

    it('returns contiguous slots without gaps', () => {
      const gaps = slots.slice(1).filter((s, i) => s.from.getTime() !== slots[i]?.to.getTime());

      expect(gaps).toEqual([]);
    });
  });

  it('keeps a slot starting at the range start and drops one ending there', () => {
    const slots = normalizeSlots(
      [slot('2026-12-08T23:30:00Z'), slot('2026-12-09T00:00:00Z')],
      range,
    );

    expect(iso(slots)).toEqual(['2026-12-09T00:00:00.000Z']);
  });

  it('drops a slot starting at the range end', () => {
    const slots = normalizeSlots(
      [slot('2026-12-11T23:30:00Z'), slot('2026-12-12T00:00:00Z')],
      range,
    );

    expect(iso(slots)).toEqual(['2026-12-11T23:30:00.000Z']);
  });

  it('removes duplicates by start, keeping the first occurrence', () => {
    const slots = normalizeSlots(
      [slot('2026-12-09T00:00:00Z', 40), slot('2026-12-09T00:00:00Z', 60)],
      range,
    );

    expect(slots).toHaveLength(1);
    expect(slots[0]?.fuels.wind).toBe(40);
  });

  it('sorts slots given in the wrong order', () => {
    const slots = normalizeSlots(
      [slot('2026-12-09T01:00:00Z'), slot('2026-12-09T00:00:00Z'), slot('2026-12-09T00:30:00Z')],
      range,
    );

    expect(iso(slots)).toEqual([
      '2026-12-09T00:00:00.000Z',
      '2026-12-09T00:30:00.000Z',
      '2026-12-09T01:00:00.000Z',
    ]);
  });

  it('keeps gaps instead of filling them', () => {
    const slots = normalizeSlots(
      [slot('2026-12-09T00:00:00Z'), slot('2026-12-09T02:00:00Z')],
      range,
    );

    expect(iso(slots)).toEqual(['2026-12-09T00:00:00.000Z', '2026-12-09T02:00:00.000Z']);
  });

  it('does not modify the input', () => {
    const input = [slot('2026-12-09T01:00:00Z'), slot('2026-12-08T23:30:00Z')];
    const before = iso(input);

    normalizeSlots(input, range);

    expect(iso(input)).toEqual(before);
  });

  it('returns an empty list for no slots', () => {
    expect(normalizeSlots([], range)).toEqual([]);
  });
});
