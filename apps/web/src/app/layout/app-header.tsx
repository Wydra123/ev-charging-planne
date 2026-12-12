import { Menu, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation } from 'react-router';

import { loginPath } from '@/features/account/next-path';
import { useMe } from '@/features/account/use-me';
import { cn } from '@/lib/utils';
import { Logo } from '@/shared/ui/logo';

import { AccountEntry } from './account-entry';
import { LanguageSwitch } from './language-switch';
import { ACCOUNT_NAV, MAIN_NAV, type NavItem, SIGN_IN_NAV } from './nav-items';
import { useScrolled } from './use-scrolled';

export function AppHeader() {
  const { t } = useTranslation();
  const scrolled = useScrolled();
  const { pathname, search } = useLocation();
  const { data: me } = useMe();
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);

  // The menu remembers the page it was opened on, so any change of page closes it: a link in the
  // menu, but also the browser's back and forward buttons.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const closeMenu = () => setMenuOpenOn(null);
  // The menu ends with the account, or with signing in for a guest; nothing until it is known.
  const accountItem =
    me === null ? { ...SIGN_IN_NAV, to: loginPath(`${pathname}${search}`) } : me && ACCOUNT_NAV;

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpenOn(null);
        menuButton.current?.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header
      data-scrolled={scrolled}
      className={cn(
        'sticky top-0 z-50 border-b border-line bg-header-bg backdrop-blur-md backdrop-saturate-[1.4] transition-shadow duration-250',
        scrolled && 'shadow-[0_8px_24px_rgba(0,0,0,0.1)]',
      )}
    >
      <div className="mx-auto flex min-h-17 max-w-[1200px] items-center gap-x-6 gap-y-4 px-8 py-3">
        <Link to="/" aria-label={t('app.homeLink')} className="shrink-0 rounded-md">
          <Logo className="block" />
        </Link>

        <nav aria-label={t('nav.label')} className="hidden flex-1 flex-wrap gap-1 desktop:flex">
          {MAIN_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3.5 py-2 text-[15px]',
                  isActive
                    ? 'bg-ink font-semibold text-bg'
                    : 'font-medium text-muted-foreground hover:text-ink',
                )
              }
            >
              {t(`nav.${item.label}`)}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <LanguageSwitch variant="short" className="hidden desktop:flex" />
          <AccountEntry />
          <button
            ref={menuButton}
            type="button"
            aria-label={t('nav.menu')}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpenOn(menuOpen ? null : pathname)}
            className={cn(
              'flex size-11 items-center justify-center rounded-full border border-line text-ink desktop:hidden',
              menuOpen && 'bg-chip',
            )}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {/* Always in the DOM, so aria-controls points at something; hidden on wide screens too, in
          case the window grows while the menu is open. */}
      <div
        id={menuId}
        hidden={!menuOpen}
        className="absolute inset-x-0 top-full border-b border-line bg-surface text-ink shadow-[0_16px_32px_rgba(0,0,0,0.14)] desktop:hidden"
      >
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3.5 px-5 pt-3 pb-5">
          <nav aria-label={t('nav.menu')} className="flex flex-col gap-1">
            {[...MAIN_NAV, ...(accountItem ? [accountItem] : [])].map((item) => (
              <MenuLink key={item.to} item={item} onClick={closeMenu} />
            ))}
          </nav>
          <div className="flex items-center gap-2.5 border-t border-line pt-3.5">
            <span className="w-13 text-sm font-semibold">{t('language.label')}</span>
            <LanguageSwitch variant="full" />
          </div>
        </div>
      </div>
    </header>
  );
}

function MenuLink({ item, onClick }: { item: NavItem; onClick: () => void }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      // Also closes the menu when the link is the page already open.
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'flex min-h-12 items-center gap-3 rounded-lg px-3',
          isActive ? 'bg-chip font-bold' : 'font-medium hover:bg-chip',
        )
      }
    >
      <Icon className="size-5" aria-hidden="true" />
      {t(`nav.${item.label}`)}
    </NavLink>
  );
}
