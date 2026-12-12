import { LogOut } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/shared/ui/button';

import { useLogout } from './use-session';

/** The „Sesja” card of the account screen: signing out on this device. */
export function SessionCard() {
  const { t } = useTranslation();
  const logout = useLogout();
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-2xl border border-line bg-surface px-7 py-6"
    >
      <div>
        <h2 id={titleId} className="text-lg font-semibold">
          {t('account.session.title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('account.session.description')}</p>
        {logout.isError && (
          <p role="alert" className="mt-2 text-sm font-medium text-err-ink">
            {t('account.session.error')}
          </p>
        )}
      </div>
      {/* aria-disabled, not disabled: a disabled button would drop the focus of whoever clicked. */}
      <Button
        variant="outline"
        aria-disabled={logout.isPending}
        onClick={logout.isPending ? undefined : () => logout.mutate()}
        className="border-err-bd text-err-ink hover:bg-err-bg aria-disabled:opacity-60"
      >
        <LogOut aria-hidden="true" />
        {logout.isPending ? t('account.session.loggingOut') : t('account.session.logout')}
      </Button>
    </section>
  );
}
