import { type AdminUser, NO_SHOW_LIMIT } from '@ev/shared';

import { ukDate, ukMidnight } from '@/features/reservations/start-slots';

import { fullName } from './admin-reservations';

/** From this many no-shows an account gets „Uwaga”: one more within 30 days blocks it (D-198). */
export const NO_SHOW_WARNING = NO_SHOW_LIMIT - 1;

/** Whether the account cannot book now: blocked by an admin (D-209) or after no-shows (D-198). */
export function isBlocked(user: AdminUser, now: number): boolean {
  return (
    user.blockedAt !== null ||
    (user.reservationsBlockedUntil !== null && Date.parse(user.reservationsBlockedUntil) > now)
  );
}

/** The account tabs of the design (`AdminUzytkownicy`). */
export const ADMIN_USER_TABS = ['all', 'admins', 'noShows', 'blocked'] as const;
export type AdminUserTab = (typeof ADMIN_USER_TABS)[number];

/** Whether `user` belongs in `tab` at `now`. */
export function inUserTab(tab: AdminUserTab, user: AdminUser, now: number): boolean {
  switch (tab) {
    case 'all':
      return true;
    case 'admins':
      return user.role === 'ADMIN';
    case 'noShows':
      return user.noShows >= NO_SHOW_WARNING;
    case 'blocked':
      return isBlocked(user, now);
  }
}

/** The accounts whose name or e-mail contains `query`, in any case. */
export function filterUsers(users: AdminUser[], query: string): AdminUser[] {
  const needle = query.trim().toLocaleLowerCase();
  return needle
    ? users.filter((user) => `${fullName(user)} ${user.email}`.toLocaleLowerCase().includes(needle))
    : users;
}

/** No-shows as a share of the reservations („2 z 6 · 33%”); `null` without reservations. */
export function noShowShare(user: AdminUser): { percent: number } | null {
  return user.reservations > 0
    ? { percent: Math.round((user.noShows / user.reservations) * 100) }
    : null;
}

/** How „Ostatnio” names the day of `at`: today, yesterday or the date, on the UK calendar. */
export function lastActiveDay(at: string, now: number): 'today' | 'yesterday' | 'earlier' {
  const day = ukDate(at);
  if (day === ukDate(now)) {
    return 'today';
  }
  return day === ukDate(ukMidnight(ukDate(now), -1)) ? 'yesterday' : 'earlier';
}

/** The design's avatar colours; an account keeps its colour, picked by its id. */
const AVATAR_COLORS = ['#7A5AF0', '#C26A1B', '#2F9C85', '#2456E6', '#8F1D14'] as const;

export function avatarColor(id: string): string {
  const sum = Array.from(id).reduce((total, char) => total + char.charCodeAt(0), 0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length] ?? AVATAR_COLORS[0];
}
