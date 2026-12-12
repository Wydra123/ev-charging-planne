import { useTranslation } from 'react-i18next';
import { Link, Navigate, useSearchParams } from 'react-router';

import { ConnectionBanner } from '@/app/connection/connection-banner';
import { LanguageSwitch } from '@/app/layout/language-switch';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { safeNextPath } from '../next-path';
import { useMe } from '../use-me';
import { AuthCard } from './auth-card';
import { LoginHero } from './login-hero';

/**
 * `/login` (D-143): signing in, signing up or the demo account, then back to the page that asked
 * (`?next=`). A visitor who is signed in already, or just signed in, goes straight there.
 */
export function LoginPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('login.formLabel'));
  const { data: me } = useMe();
  const [searchParams] = useSearchParams();

  if (me) {
    return <Navigate to={safeNextPath(searchParams.get('next'))} replace />;
  }

  return (
    <main className="flex min-h-svh flex-wrap">
      <LoginHero />
      <section
        aria-label={t('login.formLabel')}
        className="flex min-w-0 flex-[1_1_480px] flex-col items-center justify-center gap-5 px-8 py-10 max-[420px]:px-5"
      >
        <div className="flex w-full max-w-[420px] justify-end">
          <LanguageSwitch variant="short" />
        </div>
        <ConnectionBanner className="w-full max-w-[420px]" />
        <AuthCard />
        <Link
          to="/"
          className="max-w-[420px] rounded-sm text-center text-sm text-muted-foreground underline underline-offset-2"
        >
          {t('login.continueAsGuest')}
        </Link>
      </section>
    </main>
  );
}
