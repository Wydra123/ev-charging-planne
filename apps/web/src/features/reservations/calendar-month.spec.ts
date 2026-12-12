import { describe, expect, it } from 'vitest';

import { addDays, addMonths, monthGrid, monthOf } from './calendar-month';

describe('monthGrid', () => {
  it('leaves a place for each day of the week before the 1st, weeks starting on Monday', () => {
    // 1 December 2026 is a Tuesday.
    const days = monthGrid('2026-12');

    expect(days.slice(0, 3)).toEqual([null, '2026-12-01', '2026-12-02']);
    expect(days.at(-1)).toBe('2026-12-31');
    expect(days).toHaveLength(32);
  });

  it('leaves no place when the month starts on a Monday', () => {
    expect(monthGrid('2027-02')[0]).toBe('2027-02-01');
    expect(monthGrid('2027-02')).toHaveLength(28);
  });

  it('leaves six places when the month starts on a Sunday', () => {
    expect(monthGrid('2026-11').slice(0, 7)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      '2026-11-01',
    ]);
  });

  it('knows leap years', () => {
    expect(monthGrid('2028-02').at(-1)).toBe('2028-02-29');
  });
});

describe('addMonths', () => {
  it('moves across the turn of the year both ways', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });
});

describe('addDays', () => {
  it('moves across the turn of the year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('monthOf', () => {
  it('cuts the day off', () => {
    expect(monthOf('2026-12-09')).toBe('2026-12');
  });
});
