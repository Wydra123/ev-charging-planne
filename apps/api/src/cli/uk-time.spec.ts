import { describe, expect, it } from 'vitest';

import { formatUkRange, formatUkTime, parseUkTime } from './uk-time';

describe('parseUkTime', () => {
  it('reads a winter time as UTC (GMT)', () => {
    expect(parseUkTime('2026-12-10 03:00').toISOString()).toBe('2026-12-10T03:00:00.000Z');
  });

  it('reads a summer time one hour ahead of UTC (BST)', () => {
    expect(parseUkTime('2027-07-10 10:00').toISOString()).toBe('2027-07-10T09:00:00.000Z');
  });

  it('ignores surrounding whitespace', () => {
    expect(parseUkTime('  2026-12-10 03:30 ').toISOString()).toBe('2026-12-10T03:30:00.000Z');
  });

  it.each(['2026-12-10T03:00', '2026-12-10 3:00', '10/12/2026 03:00', '2026-12-10', ''])(
    'rejects %j, which is not YYYY-MM-DD HH:mm',
    (text) => {
      expect(() => parseUkTime(text)).toThrow(/use YYYY-MM-DD HH:mm, UK time/);
    },
  );

  it.each(['2026-02-30 10:00', '2026-13-01 10:00', '2026-12-10 24:00', '2026-12-10 10:60'])(
    'rejects %j, which is not a real date and time',
    (text) => {
      expect(() => parseUkTime(text)).toThrow(/there is no such date or time/);
    },
  );

  describe('when the clocks go forward (2027-03-28, 01:00 GMT → 02:00 BST)', () => {
    it('rejects a time that is skipped', () => {
      expect(() => parseUkTime('2027-03-28 01:30')).toThrow(
        /skipped when the UK clocks go forward/,
      );
    });

    it('reads the times around the gap', () => {
      expect(parseUkTime('2027-03-28 00:30').toISOString()).toBe('2027-03-28T00:30:00.000Z');
      expect(parseUkTime('2027-03-28 02:00').toISOString()).toBe('2027-03-28T01:00:00.000Z');
    });
  });

  describe('when the clocks go back (2026-10-25, 02:00 BST → 01:00 GMT)', () => {
    it('reads a time that happens twice as its first occurrence (BST)', () => {
      expect(parseUkTime('2026-10-25 01:30').toISOString()).toBe('2026-10-25T00:30:00.000Z');
    });

    it('reads the time after the change as GMT', () => {
      expect(parseUkTime('2026-10-25 02:00').toISOString()).toBe('2026-10-25T02:00:00.000Z');
    });
  });
});

describe('formatUkTime', () => {
  it('shows a UTC instant as London wall-clock time', () => {
    expect(formatUkTime('2026-12-10T03:00:00.000Z')).toBe('2026-12-10 03:00');
    expect(formatUkTime('2027-07-10T09:00:00.000Z')).toBe('2027-07-10 10:00');
  });
});

describe('formatUkRange', () => {
  it('writes the date once for a range within one London day', () => {
    expect(formatUkRange('2027-07-10T09:00:00.000Z', '2027-07-10T11:00:00.000Z')).toBe(
      '2027-07-10 10:00–12:00 UK time',
    );
  });

  it('writes both dates when the range crosses midnight in London, even if not in UTC', () => {
    expect(formatUkRange('2027-07-10T22:30:00.000Z', '2027-07-10T23:30:00.000Z')).toBe(
      '2027-07-10 23:30 – 2027-07-11 00:30 UK time',
    );
  });
});
