import type { Reservation } from '@ev/shared';
import i18n from 'i18next';
import { describe, expect, it } from 'vitest';

import { createFormat } from '@/i18n/format';
import { CHARGERS } from '@/test/chargers';

import { type ExportContext, reservationsCsv, reservationsIcs } from './reservation-export';

const NOW = Date.parse('2026-12-09T13:40:00Z');

function reservationAt(code: string, start: string, end: string, id: string): Reservation {
  const charger = CHARGERS.find((option) => option.code === code);
  if (!charger) {
    throw new Error(`No charger ${code}`);
  }
  return {
    id,
    charger: { id: charger.id, code: charger.code, name: charger.name, city: charger.city },
    start,
    end,
    status: 'ACTIVE',
    createdAt: '2026-12-01T10:00:00Z',
    cancelledAt: null,
    remindAt: null,
    reminderSentAt: null,
    checkedInAt: null,
  };
}

const THURSDAY = reservationAt(
  'BRS-01',
  '2026-12-10T03:00:00Z',
  '2026-12-10T06:00:00Z',
  '00000000-0000-4000-8000-000000000001',
);
const MONDAY: Reservation = {
  ...reservationAt(
    'MAN-01',
    '2026-12-07T18:00:00Z',
    '2026-12-07T20:00:00Z',
    '00000000-0000-4000-8000-000000000002',
  ),
  status: 'CANCELLED',
  cancelledAt: '2026-12-06T10:00:00Z',
};

function context(language: 'pl' | 'en', withChargers = true): ExportContext {
  return {
    t: i18n.getFixedT(language),
    format: createFormat(language),
    chargerOf: (id) => (withChargers ? CHARGERS.find((charger) => charger.id === id) : undefined),
  };
}

describe('reservationsIcs', () => {
  it('writes one reservation as an event at the charger, named after it', () => {
    const file = reservationsIcs([THURSDAY], NOW, context('pl'));

    expect(file.name).toBe('ev-reservation-BRS-01-2026-12-10.ics');
    expect(file.type).toBe('text/calendar;charset=utf-8');
    const lines = file.content.split('\r\n');
    expect(lines).toEqual(
      expect.arrayContaining([
        'UID:00000000-0000-4000-8000-000000000001@ev-charging-planner',
        'DTSTAMP:20261209T134000Z',
        'DTSTART:20261210T030000Z',
        'DTEND:20261210T060000Z',
        'SUMMARY:Ładowanie EV · BRS-01',
        'LOCATION:Temple Meads\\, Station Approach\\, Bristol BS1 6QF',
      ]),
    );
    expect(file.content.replace(/\r\n /g, '')).toContain(
      'DESCRIPTION:Rezerwacja ładowarki BRS-01 (Bristol\\, Temple Meads) w EV Charging Planner: ' +
        '03:00–06:00 czasu UK.',
    );
  });

  it('writes several reservations to one file, with the city when the address is unknown', () => {
    const file = reservationsIcs([MONDAY, THURSDAY], NOW, context('en', false));

    expect(file.name).toBe('ev-reservations.ics');
    expect(file.content.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(file.content).toContain('SUMMARY:EV charging · MAN-01\r\n');
    expect(file.content).toContain('LOCATION:Manchester · Piccadilly Station\r\n');
  });
});

describe('reservationsCsv', () => {
  it('lists the reservations by start, in UK time and in UTC, with ; for Polish spreadsheets', () => {
    const file = reservationsCsv([THURSDAY, MONDAY], NOW, context('pl'));

    expect(file.name).toBe('ev-reservations.csv');
    expect(file.type).toBe('text/csv;charset=utf-8');
    expect(file.content).toBe(
      '\uFEFF' +
        [
          'Data (UK);Od (UK);Do (UK);Godziny;Ładowarka;Miasto;Miejsce;Status;Start (UTC);Koniec (UTC)',
          '2026-12-07;18:00;20:00;2;MAN-01;Manchester;Piccadilly Station;Anulowana;2026-12-07T18:00:00.000Z;2026-12-07T20:00:00.000Z',
          '2026-12-10;03:00;06:00;3;BRS-01;Bristol;Temple Meads;Aktywna;2026-12-10T03:00:00.000Z;2026-12-10T06:00:00.000Z',
          '',
        ].join('\r\n'),
    );
  });

  it('uses commas in English', () => {
    const file = reservationsCsv([THURSDAY], NOW, context('en'));

    expect(file.content.split('\r\n')[1]).toBe(
      '2026-12-10,03:00,06:00,3,BRS-01,Bristol,Temple Meads,Active,2026-12-10T03:00:00.000Z,2026-12-10T06:00:00.000Z',
    );
  });
});
