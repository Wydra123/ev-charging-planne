import { isValidElement, type ReactElement, Suspense, useRef } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const main = useRef<HTMLElement>(null);
  const footer = useMatches()
    .map((match) => footerOf(match.handle))
    .find(Boolean);

  return (
    <>
      {/* Not in the design: hidden until focused, it lets a keyboard skip the navigation. */}
      <a
        href="#main"
        // Moves the focus itself: following the fragment alone does not do it everywhere.
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
        className="sr-only z-60 rounded-lg bg-sel-bg px-4 py-3 font-semibold text-sel-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('app.skipToContent')}
      </a>
      <AppHeader />
      {/* tabIndex -1: the skip link can put the focus here. */}
      <main
        ref={main}
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-page px-8 pt-11 pb-16 outline-none"
      >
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
