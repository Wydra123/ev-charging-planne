import type { RouteObject } from 'react-router';

import { HealthStatus } from '@/features/health/health-status';

import { AppLayout } from './layout/app-layout';
import { NotFoundPage } from './not-found-page';
import { PagePlaceholder } from './page-placeholder';

/** All pages of the app. Exported apart from the router, so tests render them in memory. */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: (
          // The health line stays until T5.6: docs/DEPLOYMENT.md checks a deployment with it.
          <PagePlaceholder title="Miks energii">
            <HealthStatus />
          </PagePlaceholder>
        ),
      },
      { path: 'window', element: <PagePlaceholder title="Okno ładowania" /> },
      { path: 'reservations', element: <PagePlaceholder title="Moje rezerwacje" /> },
      { path: 'reservations/new', element: <PagePlaceholder title="Rezerwacja" /> },
      { path: 'account', element: <PagePlaceholder title="Moje konto" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // A full screen of its own in the design, without the app's header.
    path: 'login',
    element: (
      <main className="p-8">
        <PagePlaceholder title="Zaloguj się" />
      </main>
    ),
  },
];
