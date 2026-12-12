import type { RouteObject } from 'react-router';

import { LoginPage } from '@/features/account/login/login-page';
import { RequireSession } from '@/features/account/require-session';
import { SessionCard } from '@/features/account/session-card';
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
      {
        // Reservations and the account need a session (D-143); the mix and the window do not.
        element: <RequireSession />,
        children: [
          { path: 'reservations', element: <PagePlaceholder title="nav.reservations" /> },
          { path: 'reservations/new', element: <PagePlaceholder title="nav.newReservation" /> },
          {
            path: 'account',
            element: (
              // The design's „Sesja” card; the rest of the screen comes in T5.12a.
              <PagePlaceholder title="nav.account">
                <SessionCard />
              </PagePlaceholder>
            ),
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // A full screen of its own in the design, without the app's header.
  { path: 'login', element: <LoginPage /> },
];
