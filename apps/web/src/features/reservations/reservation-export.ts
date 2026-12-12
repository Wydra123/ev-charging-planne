import type { Charger, Reservation } from '@ev/shared';
import type { useTranslation } from 'react-i18next';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import type { Format } from '@/i18n/format';
import { csvFile } from '@/lib/csv';
import { type CalendarEvent, icsCalendar } from '@/lib/ics';

import { reservationHours, reservationState } from './my-reservations';
import { ukDate } from './start-slots';

type Translate = ReturnType<typeof useTranslation>['t'];

/** What the export needs to write a reservation in the interface's language. */
export interface ExportContext {
  t: Translate;
  format: Format;
  /** The charger's details, when the list of chargers knows them; a reservation has a summary. */
  chargerOf: (chargerId: string) => Charger | undefined;
}

export interface ExportFile {
  name: string;
  content: string;
  type: string;
}

const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: UK_TIME_ZONE } as const;

/**
 * Reservations as an iCalendar file (D-184): one event each, in UTC, with the charger as the place.
 * The reservation's id makes the event's UID, so importing the file again updates the events.
 */
export function reservationsIcs(
  reservations: readonly Reservation[],
  now: number,
  context: ExportContext,
): ExportFile {
  const [only] = reservations;
  const name =
    reservations.length === 1 && only
      ? `ev-reservation-${only.charger.code}-${ukDate(only.start)}.ics`
      : 'ev-reservations.ics';
  return {
    name,
    content: icsCalendar(
      reservations.map((reservation) => calendarEvent(reservation, context)),
      now,
    ),
    type: 'text/calendar;charset=utf-8',
  };
}

/**
 * All the reservations as a CSV file (D-184), by start: the day and hours in UK time as the list
 * shows them, then the exact instants in UTC for other programs. Polish spreadsheets get `;`.
 */
export function reservationsCsv(
  reservations: readonly Reservation[],
  now: number,
  { t, format }: ExportContext,
): ExportFile {
  const columns = [
    'date',
    'from',
    'to',
    'hours',
    'charger',
    'city',
    'place',
    'status',
    'startUtc',
    'endUtc',
  ] as const;
  const rows = [...reservations]
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .map((reservation) => [
      ukDate(reservation.start),
      format.dateTime(reservation.start, UK_TIME),
      format.dateTime(reservation.end, UK_TIME),
      String(reservationHours(reservation)),
      reservation.charger.code,
      reservation.charger.city,
      reservation.charger.name,
      t(`reservations.status.${reservationState(reservation, now)}`),
      new Date(reservation.start).toISOString(),
      new Date(reservation.end).toISOString(),
    ]);
  const separator = t('reservations.export.csvSeparator') === ';' ? ';' : ',';
  return {
    name: 'ev-reservations.csv',
    content: csvFile(
      [columns.map((column) => t(`reservations.export.columns.${column}`)), ...rows],
      separator,
    ),
    type: 'text/csv;charset=utf-8',
  };
}

function calendarEvent(
  reservation: Reservation,
  { t, format, chargerOf }: ExportContext,
): CalendarEvent {
  const { charger } = reservation;
  const details = chargerOf(charger.id);
  return {
    uid: `${reservation.id}@ev-charging-planner`,
    start: reservation.start,
    end: reservation.end,
    summary: t('reservations.export.summary', { code: charger.code }),
    location: details
      ? t('reservations.export.location', { name: charger.name, address: details.address })
      : t('reservations.row.charger', charger),
    description: t('reservations.export.description', {
      code: charger.code,
      city: charger.city,
      name: charger.name,
      from: format.dateTime(reservation.start, UK_TIME),
      to: format.dateTime(reservation.end, UK_TIME),
    }),
  };
}
