import { isValidElement, type ReactElement, Suspense } from 'react';
import { Outlet, ScrollRestoration, useMatches } from 'react-router';

import { Toaster } from '@/shared/ui/toaster';

import { ConnectionBanner } from '../connection/connection-banner';
import { AppHeader } from './app-header';

/** What a route may put in its `handle` for the layout. */
export interface PageHandle {
  /** A footer under the page, full width like the header; in the design only the mix has one. */
  footer?: ReactElement;
}

function footerOf(handle: unknown): ReactElement | undefined {
  return typeof handle === 'object' &&
    handle !== null &&
    'footer' in handle &&
    isValidElement(handle.footer)
    ? handle.footer
    : undefined;
}

/** Every page but /login, which has a full screen of its own in the design. */
export function AppLayout() {
  const footer = useMatches()
    .map((match) => footerOf(match.handle))
    .find(Boolean);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-page px-8 pt-11 pb-16">
        <ConnectionBanner className="mb-8" />
        {/* A page's own code loads on its first visit (D-166); the header stays meanwhile. */}
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </main>
      {footer}
      <Toaster />
      {/* A new page starts at the top; back and forward restore where the user was. */}
      <ScrollRestoration />
    </>
  );
}
