import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { ME_QUERY_KEY, useMe } from '@/features/account/use-me';
import { ENERGY_MIX_QUERY_KEY, useEnergyMix } from '@/features/energy/use-energy-mix';
import { MIX } from '@/test/energy-mix';

import { apiUrl, server } from '../../test/msw-server';
import { renderAppAt } from '../../test/render';
import { createQueryClient } from '../query-client';
import { ConnectionBanner } from './connection-banner';

const TITLE = 'Nie możemy połączyć się z serwerem';

/** Stand-ins for screens: each keeps one query on screen. */
function MixScreen() {
  useEnergyMix();
  return null;
}
function AccountScreen() {
  useMe();
  return null;
}

function Page({
  show = 'mix',
  banner = true,
}: {
  show?: 'mix' | 'account' | 'none';
  banner?: boolean;
}) {
  return (
    <>
      {banner && <ConnectionBanner />}
      {show === 'mix' && <MixScreen />}
      {show === 'account' && <AccountScreen />}
    </>
  );
}

/** Without retries unless a client is given, so a failed try is final at once. */
function renderPage(
  page = <Page />,
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  const user = userEvent.setup();
  const view = render(<QueryClientProvider client={queryClient}>{page}</QueryClientProvider>);
  const rerender = (next: typeof page) =>
    view.rerender(<QueryClientProvider client={queryClient}>{next}</QueryClientProvider>);
  return { ...view, rerender, user, queryClient };
}

function apiIsDown(): void {
  server.use(http.get(apiUrl('/api/energy/mix'), () => HttpResponse.error()));
}

afterEach(() => {
  onlineManager.setOnline(true);
});

describe('ConnectionBanner', () => {
  it('shows a banner with a way to try again when the API does not answer', async () => {
    apiIsDown();

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(TITLE);
    expect(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeEnabled();
  });

  it('shows the banner when the proxy answers with its own 502 page', async () => {
    server.use(
      http.get(
        apiUrl('/api/energy/mix'),
        () =>
          new HttpResponse('<html><body>Bad Gateway</body></html>', {
            status: 502,
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    );

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(TITLE);
  });

  it('stays hidden while the API answers', async () => {
    server.use(http.get(apiUrl('/api/energy/mix'), () => HttpResponse.json(MIX)));

    const { queryClient } = renderPage();

    await waitFor(() =>
      expect(queryClient.getQueryState(ENERGY_MIX_QUERY_KEY)?.status).toBe('success'),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('stays hidden for a guest, whom the API answers with 401', async () => {
    server.use(
      http.get(apiUrl('/api/me'), () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } },
          { status: 401 },
        ),
      ),
    );

    const { queryClient } = renderPage(<Page show="account" />);

    await waitFor(() => expect(queryClient.getQueryState(ME_QUERY_KEY)?.status).toBe('success'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it("leaves the API's own 503 to the screen", async () => {
    server.use(
      http.get(apiUrl('/api/energy/mix'), () =>
        HttpResponse.json(
          { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Grid data is unavailable.' } },
          { status: 503 },
        ),
      ),
    );

    const { queryClient } = renderPage();

    await waitFor(() =>
      expect(queryClient.getQueryState(ENERGY_MIX_QUERY_KEY)?.status).toBe('error'),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the banner after the first failed try, while the app keeps retrying', async () => {
    let requests = 0;
    server.use(
      http.get(apiUrl('/api/energy/mix'), () => {
        requests += 1;
        return HttpResponse.error();
      }),
    );

    // The app's own client: it retries a lost connection, the next try after a second.
    renderPage(<Page />, createQueryClient());

    expect(await screen.findByRole('alert')).toHaveTextContent(TITLE);
    expect(requests).toBe(1);
    expect(screen.getByRole('button', { name: 'Łączenie…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('tries again on demand and hides the banner once the API answers', async () => {
    apiIsDown();
    const { user } = renderPage();
    const retry = await screen.findByRole('button', { name: 'Spróbuj ponownie' });
    const answer = Promise.withResolvers<void>();
    server.use(
      http.get(apiUrl('/api/energy/mix'), async () => {
        await answer.promise;
        return HttpResponse.json(MIX);
      }),
    );

    await user.click(retry);

    const button = await screen.findByRole('button', { name: 'Łączenie…' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    // The focus stays with the person who clicked.
    expect(button).toHaveFocus();
    answer.resolve();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('shows the banner while the browser is offline and hides it when it is back', async () => {
    let requests = 0;
    server.use(
      http.get(apiUrl('/api/energy/mix'), () => {
        requests += 1;
        return HttpResponse.json(MIX);
      }),
    );
    onlineManager.setOnline(false);

    renderPage();

    // Offline, TanStack Query holds the request back instead of sending it.
    expect(await screen.findByRole('alert')).toHaveTextContent(TITLE);
    expect(requests).toBe(0);

    act(() => onlineManager.setOnline(true));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(requests).toBe(1);
  });

  it('ignores a failed query that nothing on screen uses any more', async () => {
    apiIsDown();
    const { rerender } = renderPage();
    await screen.findByRole('alert');

    rerender(<Page show="none" />);

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('shows a failure from before the banner was on screen, e.g. back from /login', async () => {
    apiIsDown();
    const { rerender, queryClient } = renderPage(<Page banner={false} />);
    await waitFor(() =>
      expect(queryClient.getQueryState(ENERGY_MIX_QUERY_KEY)?.status).toBe('error'),
    );

    rerender(<Page />);

    expect(await screen.findByRole('alert')).toHaveTextContent(TITLE);
  });

  it('appears at the top of every page in the layout', async () => {
    apiIsDown();

    renderAppAt('/');

    const main = screen.getByRole('main');
    const banner = await within(main).findByRole('alert');
    expect(banner).toHaveTextContent(TITLE);
    expect(main.firstElementChild).toContainElement(banner);
  });
});
