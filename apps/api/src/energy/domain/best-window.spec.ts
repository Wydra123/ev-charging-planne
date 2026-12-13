import type { Fuel } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { loadGenerationFixture } from '../../../test/fixtures/generation-fixture';
import { bestWindow, type BestWindow } from './best-window';
import type { GenerationSlot } from './generation-slot';
import { normalizeSlots } from './normalize-slots';

const HALF_HOUR_MS = 30 * 60 * 1000;

const NO_FUELS: Record<Fuel, number> = {
  biomass: 0,
  coal: 0,
  imports: 0,
  gas: 0,
  nuclear: 0,
  other: 0,
  hydro: 0,
  solar: 0,
  wind: 0,
};

/** Contiguous half-hour slots from `from`, one per entry; a number is the wind share. */
function slots(from: string, shares: (number | Partial<Record<Fuel, number>>)[]): GenerationSlot[] {
  const start = new Date(from).getTime();
  return shares.map((share, i) => ({
    from: new Date(start + i * HALF_HOUR_MS),
    to: new Date(start + (i + 1) * HALF_HOUR_MS),
    fuels: { ...NO_FUELS, ...(typeof share === 'number' ? { wind: share } : share) },
  }));
}

/** Window in a compact, comparable form. */
const describeWindow = (window: BestWindow | null) =>
  window && { start: window.start.toISOString(), end: window.end.toISOString() };

