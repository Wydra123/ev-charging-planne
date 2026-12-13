import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';

import { initials } from '@/features/account/initials';
import { loginPath } from '@/features/account/next-path';
import { useMe } from '@/features/account/use-me';
import { cn } from '@/lib/utils';

export function AccountEntry() {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const { pathname, search } = useLocation();

  if (me) {
    return (
      <NavLink
        to="/account"
        aria-label={t('nav.account')}
        title={t('nav.account')}
        className={({ isActive }) =>
          cn(
            'flex size-11 shrink-0 items-center justify-center rounded-full bg-avatar text-sm font-bold text-white',
            isActive && 'ring-2 ring-avatar ring-offset-2 ring-offset-bg',
          )
        }
      >
        {initials(me)}
      </NavLink>
    );
  }
  if (me === null) {
    return (
      <Link
        to={loginPath(`${pathname}${search}`)}
        className="flex min-h-11 shrink-0 items-center rounded-full border border-line px-4 text-[15px] font-semibold hover:bg-chip"
      >
        {t('nav.signIn')}
      </Link>
    );
  }
  return null;
}
