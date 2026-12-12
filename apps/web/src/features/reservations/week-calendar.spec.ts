import type { Booking } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { calendarWeek, mondayOf, weekRange } from './week-calendar';

/** Wednesday 9 December 2026, 13:40 UK time (GMT). */
const NOW = Date.parse('2026-12-09T13:40:00Z');
const WEEK = '2026-12-07';

const busy = (start: string, end: string, mine = false): Booking => ({ start, end, mine });

function day(days: ReturnType<typeof calendarWeek>, date: string) {
  const found = days.find((candidate) => candidate.date === date);
  if (!found) {
    throw new Error(`No ${date} in the week`);
  }
  return found;
}

describe('mondayOf', () => {
  it.each([
    ['2026-12-09', '2026-12-07'],
    ['2026-12-07', '2026-12-07'],
    ['2026-12-13', '2026-12-07'],
    ['2027-01-01', '2026-12-28'],
  ])('finds the Monday of %s', (date, monday) => {
    expect(mondayOf(date)).toBe(monday);
  });
});

describe('weekRange', () => {
  it('goes from Monday to Monday at UK midnight', () => {
    expect(weekRange(WEEK)).toEqual({
      start: '2026-12-07T00:00:00.000Z',
      end: '2026-12-14T00:00:00.000Z',
    });
  });

  it('starts at 23:00 UTC in summer and ends at midnight after the clocks go back', () => {
    expect(weekRange('2026-10-19')).toEqual({
      start: '2026-10-18T23:00:00.000Z',
      end: '2026-10-26T00:00:00.000Z',
    });
  });
});

describe('calendarWeek', () => {
  it('lays out seven days from Monday', () => {
    expect(calendarWeek(WEEK, [], undefined, NOW).map((d) => d.date)).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
  });

  it('places a reservation by its UK hours and tells the visitor’s own apart', () => {
    const days = calendarWeek(
      WEEK,
      [
        busy('2026-12-10T15:00:00Z', '2026-12-10T17:00:00Z'),
        busy('2026-12-11T09:30:00Z', '2026-12-11T10:30:00Z', true),
      ],
      undefined,
      NOW,
    );

    expect(day(days, '2026-12-10').blocks).toEqual([
      {
        kind: 'busy',
        start: '2026-12-10T15:00:00Z',
        end: '2026-12-10T17:00:00Z',
        top: 15 / 24,
        height: 2 / 24,
        conflict: false,
      },
    ]);
    expect(day(days, '2026-12-11').blocks[0]).toMatchObject({
      kind: 'mine',
      top: 9.5 / 24,
      height: 1 / 24,
    });
  });

  it('cuts a reservation over midnight into both days, and one from last week at Monday', () => {
    const days = calendarWeek(
      WEEK,
      [
        busy('2026-12-06T22:00:00Z', '2026-12-07T01:00:00Z'),
        busy('2026-12-10T22:00:00Z', '2026-12-11T02:00:00Z'),
      ],
      undefined,
      NOW,
    );

    expect(day(days, '2026-12-07').blocks[0]).toMatchObject({ top: 0, height: 1 / 24 });
    expect(day(days, '2026-12-10').blocks[0]).toMatchObject({ top: 22 / 24, height: 2 / 24 });
    expect(day(days, '2026-12-11').blocks[0]).toMatchObject({ top: 0, height: 2 / 24 });
  });

  it('places a summer reservation by the BST clock', () => {
    const days = calendarWeek(
      '2026-06-29',
      [busy('2026-07-01T09:00:00Z', '2026-07-01T10:00:00Z')],
      undefined,
      Date.parse('2026-06-20T12:00:00Z'),
    );

    expect(day(days, '2026-07-01').blocks[0]).toMatchObject({ top: 10 / 24, height: 1 / 24 });
  });

  it('adds the picked term and marks it when it overlaps a reservation', () => {
    const bookings = [busy('2026-12-10T15:00:00Z', '2026-12-10T17:00:00Z')];
    const overlapping = { start: '2026-12-10T14:00:00.000Z', end: '2026-12-10T17:00:00.000Z' };
    const free = { start: '2026-12-10T17:00:00.000Z', end: '2026-12-10T19:00:00.000Z' };

    expect(day(calendarWeek(WEEK, bookings, overlapping, NOW), '2026-12-10').blocks[1]).toEqual({
      kind: 'selected',
      ...overlapping,
      top: 14 / 24,
      height: 3 / 24,
      conflict: true,
    });
    expect(day(calendarWeek(WEEK, bookings, free, NOW), '2026-12-10').blocks[1]?.conflict).toBe(
      false,
    );
  });

  it('greys out the past days and today until now', () => {
    const days = calendarWeek(WEEK, [], undefined, NOW);

    expect(days.map((d) => d.unavailable)).toEqual([1, 1, (13 * 60 + 40) / 1440, 0, 0, 0, 0]);
  });

  it('greys out the days more than 30 days ahead', () => {
    const days = calendarWeek('2027-01-04', [], undefined, NOW);

    expect(day(days, '2027-01-08').unavailable).toBe(0);
    expect(day(days, '2027-01-09').unavailable).toBe(1);
  });

  it('opens the hours ahead that are outside every reservation', () => {
    const days = calendarWeek(
      WEEK,
      [busy('2026-12-10T15:00:00Z', '2026-12-10T17:00:00Z')],
      undefined,
      NOW,
    );
    const open = (date: string, hour: number) => day(days, date).cells[hour]?.open;

    expect(open('2026-12-09', 13)).toBe(false);
    expect(open('2026-12-09', 14)).toBe(true);
    expect(open('2026-12-10', 15)).toBe(false);
    expect(open('2026-12-10', 16)).toBe(false);
    expect(open('2026-12-10', 17)).toBe(true);
    expect(day(days, '2026-12-10').cells[17]?.start).toBe('2026-12-10T17:00:00.000Z');
  });

  it('closes the hours past the 30-day limit', () => {
    const days = calendarWeek('2027-01-04', [], undefined, NOW);

    expect(day(days, '2027-01-08').cells[13]?.open).toBe(true);
    expect(day(days, '2027-01-08').cells[14]?.open).toBe(false);
  });

  it('has no start for the hour the clocks skip in March', () => {
    const days = calendarWeek('2027-03-22', [], undefined, Date.parse('2027-03-20T00:00:00Z'));

    expect(day(days, '2027-03-28').cells[1]).toEqual({ hour: 1, start: null, open: false });
    expect(day(days, '2027-03-28').cells[2]?.start).toBe('2027-03-28T01:00:00.000Z');
  });
});
