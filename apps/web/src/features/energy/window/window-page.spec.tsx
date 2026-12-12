import type { BestWindowResponse } from '@ev/shared';
import { screen, within } from '@testing-library/react';
import i18n from 'i18next';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { bestWindow } from '@/test/best-window';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';
import { restoreDeviceZone, visitorIn } from '@/test/time-zone';

function serve(answer: (hours: number) => Response): void {
  server.use(
    http.get(apiUrl('/api/energy/best-window'), ({ request }) =>
      answer(Number(new URL(request.url).searchParams.get('hours'))),
    ),
  );
}

function apiError(status: number, code: string): Response {
  return HttpResponse.json({ error: { code, message: 'Failed.' } }, { status });
}

function answerFor(hours: number, change?: Partial<BestWindowResponse>): Response {
  return HttpResponse.json({ ...bestWindow(hours), ...change });
}

async function renderWindow(path = '/window') {
  const view = renderAppAt(path);
  await screen.findByText(/^Najczystsze okno/);
  return view;
}

function hoursButton(hours: number): HTMLElement {
  return screen.getByRole('button', { name: `${hours} h` });
}

/** The dark card with the window; a live region, so it has no role of its own. */
function resultCard(): HTMLElement {
  const card = screen.getByText(/^Najczystsze okno/).closest<HTMLElement>('[aria-live]');
  if (!card) {
    throw new Error('No result card');
  }
  return card;
}

