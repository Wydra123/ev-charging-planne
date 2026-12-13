import { lazy } from 'react';
import type { RouteObject } from 'react-router';

import { RequireSession } from '@/features/account/require-session';
import { AdminLayout } from '@/features/admin/admin-layout';
import { RequireAdmin } from '@/features/admin/require-admin';
import { DataSourceFooter } from '@/features/energy/mix/data-source-footer';

import { AppLayout, type PageHandle } from './layout/app-layout';
import { NotFoundPage } from './not-found-page';

/**
 * Screens with code of their own (forms, charts, later maps) load it on their first visit (D-166),
 * so opening one page does not download all of them. Small pages stay in the main bundle.
 */
export const pageLoaders = {
  mix: () => import('@/features/energy/mix/mix-page'),
  window: () => import('@/features/energy/window/window-page'),
  login: () => import('@/features/account/login/login-page'),
  newReservation: () => import('@/features/reservations/new-reservation-page'),
  reservations: () => import('@/features/reservations/reservations-page'),
  reservationConfirmed: () => import('@/features/reservations/reservation-confirmed-page'),
  checkIn: () => import('@/features/reservations/check-in-page'),
  chargerScreen: () => import('@/features/reservations/charger-screen-page'),
  account: () => import('@/features/account/account-page'),
  adminOverview: () => import('@/features/admin/admin-overview-page'),
  adminReservations: () => import('@/features/admin/admin-reservations-page'),
  adminUsers: () => import('@/features/admin/admin-users-page'),
};

const MixPage = lazy(() => pageLoaders.mix().then((module) => ({ default: module.MixPage })));
const WindowPage = lazy(() =>
  pageLoaders.window().then((module) => ({ default: module.WindowPage })),
);
const LoginPage = lazy(() => pageLoaders.login().then((module) => ({ default: module.LoginPage })));
const NewReservationPage = lazy(() =>
  pageLoaders.newReservation().then((module) => ({ default: module.NewReservationPage })),
);
const ReservationsPage = lazy(() =>
  pageLoaders.reservations().then((module) => ({ default: module.ReservationsPage })),
);
const ReservationConfirmedPage = lazy(() =>
  pageLoaders
    .reservationConfirmed()
    .then((module) => ({ default: module.ReservationConfirmedPage })),
);
const CheckInPage = lazy(() =>
  pageLoaders.checkIn().then((module) => ({ default: module.CheckInPage })),
);
const ChargerScreenPage = lazy(() =>
  pageLoaders.chargerScreen().then((module) => ({ default: module.ChargerScreenPage })),
);
const AccountPage = lazy(() =>
  pageLoaders.account().then((module) => ({ default: module.AccountPage })),
);
const AdminOverviewPage = lazy(() =>
  pageLoaders.adminOverview().then((module) => ({ default: module.AdminOverviewPage })),
);
const AdminReservationsPage = lazy(() =>
  pageLoaders.adminReservations().then((module) => ({ default: module.AdminReservationsPage })),
);
const AdminUsersPage = lazy(() =>
  pageLoaders.adminUsers().then((module) => ({ default: module.AdminUsersPage })),
);

/** All pages of the app. Exported apart from the router, so tests render them in memory. */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <MixPage />,
        handle: { footer: <DataSourceFooter /> } satisfies PageHandle,
      },
      { path: 'window', element: <WindowPage /> },
      {
        // Reservations and the account need a session (D-143); the mix and the window do not.
        element: <RequireSession />,
        children: [
          { path: 'reservations', element: <ReservationsPage /> },
          { path: 'reservations/new', element: <NewReservationPage /> },
          { path: 'reservations/:id/confirmed', element: <ReservationConfirmedPage /> },
          { path: 'reservations/:id/check-in', element: <CheckInPage /> },
          { path: 'account', element: <AccountPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // A full screen of its own in the design, without the app's header.
  // No Suspense of its own: there is no layout to keep on screen, so React waits for the page.
  { path: 'login', element: <LoginPage /> },
  // The charger's screen for the demo (D-199): public, without the header, like the one on site.
  { path: 'chargers/:id/screen', element: <ChargerScreenPage /> },
  // The admin panel (D-148): a frame of its own in the design, with a sidebar instead of the header.
  {
    path: 'admin',
    element: <RequireAdmin />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminOverviewPage /> },
          { path: 'reservations', element: <AdminReservationsPage /> },
          { path: 'users', element: <AdminUsersPage /> },
        ],
      },
    ],
  },
];
