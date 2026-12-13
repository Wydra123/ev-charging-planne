import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { ANNA, serveReservations, serveUsers, USERS } from '@/test/admin';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

/** Answers the e-mail endpoint and keeps what it was sent. */
function serveEmail(answer: () => Response = () => new HttpResponse(null, { status: 204 })) {
  const sent: { userId: string; body: unknown }[] = [];
  server.use(
    http.post(apiUrl('/api/admin/users/:id/email'), async ({ params, request }) => {
      sent.push({ userId: String(params.id), body: await request.json() });
      return answer();
    }),
  );
  return sent;
}

describe('AdminMailDialog', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T13:41:07Z'));
    signedInAs(ANNA);
    serveReservations();
    serveUsers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts with the no-show message for an account with no-shows and sends it', async () => {
    const sent = serveEmail();
    const { user } = renderAppAt('/admin/users');

    await user.click(
      await screen.findByRole('button', { name: 'Wyślij e-mail do: Tomek Wiśniewski' }),
    );

    const dialog = within(await screen.findByRole('dialog', { name: 'Wyślij e-mail' }));
    expect(dialog.getByText('Tomek Wiśniewski').parentElement).toHaveTextContent(
      'Do: Tomek Wiśniewski <tomek@example.com>',
    );
    expect(dialog.getByRole('combobox', { name: 'Szablon' })).toHaveValue('noShow');
    expect(dialog.getByRole('textbox', { name: 'Temat' })).toHaveValue(
      'Nieobecność na rezerwacji ładowarki',
    );
    expect(dialog.getByRole<HTMLTextAreaElement>('textbox', { name: 'Treść' }).value).toContain(
      'Po 3 nieobecnościach w 30 dni rezerwacje zostaną na 7 dni zablokowane.',
    );

    await user.click(dialog.getByRole('button', { name: 'Wyślij' }));

    expect(
      await screen.findByText(
        'Wysłano e-mail do: Tomek Wiśniewski („Nieobecność na rezerwacji ładowarki”).',
      ),
    ).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const tomek = USERS.find((each) => each.email === 'tomek@example.com');
    expect(sent).toEqual([
      {
        userId: tomek?.id,
        body: {
          subject: 'Nieobecność na rezerwacji ładowarki',
          body: expect.stringContaining('Dzień dobry,') as unknown,
        },
      },
    ]);
  });

  it('sends nothing until an own message has a subject and a body', async () => {
    const sent = serveEmail();
    const { user } = renderAppAt('/admin/users');

    await user.click(
      await screen.findByRole('button', { name: 'Wyślij e-mail do: Ola Zielińska' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Wyślij e-mail' }));
    expect(dialog.getByRole('combobox', { name: 'Szablon' })).toHaveValue('custom');
    const send = dialog.getByRole('button', { name: 'Wyślij' });
    expect(send).toHaveAttribute('aria-disabled', 'true');

    await user.click(send);
    await user.type(dialog.getByRole('textbox', { name: 'Temat' }), 'Nowa ładowarka');
    await user.type(dialog.getByRole('textbox', { name: 'Treść' }), 'W Leeds od jutra.');
    expect(send).toHaveAttribute('aria-disabled', 'false');
    await user.click(send);

    await screen.findByText('Wysłano e-mail do: Ola Zielińska („Nowa ładowarka”).');
    expect(sent.map((each) => each.body)).toEqual([
      { subject: 'Nowa ładowarka', body: 'W Leeds od jutra.' },
    ]);
  });

  it('fills the subject and body from the picked template', async () => {
    const { user } = renderAppAt('/admin/users');

    await user.click(await screen.findByRole('button', { name: 'Wyślij e-mail do: Marek Lis' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Wyślij e-mail' }));
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Szablon' }), 'Awaria ładowarki');

    expect(dialog.getByRole('textbox', { name: 'Temat' })).toHaveValue(
      'Awaria ładowarki — zmiana rezerwacji',
    );
    await user.click(dialog.getByRole('button', { name: 'Anuluj' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the message open when the mail service does not answer', async () => {
    serveEmail(() =>
      HttpResponse.json(
        { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Mail is down.' } },
        { status: 503 },
      ),
    );
    const { user } = renderAppAt('/admin/users');

    await user.click(
      await screen.findByRole('button', { name: 'Wyślij e-mail do: Tomek Wiśniewski' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Wyślij e-mail' }));
    await user.click(dialog.getByRole('button', { name: 'Wyślij' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Nie udało się wysłać e-maila — usługa poczty nie odpowiada.',
    );
    expect(dialog.getByRole('textbox', { name: 'Temat' })).toHaveValue(
      'Nieobecność na rezerwacji ładowarki',
    );
  });

  it('opens from a no-show in the reservations with the no-show message', async () => {
    const { user } = renderAppAt('/admin/reservations');

    const row = (await screen.findByText('R-AAPG')).closest('tr');
    await user.click(
      within(row as HTMLElement).getByRole('button', {
        name: 'Wyślij e-mail do: Tomek Wiśniewski',
      }),
    );

    const dialog = within(await screen.findByRole('dialog', { name: 'Wyślij e-mail' }));
    expect(dialog.getByRole('combobox', { name: 'Szablon' })).toHaveValue('noShow');
  });
});
