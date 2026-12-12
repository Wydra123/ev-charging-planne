import { describe, expect, it } from 'vitest';

import { type CalendarEvent, icsCalendar } from './ics';

const STAMP = new Date('2026-12-09T13:40:00Z');

const EVENT: CalendarEvent = {
  uid: '9d2e7c1a-4b3f-4a5e-8c6d-0e1f2a3b4c5d@ev-charging-planner',
  start: '2026-12-10T03:00:00.000Z',
  end: '2026-12-10T06:00:00.000Z',
  summary: 'Ładowanie · BRS-01',
};

describe('icsCalendar', () => {
  it('writes a calendar with the events in UTC, lines ending with CRLF', () => {
    expect(icsCalendar([EVENT], STAMP)).toBe(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//EV Charging Planner//Reservations//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        'UID:9d2e7c1a-4b3f-4a5e-8c6d-0e1f2a3b4c5d@ev-charging-planner',
        'DTSTAMP:20261209T134000Z',
        'DTSTART:20261210T030000Z',
        'DTEND:20261210T060000Z',
        'SUMMARY:Ładowanie · BRS-01',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
      ].join('\r\n'),
    );
  });

  it('escapes commas, semicolons, backslashes and line breaks in text', () => {
    const ics = icsCalendar(
      [{ ...EVENT, location: 'Bristol, Temple Meads; bay 2', description: 'a\\b\nnext line' }],
      STAMP,
    );

    expect(ics).toContain('LOCATION:Bristol\\, Temple Meads\\; bay 2\r\n');
    expect(ics).toContain('DESCRIPTION:a\\\\b\\nnext line\r\n');
  });

  it('writes no empty location or description', () => {
    const ics = icsCalendar([{ ...EVENT, location: '', description: undefined }], STAMP);

    expect(ics).not.toContain('LOCATION');
    expect(ics).not.toContain('DESCRIPTION');
  });

  it('folds lines longer than 75 octets without splitting a character', () => {
    // 80 two-octet letters: 160 octets in all.
    const ics = icsCalendar([{ ...EVENT, summary: 'ł'.repeat(80) }], STAMP);
    const folded = ics
      .split('\r\n')
      .filter((line) => line.startsWith('SUMMARY') || /^ ł/.test(line));

    const octets = folded.map((line) => new TextEncoder().encode(line).length);
    expect(octets.every((length) => length <= 75)).toBe(true);
    expect(folded.map((line) => line.replace(/^ /, '')).join('')).toBe(`SUMMARY:${'ł'.repeat(80)}`);
  });

  it('writes an empty calendar without events', () => {
    expect(icsCalendar([], STAMP)).not.toContain('VEVENT');
  });
});
