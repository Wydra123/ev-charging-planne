import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { createQueryClient } from '@/app/query-client';
import { pageLoaders, routes } from '@/app/routes';

// The app loads some pages on demand (D-166). Loading them with the test file keeps that time out
// of each test's limits; lazy() then finds them ready.
await Promise.all(Object.values(pageLoaders).map((load) => load()));

/**
 * Renders with a fresh query client per test: the app's own (it forgets an ended session), but
 * without retries, so error states appear at once.
 */
export function renderWithProviders(ui: ReactElement): RenderResult & { queryClient: QueryClient } {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false } });
  return {
    queryClient,
    ...render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>),
  };
}

/**
 * Renders the app's routes in memory. Entries are the browser history; the last one is open, so
 * `renderAppAt('/', '/window')` can go back to `/`.
 */
export function renderAppAt(...entries: [string, ...string[]]): RenderResult & {
  queryClient: QueryClient;
  router: ReturnType<typeof createMemoryRouter>;
  user: UserEvent;
} {
  const router = createMemoryRouter(routes, {
    initialEntries: entries,
    initialIndex: entries.length - 1,
  });
  const user = userEvent.setup();
  return { router, user, ...renderWithProviders(<RouterProvider router={router} />) };
}
