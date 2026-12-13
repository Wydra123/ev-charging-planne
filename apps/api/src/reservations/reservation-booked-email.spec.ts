import { describe, expect, it } from 'vitest';

import {
  reservationBookedEmail,
  type ReservationBookedEmailInput,
} from './reservation-booked-email';

const INPUT: ReservationBookedEmailInput = {
  firstName: 'Kasia',
  reservationId: '3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a01',
  start: new Date('2026-12-11T07:00:00.000Z'),
  end: new Date('2026-12-11T09:00:00.000Z'),
  charger: { code: 'LDN-01', name: 'King’s Cross Rapid', city: 'London' },
  appUrl: 'https://ev.example.com/',
};

describe('reservationBookedEmail', () => {
  it('names the charger and the start in UK time in the subject', () => {
    expect(reservationBookedEmail(INPUT).subject).toBe(
      'Rezerwacja potwierdzona · LDN-01, pt 11.12, 07:00',
    );
  });

  it('says when to confirm arrival and what a no-show costs', () => {
    const { text } = reservationBookedEmail(INPUT);

    expect(text).toContain(
      'na miejscu potwierdź przybycie w aplikacji — piątek, 11 grudnia, między 06:45 a 07:15 czasu UK.',
    );
    expect(text).toContain('Bez potwierdzenia rezerwacja przepadnie i ładowarka wróci do puli.');
    expect(text).toContain('Po 3 nieobecnościach w 30 dni nowe rezerwacje są blokowane na 7 dni.');
    expect(text).toContain('Termin: 07:00–09:00, piątek, 11 grudnia (czas UK)');
    expect(text).toContain('Numer rezerwacji: R-');
  });

  it('links to the confirmation page of the reservation', () => {
    const { html, text } = reservationBookedEmail(INPUT);
    const link =
      'https://ev.example.com/reservations/3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a01/check-in';

    expect(text).toContain(`Potwierdź przybycie na miejscu: ${link}`);
    expect(html).toContain(`href="${link}"`);
  });

  it('writes the times in UK summer time', () => {
    const { text } = reservationBookedEmail({
      ...INPUT,
      start: new Date('2027-07-02T06:00:00.000Z'),
      end: new Date('2027-07-02T07:00:00.000Z'),
    });

    expect(text).toContain('między 06:45 a 07:15 czasu UK');
  });

  it('escapes what the visitor typed', () => {
    const { html } = reservationBookedEmail({ ...INPUT, firstName: '<b>Kasia</b>' });

    expect(html).toContain('&lt;b&gt;Kasia&lt;/b&gt;');
    expect(html).not.toContain('<b>Kasia</b>');
  });
});
