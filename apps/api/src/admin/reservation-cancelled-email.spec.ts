import { reservationNumber } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { reservationCancelledEmail } from './reservation-cancelled-email';

const ID = '3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a01';
const INPUT = {
  firstName: 'Kasia',
  reservationId: ID,
  start: new Date('2026-12-11T07:00:00.000Z'),
  end: new Date('2026-12-11T09:00:00.000Z'),
  charger: { code: 'LDN-01', name: 'King’s Cross Rapid', city: 'London' },
  appUrl: 'https://ev.example.com/',
};

describe('reservationCancelledEmail', () => {
  it('names the charger and the start in UK time in the subject', () => {
    expect(reservationCancelledEmail(INPUT).subject).toBe(
      'Rezerwacja anulowana · LDN-01, pt 11.12, 07:00',
    );
  });

  it('gives the reservation and a link to book again', () => {
    const { text } = reservationCancelledEmail(INPUT);

    expect(text).toContain('Cześć Kasia, Twoja rezerwacja została anulowana');
    expect(text).toContain('Nie liczy się ona jako nieobecność.');
    expect(text).toContain('Termin: 07:00–09:00, piątek, 11 grudnia (czas UK)');
    expect(text).toContain('Ładowarka: London · King’s Cross Rapid (LDN-01)');
    expect(text).toContain(`Numer rezerwacji: ${reservationNumber(ID)}`);
    expect(text).toContain('Zarezerwuj inny termin: https://ev.example.com/reservations/new');
  });

  it('writes the times in UK summer time', () => {
    const { text } = reservationCancelledEmail({
      ...INPUT,
      start: new Date('2027-07-02T06:00:00.000Z'),
      end: new Date('2027-07-02T07:00:00.000Z'),
    });

    expect(text).toContain('Termin: 07:00–08:00, piątek, 2 lipca (czas UK)');
  });
});
