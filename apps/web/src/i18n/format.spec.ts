import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFormat } from './format';

const pl = createFormat('pl');
const en = createFormat('en');

// 13:40 in London in winter (GMT = UTC) and 13:30 in London in summer (BST = UTC+1).
const WINTER = '2026-12-09T13:40:00Z';
const SUMMER = new Date('2026-07-01T12:30:00Z');
const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' } as const;

describe('createFormat', () => {
  it('writes a share with a decimal comma in Polish and a point in English', () => {
    expect(pl.percent(59.4)).toBe('59,4%');
    expect(en.percent(59.4)).toBe('59.4%');
  });

  it('rounds a share to the digits asked for', () => {
    expect(pl.percent(66.666)).toBe('66,7%');
    expect(en.percent(66.666, 0)).toBe('67%');
    expect(pl.percent(40)).toBe('40,0%');
  });

  it('groups thousands as each language does', () => {
    expect(pl.number(12345.6)).toBe('12 345,6');
    expect(en.number(12345.6)).toBe('12,345.6');
  });

  it('writes times in 24 hours in both languages', () => {
    expect(pl.dateTime(WINTER, UK_TIME)).toBe('13:40');
    expect(en.dateTime(WINTER, UK_TIME)).toBe('13:40');
  });

  it('shows the UK time with the summer hour when asked for the London time zone', () => {
    expect(en.dateTime(SUMMER, UK_TIME)).toBe('13:30');
    expect(en.dateTime(SUMMER, { ...UK_TIME, timeZone: 'UTC' })).toBe('12:30');
  });

  it('names days and months in the language of the interface', () => {
    const day = {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'Europe/London',
    } as const;

    expect(pl.dateTime(WINTER, day)).toBe('środa, 9 grudnia');
    expect(en.dateTime(WINTER, day)).toMatch(/^Wednesday,? 9 December$/);
  });

  describe('a calendar day from the API', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('stays that day for a visitor west of Greenwich', () => {
      // In New York, midnight UTC of 9 December is still the evening of the 8th.
      vi.stubEnv('TZ', 'America/New_York');
      const longDay = { weekday: 'long', day: 'numeric', month: 'long' } as const;

      expect(pl.day('2026-12-09', longDay)).toBe('środa, 9 grudnia');
      expect(en.day('2026-12-09', longDay)).toMatch(/^Wednesday,? 9 December$/);
    });
  });

  it('writes a range of days in one go, the month and the year once', () => {
    const options = { day: 'numeric', month: 'long', year: 'numeric' } as const;

    expect(pl.dayRange('2026-12-07', '2026-12-13', options)).toBe('7–13 grudnia 2026');
    // Intl puts thin spaces (U+2009) around the dash when it joins more than numbers.
    expect(en.dayRange('2026-12-07', '2026-12-13', options)).toBe('7\u2009–\u200913 December 2026');
    expect(pl.dayRange('2026-12-28', '2027-01-03', options)).toBe(
      '28 grudnia 2026\u2009–\u20093 stycznia 2027',
    );
  });
});
