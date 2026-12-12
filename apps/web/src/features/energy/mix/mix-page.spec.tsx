import type { DayMix, EnergyMixResponse } from '@ev/shared';
import { act, fireEvent, screen, within } from '@testing-library/react';
import i18n from 'i18next';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MIX } from '@/test/energy-mix';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

import { ENERGY_MIX_QUERY_KEY } from '../use-energy-mix';

const [TODAY, TOMORROW, DAY_AFTER] = MIX.days as [DayMix, DayMix, DayMix];

const NO_DATA = (date: string): DayMix => ({
  date,
  fuels: {},
  cleanShare: null,
  slotsAvailable: 0,
  slotsExpected: 48,
  isComplete: false,
  slots: [],
});

function serveMix(mix: Partial<EnergyMixResponse>): void {
  server.use(http.get(apiUrl('/api/energy/mix'), () => HttpResponse.json({ ...MIX, ...mix })));
}

function serveError(status: number, code: string): void {
  server.use(
    http.get(apiUrl('/api/energy/mix'), () =>
      HttpResponse.json({ error: { code, message: 'Failed.' } }, { status }),
    ),
  );
}

async function renderMix() {
  const view = renderAppAt('/');
  await screen.findByRole('tablist', { name: 'Wybierz dzień' });
  return view;
}

function dayTab(name: 'Dziś' | 'Jutro' | 'Pojutrze'): HTMLElement {
  return screen.getByRole('tab', { name: new RegExp(`^${name}`) });
}

/** The panel of the chosen day; the others are hidden from screen readers and the keyboard. */
function shownPanel(): HTMLElement {
  return screen.getByRole('tabpanel');
}

function cleanestBanner(): HTMLElement {
  return screen.getByRole('region', { name: 'Najczystszy dzień' });
}

function intradayChart(): HTMLElement {
  return within(shownPanel()).getByRole('img', { name: /^Wykres słupkowy/ });
}

function summary(): HTMLElement {
  return screen.getByRole('region', { name: 'Podsumowanie 3 dni' });
}

function sharesTable(): HTMLElement {
  return screen.getByRole('table', { name: 'Średni udział źródeł (%)' });
}

