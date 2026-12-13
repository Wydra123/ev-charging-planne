import { isValidElement, type ReactElement, Suspense, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration, useMatches } from 'react-router';

import { Toaster } from '@/shared/ui/toaster';

import { ConnectionBanner } from '../connection/connection-banner';
import { AppHeader } from './app-header';

export interface PageHandle {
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

export function AppLayout() {
  const { t } = useTranslation();
  const main = useRef<HTMLElement>(null);
  const footer = useMatches()
    .map((match) => footerOf(match.handle))
    .find(Boolean);

  return (
    <>
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
        className="sr-only z-60 rounded-lg bg-sel-bg px-4 py-3 font-semibold text-sel-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('app.skipToContent')}
      </a>
      <AppHeader />
      <main
        ref={main}
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-page px-8 pt-11 pb-16 outline-none"
      >
        <ConnectionBanner className="mb-8" />
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </main>
      {footer}
      <Toaster />
      <ScrollRestoration />
    </>
  );
}
