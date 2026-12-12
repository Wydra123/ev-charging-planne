import { Outlet, ScrollRestoration } from 'react-router';

import { ConnectionBanner } from '../connection/connection-banner';
import { AppHeader } from './app-header';

/** Every page but /login, which has a full screen of its own in the design. */
export function AppLayout() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-[1200px] px-8 pt-11 pb-16">
        <ConnectionBanner className="mb-8" />
        <Outlet />
      </main>
      {/* A new page starts at the top; back and forward restore where the user was. */}
      <ScrollRestoration />
    </>
  );
}