/** The values of a table row, e.g. the shares of wind on the three days. */
function rowValues(name: RegExp): (string | null)[] {
  return within(within(sharesTable()).getByRole('row', { name }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
}

describe('MixPage', () => {
  // The moment the forecast of the design was fetched: 13:40 UK time on its first day. Only the
  // date is fake, so timers of user-event and MSW keep running.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(MIX.generatedAt);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows today first among the three days, each with its clean share', async () => {
    await renderMix();

    expect(dayTab('Dziś')).toHaveAttribute('aria-selected', 'true');
    expect(dayTab('Dziś')).toHaveTextContent('środa, 9 grudnia59,4%');
    expect(dayTab('Jutro')).toHaveTextContent('czwartek, 10 grudnia66,7%');
    expect(dayTab('Pojutrze')).toHaveTextContent('piątek, 11 grudnia56,3%');
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    expect(within(shownPanel()).getByRole('heading', { level: 2 })).toHaveTextContent(
      'Dziś · śr., 9.12',
    );
    expect(within(shownPanel()).getByText('59,4%', { selector: 'p' })).toBeVisible();
  });

  it('draws the day as a donut and lists its fuels, clean ones apart', async () => {
    await renderMix();
    const panel = shownPanel();

    expect(
      within(panel).getByRole('img', {
        name: 'Wykres kołowy: 59,4% czystej energii, wiatr 40,4%',
      }),
    ).toBeVisible();
    const [clean, other] = within(panel).getAllByRole('list');
    expect(
      within(panel).getByRole('heading', { name: 'Czyste źródła' }).parentElement,
    ).toHaveTextContent('59,4%');
    expect(
      within(panel).getByRole('heading', { name: 'Pozostałe' }).parentElement,
    ).toHaveTextContent('40,6%');
    expect(
      within(clean as HTMLElement)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Wiatr40,4%', 'Atom11,4%', 'Biomasa6,6%', 'Woda0,3%', 'Słońce0,8%']);
    expect(
      within(other as HTMLElement)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Gaz38,2%', 'Import2,0%', 'Inne0,4%', 'Węgiel0,0%']);
  });

  describe('the intraday chart', () => {
    it('has a bar per half-hour of the day and names the cleanest one in UK time', async () => {
      await renderMix();

      expect(intradayChart()).toHaveAccessibleName(
        'Wykres słupkowy: udział czystej energii w każdej półgodzinie dnia, najczyściej ok. 04:30 (79,9%)',
      );
      expect(intradayChart().children).toHaveLength(48);
      expect(
        within(shownPanel()).getByRole('heading', { name: 'W ciągu dnia' }).parentElement,
      ).toHaveTextContent('Najczyściej ok. 04:30 · 79,9%');
    });

    it('marks the current time on today only', async () => {
      const { user } = await renderMix();

      expect(within(shownPanel()).getByText('teraz')).toBeVisible();

      await user.click(dayTab('Jutro'));

      expect(within(shownPanel()).queryByText('teraz')).not.toBeInTheDocument();
    });

    it('says when the forecast of a partial day ends, keeping a bar for every half-hour', async () => {
      const { user } = await renderMix();

      await user.click(dayTab('Pojutrze'));

      expect(within(shownPanel()).getByText('brak prognozy po 15:00')).toBeVisible();
      expect(intradayChart().children).toHaveLength(48);
    });

    it('says nothing about the end of the forecast on a full day', async () => {
      await renderMix();

      expect(within(shownPanel()).queryByText(/brak prognozy/)).not.toBeInTheDocument();
    });
  });

  describe('the three-day summary', () => {
    it('gives each day its clean share and shows the one picked in the card above', async () => {
      const { user } = await renderMix();
      const rows = within(summary()).getAllByRole('button');

      expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
        'Dziś, śr., 9.12: 59,4% czystej energii',
        'Jutro, czw., 10.12: 66,7% czystej energii',
        'Pojutrze, pt., 11.12: 56,3% czystej energii',
      ]);
      expect(rows[0]).toHaveAttribute('aria-pressed', 'true');

      await user.click(within(summary()).getByRole('button', { name: /^Pojutrze/ }));

      expect(dayTab('Pojutrze')).toHaveAttribute('aria-selected', 'true');
      expect(within(summary()).getByRole('button', { name: /^Pojutrze/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(within(summary()).getByRole('button', { name: /^Dziś/ })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });

    it('follows the day picked in the card', async () => {
      const { user } = await renderMix();

      await user.click(dayTab('Jutro'));

      expect(within(summary()).getByRole('button', { name: /^Jutro/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
  });

  describe('the table of average shares', () => {
    it('gives every fuel per day, with the clean share at the bottom', async () => {
      await renderMix();

      expect(
        within(sharesTable())
          .getAllByRole('columnheader')
          .map((header) => header.textContent),
      ).toEqual(['Źródło', 'Dziś 9.12', 'Jutro 10.12 (najczystszy dzień)', 'Pojutrze 11.12*']);
      expect(
        within(sharesTable())
          .getAllByRole('rowheader')
          .map((header) => header.textContent),
      ).toEqual([
        'Wiatr',
        'Atom',
        'Biomasa',
        'Woda',
        'Słońce',
        'Gaz',
        'Import',
        'Inne',
        'Węgiel',
        'Czysta energia',
      ]);
      expect(rowValues(/^Wiatr/)).toEqual(['40,4', '50,7', '36,2']);
      expect(rowValues(/^Woda/)).toEqual(['0,3', '0,0', '0,0']);
      expect(rowValues(/^Czysta energia/)).toEqual(['59,4', '66,7', '56,3']);
    });

    it('says under the table until when the forecast of a partial day reaches', async () => {
      await renderMix();

      expect(
        screen.getByText(
          '* Pojutrze: prognoza sięga tylko do 15:00 (30 z 48 półgodzinnych slotów) — średnia z dostępnych danych.',
        ),
      ).toBeVisible();
    });

    it('gives only the number of half-hours when the forecast has gaps inside the day', async () => {
      serveMix({
        days: [
          TODAY,
          TOMORROW,
          { ...DAY_AFTER, slotsAvailable: 29, slots: DAY_AFTER.slots.slice(1) },
        ],
      });

      await renderMix();

      expect(
        screen.getByText(
          '* Pojutrze: prognoza obejmuje 29 z 48 półgodzinnych slotów — średnia z dostępnych danych.',
        ),
      ).toBeVisible();
    });

    it('shows dashes for a day without data, without a note', async () => {
      serveMix({ days: [TODAY, TOMORROW, NO_DATA(DAY_AFTER.date)] });

      await renderMix();

      expect(rowValues(/^Wiatr/)).toEqual(['40,4', '50,7', '—']);
      expect(rowValues(/^Czysta energia/)).toEqual(['59,4', '66,7', '—']);
      expect(screen.queryByText(/^\* /)).not.toBeInTheDocument();
    });
  });

  describe('the cleanest day', () => {
    it('is marked in its tab only', async () => {
      await renderMix();

      expect(within(dayTab('Jutro')).getByRole('img', { name: 'najczystszy dzień' })).toBeVisible();
      expect(within(dayTab('Dziś')).queryByRole('img')).not.toBeInTheDocument();
      expect(within(dayTab('Pojutrze')).queryByRole('img')).not.toBeInTheDocument();
    });

    it('is named in the banner, which shows it on request', async () => {
      const { user } = await renderMix();

      expect(cleanestBanner()).toHaveTextContent(
        'Jutro, czwartek 10 grudnia — 66,7% energii z czystych źródeł',
      );
      expect(within(shownPanel()).queryByText('Najczystszy z 3 dni')).not.toBeInTheDocument();

      await user.click(within(cleanestBanner()).getByRole('button', { name: 'Pokaż ten dzień' }));

      expect(dayTab('Jutro')).toHaveAttribute('aria-selected', 'true');
      expect(within(shownPanel()).getByText('Najczystszy z 3 dni')).toBeVisible();
    });

    it('comes with a warning when part of its forecast is missing', async () => {
      serveMix({ cleanestDate: DAY_AFTER.date });

      await renderMix();

      expect(cleanestBanner()).toHaveTextContent('Pojutrze, piątek 11 grudnia — 56,3%');
      expect(cleanestBanner()).toHaveTextContent(
        'Prognoza na ten dzień obejmuje 30 z 48 półgodzinnych slotów',
      );
    });

    it('comes without a warning when its forecast is complete', async () => {
      await renderMix();

      expect(cleanestBanner()).not.toHaveTextContent('półgodzinnych slotów');
    });

    it('is not announced when no day has data', async () => {
      serveMix({
        cleanestDate: null,
        days: [NO_DATA(TODAY.date), NO_DATA(TOMORROW.date), NO_DATA(DAY_AFTER.date)],
      });

      await renderMix();

      expect(screen.queryByRole('region', { name: 'Najczystszy dzień' })).not.toBeInTheDocument();
    });
  });

  describe('the incomplete-data badge', () => {
    it('shows on a day the forecast covers in part, with the slots it has', async () => {
      const { user } = await renderMix();

      await user.click(dayTab('Pojutrze'));

      expect(within(shownPanel()).getByText('Niepełne dane')).toBeVisible();
      expect(within(shownPanel()).getByText('30 z 48 slotów · niepełny dzień')).toBeVisible();
    });

    it('does not show on a full day', async () => {
      await renderMix();

      expect(within(shownPanel()).queryByText('Niepełne dane')).not.toBeInTheDocument();
      expect(within(shownPanel()).getByText('48 z 48 slotów · pełny dzień')).toBeVisible();
    });
  });

  it('shows a day without data with a dash instead of a share', async () => {
    serveMix({ days: [TODAY, TOMORROW, NO_DATA(DAY_AFTER.date)] });
    const { user } = await renderMix();

    expect(dayTab('Pojutrze')).toHaveTextContent('piątek, 11 grudnia—');
    await user.click(dayTab('Pojutrze'));

    const panel = shownPanel();
    expect(within(panel).getByRole('img', { name: 'Wykres kołowy: brak danych' })).toBeVisible();
    expect(within(panel).getByText('brak danych')).toBeVisible();
    expect(
      within(panel).getByText('Carbon Intensity API nie ma jeszcze prognozy na ten dzień.'),
    ).toBeVisible();
    expect(within(panel).queryByRole('list')).not.toBeInTheDocument();
    expect(within(panel).queryByRole('heading', { name: 'W ciągu dnia' })).not.toBeInTheDocument();
  });

  it('moves between days with the arrows, which stop at both ends', async () => {
    const { user } = await renderMix();
    const previous = screen.getByRole('button', { name: 'Poprzedni dzień' });
    const next = screen.getByRole('button', { name: 'Następny dzień' });

    expect(previous).toHaveAttribute('aria-disabled', 'true');
    await user.click(next);
    await user.click(next);

    expect(dayTab('Pojutrze')).toHaveAttribute('aria-selected', 'true');
    expect(next).toHaveAttribute('aria-disabled', 'true');
    await user.click(next);
    expect(dayTab('Pojutrze')).toHaveAttribute('aria-selected', 'true');

    await user.click(previous);
    expect(dayTab('Jutro')).toHaveAttribute('aria-selected', 'true');
  });

  it('switches the day with a swipe, but not with a small slip of the finger', async () => {
    await renderMix();
    // The track around the panels takes the swipe, as in the design.
    const track = shownPanel().parentElement?.parentElement as HTMLElement;

    fireEvent.pointerDown(track, { clientX: 300 });
    fireEvent.pointerUp(track, { clientX: 270 });
    expect(dayTab('Dziś')).toHaveAttribute('aria-selected', 'true');

    fireEvent.pointerDown(track, { clientX: 300 });
    fireEvent.pointerUp(track, { clientX: 200 });
    expect(dayTab('Jutro')).toHaveAttribute('aria-selected', 'true');

    fireEvent.pointerDown(track, { clientX: 200 });
    fireEvent.pointerUp(track, { clientX: 300 });
    expect(dayTab('Dziś')).toHaveAttribute('aria-selected', 'true');
  });

  it('stays on the first day when swiped back past it', async () => {
    await renderMix();
    const track = shownPanel().parentElement?.parentElement as HTMLElement;

    fireEvent.pointerDown(track, { clientX: 200 });
    fireEvent.pointerUp(track, { clientX: 300 });

    expect(dayTab('Dziś')).toHaveAttribute('aria-selected', 'true');
    expect(shownPanel()).toBeVisible();
  });

  it('says when the data was fetched, in UK time', async () => {
    await renderMix();

    expect(screen.getByText(/dane z 13:40 czasu UK/)).toBeVisible();
    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      'Dane: Carbon Intensity API (National Grid ESO), interwały 30-minutoweGodziny w czasie UK (GMT)',
    );
  });

  it('tells that the forecast is old when the API serves it from its cache', async () => {
    serveMix({ stale: true });

    await renderMix();

    expect(
      screen.getByText(
        'Carbon Intensity API chwilowo nie odpowiada. Pokazujemy ostatnią pobraną prognozę: z 9 grudnia, 13:40 czasu UK.',
      ),
    ).toBeVisible();
  });

  it('says nothing about the age of a fresh forecast', async () => {
    await renderMix();

    expect(screen.queryByText(/chwilowo nie odpowiada/)).not.toBeInTheDocument();
  });

  it('links to the charging window', async () => {
    const { user, router } = await renderMix();

    await user.click(screen.getByRole('link', { name: 'Znajdź okno ładowania' }));

    expect(router.state.location.pathname).toBe('/window');
  });

  it('keeps the forecast on screen when a later refresh fails', async () => {
    const { queryClient } = await renderMix();
    serveError(500, 'INTERNAL_ERROR');

    await act(() => queryClient.refetchQueries({ queryKey: ENERGY_MIX_QUERY_KEY }));

    expect(queryClient.getQueryState(ENERGY_MIX_QUERY_KEY)?.status).toBe('error');
    expect(screen.getByRole('tablist', { name: 'Wybierz dzień' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows that the forecast is loading', async () => {
    server.use(
      http.get(apiUrl('/api/energy/mix'), async () => {
        await delay('infinite');
        return HttpResponse.json(MIX);
      }),
    );

    renderAppAt('/');

    expect(await screen.findByRole('status')).toHaveTextContent('Wczytywanie prognozy…');
  });

  it('explains an outage of Carbon Intensity API and loads the forecast on a new try', async () => {
    serveError(503, 'UPSTREAM_UNAVAILABLE');
    const { user } = renderAppAt('/');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Prognoza jest chwilowo niedostępnaCarbon Intensity API nie odpowiada',
    );
    serveMix({});
    await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await screen.findByRole('tablist', { name: 'Wybierz dzień' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a general error for an unexpected failure', async () => {
    serveError(500, 'INTERNAL_ERROR');

    renderAppAt('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('Nie udało się wczytać prognozy');
  });

  it('leaves a lost connection to the connection banner', async () => {
    server.use(http.get(apiUrl('/api/energy/mix'), () => HttpResponse.error()));

    renderAppAt('/');

    expect(await screen.findByText('Nie możemy połączyć się z serwerem')).toBeVisible();
    expect(screen.queryByText('Nie udało się wczytać prognozy')).not.toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('speaks English when the interface does', async () => {
    await i18n.changeLanguage('en');

    renderAppAt('/');

    expect(await screen.findByRole('region', { name: 'Cleanest day' })).toHaveTextContent(
      'Tomorrow, Thursday 10 December — 66.7% of energy from clean sources',
    );
    expect(screen.getByRole('tab', { name: /^Today/ })).toHaveTextContent('Wednesday 9 December');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Cleanest around 04:30 · 79.9%');
    expect(screen.getByRole('table', { name: 'Average share of sources (%)' })).toBeVisible();
  });
});