describe('bestWindow', () => {
  describe('with the 2026-12-09 fixture (oracle in README.md, section Testy)', () => {
    const now = new Date('2026-12-09T13:40:00Z');
    const normalized = normalizeSlots(loadGenerationFixture(), {
      start: new Date('2026-12-09T00:00:00Z'),
      end: new Date('2026-12-12T00:00:00Z'),
    });

    it.each([
      { hours: 1, start: '2026-12-10T04:00:00.000Z', end: '2026-12-10T05:00:00.000Z', clean: 80.7 },
      {
        hours: 2,
        start: '2026-12-10T03:30:00.000Z',
        end: '2026-12-10T05:30:00.000Z',
        clean: 79.78,
      },
      {
        hours: 3,
        start: '2026-12-10T03:00:00.000Z',
        end: '2026-12-10T06:00:00.000Z',
        clean: 79.17,
      },
      {
        hours: 4,
        start: '2026-12-10T02:30:00.000Z',
        end: '2026-12-10T06:30:00.000Z',
        clean: 77.93,
      },
      {
        hours: 5,
        start: '2026-12-10T02:00:00.000Z',
        end: '2026-12-10T07:00:00.000Z',
        clean: 76.82,
      },
      {
        hours: 6,
        start: '2026-12-10T01:30:00.000Z',
        end: '2026-12-10T07:30:00.000Z',
        clean: 75.86,
      },
    ])('finds $start – $end for $hours h ($clean%)', ({ hours, start, end, clean }) => {
      const window = bestWindow(normalized, hours, now);

      expect(describeWindow(window)).toEqual({ start, end });
      expect(window?.hours).toBe(hours);
      expect(window?.cleanShare).toBeCloseTo(clean, 1);
    });
  });

  it('allows a window that starts exactly at now', () => {
    const data = slots('2026-12-09T12:00:00Z', [90, 90, 10, 10]);

    expect(describeWindow(bestWindow(data, 1, new Date('2026-12-09T12:00:00Z')))).toEqual({
      start: '2026-12-09T12:00:00.000Z',
      end: '2026-12-09T13:00:00.000Z',
    });
  });

  it('skips the slot in progress at now', () => {
    const data = slots('2026-12-09T12:00:00Z', [90, 90, 10, 10]);

    expect(describeWindow(bestWindow(data, 1, new Date('2026-12-09T12:10:00Z')))).toEqual({
      start: '2026-12-09T12:30:00.000Z',
      end: '2026-12-09T13:30:00.000Z',
    });
  });

  it('crosses midnight', () => {
    const data = slots('2026-12-09T22:30:00Z', [10, 10, 90, 90, 10, 10]);

    expect(describeWindow(bestWindow(data, 1, new Date('2026-12-09T20:00:00Z')))).toEqual({
      start: '2026-12-09T23:30:00.000Z',
      end: '2026-12-10T00:30:00.000Z',
    });
  });

  it('does not span a gap in the data', () => {
    const data = [
      ...slots('2026-12-09T10:00:00Z', [90, 90]),
      // 11:00–11:30 is missing.
      ...slots('2026-12-09T11:30:00Z', [90, 90]),
      ...slots('2026-12-09T14:00:00Z', [20, 20, 20, 20]),
    ];

    expect(describeWindow(bestWindow(data, 2, new Date('2026-12-09T09:00:00Z')))).toEqual({
      start: '2026-12-09T14:00:00.000Z',
      end: '2026-12-09T16:00:00.000Z',
    });
  });

  it('does not end after now + 48 h', () => {
    const now = new Date('2026-12-09T00:00:00Z');
    const data = slots('2026-12-10T22:00:00Z', [10, 10, 80, 80, 100, 100]);

    expect(describeWindow(bestWindow(data, 1, now))).toEqual({
      start: '2026-12-10T23:00:00.000Z',
      end: '2026-12-11T00:00:00.000Z',
    });
  });

  it('averages the clean fuels over the window', () => {
    const data = slots('2026-12-09T12:00:00Z', [
      { wind: 40, solar: 10, gas: 50 },
      { nuclear: 20, hydro: 5, biomass: 5, coal: 70 },
    ]);

    expect(bestWindow(data, 1, new Date('2026-12-09T12:00:00Z'))?.cleanShare).toBe(40);
  });

  it('returns null when no window of that length fits the data', () => {
    const data = [
      ...slots('2026-12-09T12:00:00Z', [90, 90, 90]),
      ...slots('2026-12-09T14:00:00Z', [90]),
    ];

    expect(bestWindow(data, 2, new Date('2026-12-09T12:00:00Z'))).toBeNull();
    expect(bestWindow([], 1, new Date('2026-12-09T12:00:00Z'))).toBeNull();
  });

  it('picks the earliest window when all are equally clean', () => {
    const data = slots('2026-12-09T12:00:00Z', [50, 50, 50, 50, 50, 50]);

    expect(describeWindow(bestWindow(data, 1, new Date('2026-12-09T12:00:00Z')))).toEqual({
      start: '2026-12-09T12:00:00.000Z',
      end: '2026-12-09T13:00:00.000Z',
    });
  });

  it('treats 0.1 + 0.2 as a tie with 0.3 instead of a float win', () => {
    const data = [
      ...slots('2026-12-09T12:00:00Z', [{ nuclear: 0.3 }, { nuclear: 0.3 }]),
      // As floats, 0.1 + 0.2 > 0.3, so a float comparison would pick this later window.
      ...slots('2026-12-09T14:00:00Z', [
        { biomass: 0.1, hydro: 0.2 },
        { biomass: 0.1, hydro: 0.2 },
      ]),
    ];

    expect(describeWindow(bestWindow(data, 1, new Date('2026-12-09T12:00:00Z')))).toEqual({
      start: '2026-12-09T12:00:00.000Z',
      end: '2026-12-09T13:00:00.000Z',
    });
  });

  describe('with busy ranges (D-182)', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const range = (start: string, end: string) => ({ start: new Date(start), end: new Date(end) });

    it('skips windows that overlap a busy range and may end where it starts', () => {
      const data = slots('2026-12-09T12:00:00Z', [10, 90, 90, 20, 50, 50]);
      const busy = [range('2026-12-09T13:00:00Z', '2026-12-09T14:00:00Z')];

      // 12:30–13:30 would be cleanest; 12:00–13:00 ties with 14:00–15:00 and is earlier.
      expect(describeWindow(bestWindow(data, 1, now, busy))).toEqual({
        start: '2026-12-09T12:00:00.000Z',
        end: '2026-12-09T13:00:00.000Z',
      });
    });

    it('allows a window that starts when a busy range ends', () => {
      const data = slots('2026-12-09T12:00:00Z', [90, 90, 10, 10]);
      const busy = [range('2026-12-09T11:00:00Z', '2026-12-09T12:30:00Z')];

      expect(describeWindow(bestWindow(data, 1, now, busy))).toEqual({
        start: '2026-12-09T12:30:00.000Z',
        end: '2026-12-09T13:30:00.000Z',
      });
    });

    it('returns null when every window overlaps a busy range', () => {
      const data = slots('2026-12-09T12:00:00Z', [50, 50, 50, 50]);
      const busy = [
        range('2026-12-09T13:00:00Z', '2026-12-09T13:30:00Z'),
        range('2026-12-09T12:00:00Z', '2026-12-09T12:30:00Z'),
      ];

      expect(bestWindow(data, 1, now, busy)).toBeNull();
    });
  });
});
