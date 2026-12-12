import { describe, expect, it } from 'vitest';

import { bookableDays, endOf, startSlots, ukDate } from './start-slots';

/** Wednesday 9 December 2026, 13:40 UK time (GMT): the design's moment. */
const NOW = Date.parse('2026-12-09T13:40:00Z');

describe('startSlots', () => {
  it('offers every half-hour of a winter UK day, from midnight to 23:30', () => {
    const slots = startSlots('2026-12-10', NOW);

    expect(slots).toHaveLength(48);
    expect(slots[0]).toEqual({
      start: '2026-12-10T00:00:00.000Z',
      label: '00:00',
      available: true,
    });
    expect(slots[1]?.label).toBe('00:30');
    expect(slots[47]).toMatchObject({ start: '2026-12-10T23:30:00.000Z', label: '23:30' });
  });

  it('starts a summer UK day at 23:00 UTC of the day before', () => {
    const slots = startSlots('2026-07-01', Date.parse('2026-06-20T12:00:00Z'));

    expect(slots[0]).toMatchObject({ start: '2026-06-30T23:00:00.000Z', label: '00:00' });
    expect(slots).toHaveLength(48);
  });

  it('closes the half-hours that have already started', () => {
    const slots = startSlots('2026-12-09', NOW);

    expect(slots.find((slot) => slot.label === '13:30')?.available).toBe(false);
    expect(slots.find((slot) => slot.label === '14:00')?.available).toBe(true);
    expect(slots.filter((slot) => slot.available)).toHaveLength(20);
  });

  it('keeps a start at this very moment open, as the API does', () => {
    const slots = startSlots('2026-12-09', Date.parse('2026-12-09T14:00:00Z'));

    expect(slots.find((slot) => slot.label === '14:00')?.available).toBe(true);
  });

  it('closes the starts more than 30 days ahead, the limit itself included as open', () => {
    const slots = startSlots('2027-01-08', NOW);

    expect(slots.find((slot) => slot.label === '13:30')?.available).toBe(true);
    expect(slots.find((slot) => slot.label === '14:00')?.available).toBe(false);
    expect(
      startSlots('2027-01-08', Date.parse('2026-12-09T13:30:00Z')).find(
        (slot) => slot.label === '13:30',
      )?.available,
    ).toBe(true);
  });

  it('skips the hour the clocks jump over in March (46 half-hours)', () => {
    const labels = startSlots('2027-03-28', Date.parse('2027-03-20T00:00:00Z')).map(
      (slot) => slot.label,
    );

    expect(labels).toHaveLength(46);
    expect(labels.slice(0, 3)).toEqual(['00:00', '00:30', '02:00']);
  });

  it('names the zone of the hour that repeats when the clocks go back (50 half-hours)', () => {
    const slots = startSlots('2026-10-25', Date.parse('2026-10-20T00:00:00Z'));

    expect(slots).toHaveLength(50);
    expect(slots.slice(1, 7)).toEqual([
      { start: '2026-10-24T23:30:00.000Z', label: '00:30', available: true },
      { start: '2026-10-25T00:00:00.000Z', label: '01:00 BST', available: true },
      { start: '2026-10-25T00:30:00.000Z', label: '01:30 BST', available: true },
      { start: '2026-10-25T01:00:00.000Z', label: '01:00 GMT', available: true },
      { start: '2026-10-25T01:30:00.000Z', label: '01:30 GMT', available: true },
      { start: '2026-10-25T02:00:00.000Z', label: '02:00', available: true },
    ]);
  });
});

describe('bookableDays', () => {
  it('goes from today to the day 30 days ahead', () => {
    expect(bookableDays(NOW)).toEqual({ first: '2026-12-09', last: '2027-01-08' });
  });

  it('starts tomorrow once the last half-hour of today has begun', () => {
    expect(bookableDays(Date.parse('2026-12-09T23:45:00Z')).first).toBe('2026-12-10');
  });

  it('ends on the day of the latest start, counted in UK time', () => {
    // 30 days after 23:10 UTC on 1 June is 23:00 UTC on 1 July, already 2 July in the UK (BST).
    expect(bookableDays(Date.parse('2026-06-01T23:10:00Z'))).toEqual({
      first: '2026-06-02',
      last: '2026-07-02',
    });
  });
});

describe('ukDate', () => {
  it('gives the day of the UK clock', () => {
    expect(ukDate('2026-12-09T23:30:00Z')).toBe('2026-12-09');
    expect(ukDate('2026-06-30T23:30:00Z')).toBe('2026-07-01');
  });
});

describe('endOf', () => {
  it('adds whole hours to the start', () => {
    expect(endOf('2026-12-10T03:00:00.000Z', 3)).toBe('2026-12-10T06:00:00.000Z');
  });
});