describe('WindowPage', () => {
  beforeEach(() => {
    visitorIn('Europe/London');
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
  });

  it('shows the cleanest 3-hour window first, in UK time for a visitor in the UK', async () => {
    await renderWindow();

    expect(hoursButton(3)).toHaveAttribute('aria-pressed', 'true');
    expect(hoursButton(1)).toHaveAttribute('aria-pressed', 'false');
    expect(resultCard()).toHaveTextContent(
      'Najczystsze okno · 3 hczas UK (GMT)Start03:00czw., 10.12Koniec06:00czw., 10.1279,2%czystej energii',
    );
  });

  it('finds the window for the hours picked and keeps them in the address', async () => {
    const { router, user } = await renderWindow();

    await user.click(hoursButton(5));

    expect(await screen.findByText('Najczystsze okno · 5 h')).toBeVisible();
    expect(hoursButton(5)).toHaveAttribute('aria-pressed', 'true');
    expect(resultCard()).toHaveTextContent('Start02:00czw., 10.12Koniec07:00czw., 10.1276,8%');
    expect(router.state.location.search).toBe('?hours=5');
  });

  it('starts with the hours given in the address', async () => {
    await renderWindow('/window?hours=6');

    expect(hoursButton(6)).toHaveAttribute('aria-pressed', 'true');
    expect(resultCard()).toHaveTextContent('Najczystsze okno · 6 h');
    expect(resultCard()).toHaveTextContent('Start01:30czw., 10.12Koniec07:30czw., 10.1275,9%');
  });

  it('falls back to 3 hours for hours it cannot use', async () => {
    await renderWindow('/window?hours=9');

    expect(hoursButton(3)).toHaveAttribute('aria-pressed', 'true');
    expect(resultCard()).toHaveTextContent('Najczystsze okno · 3 h');
  });

  it('leads on to a reservation of the window, or of its length only', async () => {
    const { user } = await renderWindow();
    await user.click(hoursButton(4));
    await screen.findByText('Najczystsze okno · 4 h');

    expect(screen.getByRole('link', { name: 'Zarezerwuj to okno' })).toHaveAttribute(
      'href',
      '/reservations/new?start=2026-12-10T02%3A30%3A00Z&hours=4',
    );
    expect(screen.getByRole('link', { name: 'Wybierz inny termin' })).toHaveAttribute(
      'href',
      '/reservations/new?hours=4',
    );
  });

  it('opens the reservation form filled in with the window', async () => {
    // The design's moment, so the window is still ahead and can be booked.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T13:40:00Z'));
    signedInAs();
    const { user } = await renderWindow();

    await user.click(screen.getByRole('link', { name: 'Zarezerwuj to okno' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Zarezerwuj ładowarkę' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'czwartek, 10 grudnia' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '3 h' })).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('combobox', { name: 'Godzina rozpoczęcia (czas UK)' }),
    ).toHaveDisplayValue('03:00');
  });

  it('adds the UK time to each end for a visitor whose clock differs', async () => {
    visitorIn('Europe/Warsaw');

    await renderWindow();

    expect(resultCard()).toHaveTextContent('Twój czas (CET)');
    expect(resultCard()).toHaveTextContent('Start04:00czw., 10.12czw., 10.12, 03:00 czasu UK');
    expect(resultCard()).toHaveTextContent('Koniec07:00czw., 10.12czw., 10.12, 06:00 czasu UK');
  });

  it('says when the data was fetched, in UK time', async () => {
    await renderWindow();

    expect(
      screen.getByText('Szukamy w prognozie na najbliższe 48 godzin · dane z 13:40 czasu UK'),
    ).toBeVisible();
  });

  it('explains a forecast too short for the hours picked, which fewer hours may fit', async () => {
    serve((hours) => (hours === 6 ? apiError(503, 'INSUFFICIENT_DATA') : answerFor(hours)));
    const { user } = renderAppAt('/window?hours=6');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Prognoza nie wystarcza na 6 h ładowania',
    );
    await user.click(hoursButton(2));

    expect(await screen.findByText('Najczystsze okno · 2 h')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('explains an outage of Carbon Intensity API and finds the window on a new try', async () => {
    serve(() => apiError(503, 'UPSTREAM_UNAVAILABLE'));
    const { user } = renderAppAt('/window');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Prognoza jest chwilowo niedostępna',
    );
    serve((hours) => answerFor(hours));
    await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await screen.findByText('Najczystsze okno · 3 h')).toBeVisible();
  });

  it('shows a general error for an unexpected failure', async () => {
    serve(() => apiError(500, 'INTERNAL_ERROR'));

    renderAppAt('/window');

    expect(await screen.findByRole('alert')).toHaveTextContent('Nie udało się wczytać prognozy');
  });

  it('tells that the forecast is old when the API serves it from its cache', async () => {
    serve((hours) => answerFor(hours, { stale: true }));

    await renderWindow();

    expect(
      screen.getByText(
        'Carbon Intensity API chwilowo nie odpowiada. Pokazujemy ostatnią pobraną prognozę: z 9 grudnia, 13:40 czasu UK.',
      ),
    ).toBeVisible();
  });

  it('shows that the window is loading', async () => {
    server.use(
      http.get(apiUrl('/api/energy/best-window'), async () => {
        await delay('infinite');
        return answerFor(3);
      }),
    );
    renderAppAt('/window');

    expect(await screen.findByRole('status')).toHaveTextContent('Szukamy najczystszego okna…');
  });

  it('leaves a lost connection to the connection banner', async () => {
    serve(() => HttpResponse.error());

    renderAppAt('/window');

    expect(await screen.findByText('Nie możemy połączyć się z serwerem')).toBeVisible();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('speaks English when the interface does', async () => {
    await i18n.changeLanguage('en');

    renderAppAt('/window');

    expect(await screen.findByText('Cleanest window · 3 h')).toBeVisible();
    expect(screen.getByText('UK time (GMT)')).toBeVisible();
    expect(screen.getByRole('group', { name: 'How many hours of charging?' })).toBeVisible();
  });

  describe('charging right away', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      // The design's moment: the forecast starts at the next half-hour, 14:00.
      vi.setSystemTime(new Date('2026-12-09T13:40:00Z'));
    });

    it('sets charging at once against the cleanest window', async () => {
      await renderWindow();

      const term = await screen.findByText('Ładowanie od razu (14:00–17:00)');
      expect(term.nextElementSibling).toHaveTextContent('50,7%');
      expect(screen.getByText('W najlepszym oknie').nextElementSibling).toHaveTextContent('79,2%');
      // 79.17 − 50.7
      expect(resultCard()).toHaveTextContent('czystej energii+28,5 pp vs od razu');
    });

    it('follows the hours picked', async () => {
      const { user } = await renderWindow();
      await screen.findByText('Ładowanie od razu (14:00–17:00)');

      await user.click(hoursButton(1));

      expect(await screen.findByText('Ładowanie od razu (14:00–15:00)')).toBeVisible();
      expect(resultCard()).toHaveTextContent('+27,9 pp vs od razu');
    });

    it('leaves the comparison out when the forecast does not start right away', async () => {
      vi.setSystemTime(new Date('2026-12-09T15:10:00Z'));

      await renderWindow();
      await screen.findByRole('img', { name: /^Udział czystej energii/ });

      expect(screen.queryByText(/^Ładowanie od razu/)).not.toBeInTheDocument();
      expect(resultCard()).not.toHaveTextContent('vs od razu');
    });
  });

  describe('clean energy over the next 48 hours', () => {
    const chart = () =>
      screen.findByRole('img', { name: /^Udział czystej energii w kolejnych 48 godzinach/ });

    it('charts every half-hour of the forecast with the picked window highlighted', async () => {
      await renderWindow();

      expect(
        screen.getByRole('heading', { name: 'Czysta energia w kolejnych 48 h' }),
      ).toBeVisible();
      expect(await chart()).toHaveAccessibleName(
        'Udział czystej energii w kolejnych 48 godzinach, co 30 minut: od 45% do 81%. ' +
          'Wybrane okno: czwartek, 10 grudnia, 03:00–06:00 czasu UK.',
      );
      expect(within(await chart()).getByText('03:00–06:00')).toBeVisible();
      expect(within(await chart()).getByText('śr., 9.12 · od 14:00')).toBeVisible();
      expect(within(await chart()).getByText('czw., 10.12 · 00:00–24:00')).toBeVisible();
      expect(within(await chart()).getByText('pt., 11.12 · do 13:30')).toBeVisible();
    });

    it('moves the highlight to the window of the hours picked', async () => {
      const { user } = await renderWindow();

      await user.click(hoursButton(5));

      await vi.waitFor(async () =>
        expect(within(await chart()).getByText('02:00–07:00')).toBeVisible(),
      );
    });

    it('leaves the chart out when the forecast cannot be loaded', async () => {
      let asked = false;
      server.use(
        http.get(apiUrl('/api/energy/slots'), () => {
          asked = true;
          return apiError(503, 'UPSTREAM_UNAVAILABLE');
        }),
      );
      await renderWindow();

      await vi.waitFor(() => expect(asked).toBe(true));
      await vi.waitFor(() =>
        expect(
          screen.queryByRole('heading', { name: 'Czysta energia w kolejnych 48 h' }),
        ).not.toBeInTheDocument(),
      );
    });
  });
});
