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
          <PagePlaceholder title="nav.mix">
            <HealthStatus />
          </PagePlaceholder>
        ),
      },
      { path: 'window', element: <PagePlaceholder title="nav.window" /> },
      { path: 'reservations', element: <PagePlaceholder title="nav.reservations" /> },
      { path: 'reservations/new', element: <PagePlaceholder title="nav.newReservation" /> },
      { path: 'account', element: <PagePlaceholder title="nav.account" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // A full screen of its own in the design, without the app's header.
    path: 'login',
    element: (
      <main className="p-8">
        <PagePlaceholder title="pages.login" />
      </main>
    ),
  },
];
