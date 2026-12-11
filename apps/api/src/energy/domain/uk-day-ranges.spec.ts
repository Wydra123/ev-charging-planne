import { describe, expect, it } from 'vitest';

import { ukDayRanges } from './uk-day-ranges';

/** Day in a compact, comparable form. */
const describeDays = (now: string) =>
  ukDayRanges(new Date(now)).map((day) => ({
    date: day.date,
    start: day.start.toISOString(),
    end: day.end.toISOString(),
    slotsExpected: day.slotsExpected,
  }));

describe('ukDayRanges', () => {
  it('returns today, tomorrow and the day after in winter time', () => {
    expect(describeDays('2026-12-09T13:40:00Z')).toEqual([
      {
        date: '2026-12-09',
        start: '2026-12-09T00:00:00.000Z',
        end: '2026-12-10T00:00:00.000Z',
        slotsExpected: 48,
      },
      {
        date: '2026-12-10',
        start: '2026-12-10T00:00:00.000Z',
        end: '2026-12-11T00:00:00.000Z',
        slotsExpected: 48,
      },
      {
        date: '2026-12-11',
        start: '2026-12-11T00:00:00.000Z',
        end: '2026-12-12T00:00:00.000Z',
        slotsExpected: 48,
      },
    ]);
  });

  it('expects 50 slots on the day the clocks go back (2026-10-25)', () => {
    const [today] = describeDays('2026-10-25T12:00:00Z');

    expect(today).toEqual({
      date: '2026-10-25',
      start: '2026-10-24T23:00:00.000Z',
      end: '2026-10-26T00:00:00.000Z',
      slotsExpected: 50,
    });
  });

  it('expects 46 slots on the day the clocks go forward (2027-03-28)', () => {
    const [today, tomorrow] = describeDays('2027-03-28T12:00:00Z');

    expect(today).toEqual({
      date: '2027-03-28',
      start: '2027-03-28T00:00:00.000Z',
      end: '2027-03-28T23:00:00.000Z',
      slotsExpected: 46,
    });
    expect(tomorrow?.slotsExpected).toBe(48);
  });

  it('uses the London date when it is already the next day there (BST)', () => {
    const [today] = describeDays('2026-07-01T23:30:00Z');

    expect(today?.date).toBe('2026-07-02');
    expect(today?.start).toBe('2026-07-01T23:00:00.000Z');
  });

  it('switches to the next day exactly at UK midnight', () => {
    expect(describeDays('2026-12-09T23:59:00Z')[0]?.date).toBe('2026-12-09');
    expect(describeDays('2026-12-10T00:00:00Z')[0]?.date).toBe('2026-12-10');
  });

  it('returns adjacent days without gaps', () => {
    const days = ukDayRanges(new Date('2026-10-24T12:00:00Z'));

    expect(days[0]?.end).toEqual(days[1]?.start);
    expect(days[1]?.end).toEqual(days[2]?.start);
    expect(days.map((day) => day.slotsExpected)).toEqual([48, 50, 48]);
  });
});
