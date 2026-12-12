/** One event of an iCalendar file; times are instants, written in UTC. */
export interface CalendarEvent {
  /** Stays the same for the same event, so a calendar updates it instead of adding a copy. */
  uid: string;
  start: string;
  end: string;
  summary: string;
  location?: string;
  description?: string;
}

/** Content lines may be at most 75 octets long; longer ones continue after CRLF and a space. */
const MAX_LINE_OCTETS = 75;

const encoder = new TextEncoder();

/**
 * An iCalendar file (RFC 5545) with `events`, for „Dodaj do kalendarza”. Lines end with CRLF,
 * text values are escaped and long lines folded without splitting a character.
 *
 * @param stamp when the file is made (`DTSTAMP` of every event).
 */
export function icsCalendar(events: readonly CalendarEvent[], stamp: Date | number): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EV Charging Planner//Reservations//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events.flatMap((event) => [
      'BEGIN:VEVENT',
      `UID:${escapeText(event.uid)}`,
      `DTSTAMP:${icsInstant(stamp)}`,
      `DTSTART:${icsInstant(event.start)}`,
      `DTEND:${icsInstant(event.end)}`,
      `SUMMARY:${escapeText(event.summary)}`,
      ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
      ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** `2026-12-10T03:00:00.000Z` → `20261210T030000Z`. */
function icsInstant(instant: Date | number | string): string {
  return new Date(instant)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** TEXT values escape backslashes, semicolons, commas and line breaks (RFC 5545, 3.3.11). */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function foldLine(line: string): string {
  if (encoder.encode(line).length <= MAX_LINE_OCTETS) {
    return line;
  }
  const parts: string[] = [];
  let part = '';
  let octets = 0;
  // A continuation line starts with a space, which counts towards its 75 octets.
  let limit = MAX_LINE_OCTETS;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (octets + size > limit) {
      parts.push(part);
      part = '';
      octets = 0;
      limit = MAX_LINE_OCTETS - 1;
    }
    part += char;
    octets += size;
  }
  parts.push(part);
  return parts.join('\r\n ');
}
