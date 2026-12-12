import { describe, expect, it } from 'vitest';

import { reminderEmail, type ReminderEmailInput } from './reminder-email';

const INPUT: ReminderEmailInput = {
  firstName: 'Kasia',
  reservationId: '3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a01',
  start: new Date('2026-12-11T07:00:00.000Z'),
  end: new Date('2026-12-11T09:00:00.000Z'),
  leadMin: 60,
  charger: { code: 'LDN-01', name: 'King’s Cross Rapid', city: 'London', powerKw: 150 },
  cleanShare: 58.4,
  appUrl: 'https://ev.example.com/',
};

describe('reminderEmail', () => {
  it('names the lead, the charger and the start in UK time in the subject', () => {
    expect(reminderEmail(INPUT).subject).toBe('Za 1 godzinę ładowanie · LDN-01, pt 11.12, 07:00');
  });

  it('writes the times in UK summer time', () => {
    const email = reminderEmail({
      ...INPUT,
      start: new Date('2027-07-02T06:00:00.000Z'),
      end: new Date('2027-07-02T07:30:00.000Z'),
    });

    expect(email.subject).toBe('Za 1 godzinę ładowanie · LDN-01, pt 02.07, 07:00');
    expect(email.text).toContain('Termin: 07:00–08:30, piątek, 2 lipca (czas UK)');
    expect(email.text).toContain('Czas trwania: 1,5 h');
  });

  it('says every lead of the account in Polish', () => {
    const subjectFor = (leadMin: number) => reminderEmail({ ...INPUT, leadMin }).subject;

    expect(subjectFor(30)).toMatch(/^Za 30 minut ładowanie/);
    expect(subjectFor(120)).toMatch(/^Za 2 godziny ładowanie/);
    expect(subjectFor(1440)).toMatch(/^Za 24 godziny ładowanie/);
    expect(reminderEmail({ ...INPUT, leadMin: 1440 }).text).toContain(
      'masz włączone przypomnienia (24 h przed startem)',
    );
  });

  it('has a plain-text version with the details and the links', () => {
    expect(reminderEmail(INPUT).text).toBe(
      [
        'Za 1 godzinę ładowanie',
        '',
        'Cześć Kasia, Twoje ładowanie zaczyna się o 07:00.',
        'Ładowarka czeka na Ciebie. Poniżej najważniejsze szczegóły.',
        '',
        'Termin: 07:00–09:00, piątek, 11 grudnia (czas UK)',
        'Ładowarka: London · King’s Cross Rapid (LDN-01, 150 kW)',
        'Czas trwania: 2 h',
        'Numer rezerwacji: R-7C7P',
        'Czysta energia w Twoim oknie: 58% (prognoza Carbon Intensity API)',
        '',
        'Na miejscu potwierdź przybycie w aplikacji — między 06:45 a 07:15: https://ev.example.com/reservations/3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a01/check-in',
        'Bez potwierdzenia rezerwacja przepadnie i ładowarka wróci do puli.',
        '',
        'Zobacz rezerwację: https://ev.example.com/reservations',
        'Nie dasz rady? Anuluj rezerwację, zanim się zacznie — ładowarka wróci do puli: https://ev.example.com/reservations',
        '',
        'Dostajesz tę wiadomość, bo w Moim koncie masz włączone przypomnienia (1 h przed startem).',
        'Zmień albo wyłącz przypomnienia: https://ev.example.com/account',
        'EV Charging Planner · czas UK (Europe/London)',
        '',
      ].join('\n'),
    );
  });

  it('shows the same details in the HTML, with links to the app', () => {
    const { html } = reminderEmail(INPUT);

    expect(html).toContain('Cześć Kasia, Twoje ładowanie zaczyna się o 07:00</h1>');
    expect(html).toContain('07:00–09:00');
    expect(html).toContain('piątek, 11 grudnia · czas UK');
    expect(html).toContain('R-7C7P');
    expect(html).toContain('58%');
    expect(html).toContain('href="https://ev.example.com/reservations"');
    expect(html).toContain('href="https://ev.example.com/account"');
  });

  it('says when to confirm arrival, with a link to the check-in (D-149)', () => {
    const { html } = reminderEmail(INPUT);

    expect(html).toContain(
      'href="https://ev.example.com/reservations/3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a01/check-in"',
    );
    expect(html).toContain(
      'potwierdź przybycie w aplikacji</a> — między 06:45 a 07:15. Bez potwierdzenia rezerwacja przepadnie i ładowarka wróci do puli.',
    );
  });

  it('leaves the clean energy out when the forecast does not cover the reservation', () => {
    const email = reminderEmail({ ...INPUT, cleanShare: undefined });

    expect(email.html).not.toContain('Czysta energia');
    expect(email.text).not.toContain('Czysta energia');
  });

  it('escapes what the visitor typed', () => {
    const { html } = reminderEmail({ ...INPUT, firstName: '<img src=x onerror="alert(1)">' });

    expect(html).not.toContain('<img');
    expect(html).toContain('Cześć &lt;img src=x onerror=&quot;alert(1)&quot;&gt;, Twoje');
  });
});
