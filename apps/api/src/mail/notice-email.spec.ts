import { describe, expect, it } from 'vitest';

import { noticeEmail, type NoticeEmailInput } from './notice-email';

const INPUT: NoticeEmailInput = {
  subject: 'Rezerwacja anulowana',
  badge: 'Rezerwacja anulowana',
  heading: 'Cześć Kasia',
  paragraphs: ['Pierwszy akapit.', 'Druga linia\ntrzecia linia'],
  details: [
    { label: 'Ładowarka', value: 'London · King’s Cross' },
    { label: 'Numer rezerwacji', value: 'R-7Q4K', mono: true },
  ],
  action: { href: 'https://ev.example.com/reservations/new', label: 'Zarezerwuj inny termin' },
};

describe('noticeEmail', () => {
  it('has the same content as text', () => {
    expect(noticeEmail(INPUT).text).toBe(
      [
        'Cześć Kasia',
        '',
        'Pierwszy akapit.',
        '',
        'Druga linia\ntrzecia linia',
        '',
        'Ładowarka: London · King’s Cross',
        'Numer rezerwacji: R-7Q4K',
        '',
        'Zarezerwuj inny termin: https://ev.example.com/reservations/new',
        '',
        'EV Charging Planner · czas UK (Europe/London)',
        '',
      ].join('\n'),
    );
  });

  it('keeps line breaks and links the action in HTML', () => {
    const { html } = noticeEmail(INPUT);

    expect(html).toContain('Druga linia<br>trzecia linia');
    expect(html).toContain('href="https://ev.example.com/reservations/new"');
    expect(html).toContain('>Rezerwacja anulowana</span>');
  });

  it('escapes what people typed', () => {
    const { html, subject } = noticeEmail({
      ...INPUT,
      subject: '<b>Hej</b>',
      heading: 'Cześć <script>',
      paragraphs: ['"a" & \'b\''],
    });

    expect(subject).toBe('<b>Hej</b>');
    expect(html).toContain('<title>&lt;b&gt;Hej&lt;/b&gt;</title>');
    expect(html).toContain('Cześć &lt;script&gt;');
    expect(html).toContain('&quot;a&quot; &amp; &#39;b&#39;');
    expect(html).not.toContain('<script>');
  });

  it('leaves out the details and the link when there are none', () => {
    const { text, html } = noticeEmail({ ...INPUT, details: [], action: undefined });

    expect(text).toBe(
      'Cześć Kasia\n\nPierwszy akapit.\n\nDruga linia\ntrzecia linia\n\nEV Charging Planner · czas UK (Europe/London)\n',
    );
    expect(html).not.toContain('<a href');
  });
});
