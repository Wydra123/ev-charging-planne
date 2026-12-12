import { describe, expect, it } from 'vitest';

import { adminEmail } from './admin-email';

describe('adminEmail', () => {
  it('heads the message with its subject and keeps its paragraphs and lines', () => {
    const email = adminEmail(
      'Awaria ładowarki',
      'Dzień dobry,\r\n\r\nładowarka jest niedostępna.\n\n\nPrzepraszamy,\nZespół',
    );

    expect(email.subject).toBe('Awaria ładowarki');
    expect(email.text).toBe(
      [
        'Awaria ładowarki',
        '',
        'Dzień dobry,',
        '',
        'ładowarka jest niedostępna.',
        '',
        'Przepraszamy,\nZespół',
        '',
        'EV Charging Planner · czas UK (Europe/London)',
        '',
      ].join('\n'),
    );
    expect(email.html).toContain('>Wiadomość</span>');
    expect(email.html).toContain('Przepraszamy,<br>Zespół');
  });
});
