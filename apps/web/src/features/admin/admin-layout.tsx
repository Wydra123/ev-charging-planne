import { Activity, CalendarDays, ChevronLeft, LogOut, ShieldCheck, Users } from 'lucide-react';
import { type ReactNode, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';

import { useMe } from '@/features/account/use-me';
import { useLogout } from '@/features/account/use-session';
import { cn } from '@/lib/utils';
import { Logo } from '@/shared/ui/logo';
import { Toaster } from '@/shared/ui/toaster';

import { useAdminReservations } from './use-admin-reservations';

/** A view of the panel in the sidebar. */
interface AdminNavItem {
  to: string;
  label: string;
  icon: ReactNode;
  /** A count next to the label, e.g. the no-shows; hidden at zero. */
  badge?: { count: number; label: string };
}

/**
 * The admin panel's frame (design `Admin`): a dark sidebar with the views, who is signed in, the
 * way back to the app and signing out; below 960 px the sidebar becomes a row above the page.
 */
export function AdminLayout() {
  const { t } = useTranslation();
  const reservations = useAdminReservations();
  const noShows =
    reservations.data?.filter((reservation) => reservation.status === 'NO_SHOW').length ?? 0;
  const nav: AdminNavItem[] = [
    { to: '/admin', label: t('admin.nav.overview'), icon: <Activity aria-hidden="true" /> },
    {
      to: '/admin/reservations',
      label: t('admin.nav.reservations'),
      icon: <CalendarDays aria-hidden="true" />,
      badge: { count: noShows, label: t('admin.nav.noShows') },
    },
    { to: '/admin/users', label: t('admin.nav.users'), icon: <Users aria-hidden="true" /> },
  ];

  return (
    <div className="flex min-h-screen bg-bg text-ink max-[960px]:flex-col">
      <aside className="flex-[0_0_240px] bg-hero text-hero-ink max-[960px]:flex-none">
        <div className="sticky top-0 flex min-h-screen flex-col gap-5 px-3.5 py-5 max-[960px]:static max-[960px]:min-h-0 max-[960px]:flex-row max-[960px]:flex-wrap max-[960px]:items-center max-[960px]:gap-2.5">
          <Link to="/" className="flex items-center gap-2.5 px-1.5">
            <Logo className="size-8.5 shrink-0" />
            <span>
              <span className="block font-display text-[15px] leading-tight font-semibold">
                {t('app.name')}
              </span>
              <span className="block text-xs text-hero-ink/65">{t('admin.eyebrow')}</span>
            </span>
          </Link>
          <nav
            aria-label={t('admin.nav.label')}
            className="flex flex-col gap-1 max-[960px]:flex-row max-[960px]:flex-wrap"
          >
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                aria-label={
                  item.badge && item.badge.count > 0
                    ? t('admin.nav.withBadge', {
                        label: item.label,
                        badge: item.badge.label,
                        n: item.badge.count,
                      })
                    : undefined
                }
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 text-sm font-semibold hover:bg-white/10 [&_svg]:size-4.5',
                    isActive && 'bg-white/12',
                  )
                }
              >
                {item.icon}
                {item.label}
                {item.badge && item.badge.count > 0 && (
                  <span
                    aria-hidden="true"
                    title={item.badge.label}
                    className="ml-auto rounded-full bg-[#FFB4AB] px-2 text-xs font-bold text-[#3A1A18]"
                  >
                    {item.badge.count}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
          <SidebarFooter />
        </div>
      </aside>
      <main className="flex min-w-0 flex-auto flex-col gap-5.5 px-8 pt-7 pb-14 max-[960px]:px-4 max-[960px]:pt-5 max-[960px]:pb-10">
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </main>
      <Toaster />
      <ScrollRestoration />
    </div>
  );
}

function SidebarFooter() {
  const { t } = useTranslation();
  // RequireAdmin renders the panel only once the account is known.
  const { data: me } = useMe();
  const logout = useLogout();

  return (
    <div className="mt-auto flex flex-col gap-2.5 max-[960px]:hidden">
      {me && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-white/6 p-3">
          <span className="text-sm font-semibold">
            {[me.firstName, me.lastName].filter(Boolean).join(' ')}
          </span>
          <span className="text-xs break-all text-hero-ink/65">{me.email}</span>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-hero-accent/16 px-2 py-0.5 text-xs font-bold text-hero-accent">
            <ShieldCheck aria-hidden="true" className="size-3" />
            {t('admin.side.role')}
          </span>
        </div>
      )}
      <Link
        to="/"
        className="flex min-h-10 items-center gap-2 rounded-[10px] px-3 text-sm font-semibold hover:bg-white/10"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        {t('admin.side.back')}
      </Link>
      <button
        type="button"
        aria-disabled={logout.isPending}
        onClick={logout.isPending ? undefined : () => logout.mutate()}
        className="flex min-h-10 items-center gap-2 rounded-[10px] px-3 text-left text-sm font-semibold text-[#FFB4AB] hover:bg-white/10"
      >
        <LogOut aria-hidden="true" className="size-4" />
        {t('admin.side.logout')}
      </button>
    </div>
  );
}
