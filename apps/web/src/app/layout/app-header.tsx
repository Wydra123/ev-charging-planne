import { Menu, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';

import { cn } from '@/lib/utils';
import { Logo } from '@/shared/ui/logo';

import { ACCOUNT_NAV, MAIN_NAV, type NavItem } from './nav-items';
import { useScrolled } from './use-scrolled';

export function AppHeader() {
  const scrolled = useScrolled();
  const { pathname } = useLocation();
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);

  // The menu remembers the page it was opened on, so any change of page closes it: a link in the
  // menu, but also the browser's back and forward buttons.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const closeMenu = () => setMenuOpenOn(null);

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
        <Link
          to="/"
          aria-label="EV Charging Planner — strona główna"
          className="shrink-0 rounded-md"
        >
          <Logo className="block" />
        </Link>

        <nav aria-label="Główna nawigacja" className="hidden flex-1 flex-wrap gap-1 desktop:flex">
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
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <button
            ref={menuButton}
            type="button"
            aria-label="Menu"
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
        <nav
          aria-label="Menu"
          className="mx-auto flex max-w-[1200px] flex-col gap-1 px-5 pt-3 pb-5"
        >
          {[...MAIN_NAV, ACCOUNT_NAV].map((item) => (
            <MenuLink key={item.to} item={item} onClick={closeMenu} />
          ))}
        </nav>
      </div>
    </header>
  );
}

function MenuLink({ item, onClick }: { item: NavItem; onClick: () => void }) {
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
      {item.label}
    </NavLink>
  );
}
