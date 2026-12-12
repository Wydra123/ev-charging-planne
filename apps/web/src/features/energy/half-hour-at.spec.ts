import { describe, expect, it } from 'vitest';

import { MIX } from '@/test/energy-mix';

import { halfHourAt } from './half-hour-at';

describe('halfHourAt', () => {
  it('finds the half-hour the moment falls in', () => {
    expect(halfHourAt(MIX.days, new Date('2026-12-09T13:40:00Z'))).toEqual({
      from: '2026-12-09T13:30:00.000Z',
      cleanShare: 55,
    });
  });

  it('counts the start of a half-hour in it and its end in the next one', () => {
    expect(halfHourAt(MIX.days, new Date('2026-12-09T14:00:00Z'))?.from).toBe(
      '2026-12-09T14:00:00.000Z',
    );
    expect(halfHourAt(MIX.days, new Date('2026-12-09T13:59:59.999Z'))?.from).toBe(
      '2026-12-09T13:30:00.000Z',
    );
  });

  it('looks in every day, not only the first', () => {
    expect(halfHourAt(MIX.days, new Date('2026-12-11T00:10:00Z'))).toEqual({
      from: '2026-12-11T00:00:00.000Z',
      cleanShare: 65.4,
    });
  });

  it('has nothing for a moment the forecast does not cover', () => {
    // The day after tomorrow is forecast only up to 15:00.
    expect(halfHourAt(MIX.days, new Date('2026-12-11T15:00:00Z'))).toBeNull();
    expect(halfHourAt(MIX.days, new Date('2026-12-08T23:59:00Z'))).toBeNull();
  });
});
