import { type AdminUser, NO_SHOW_LIMIT } from '@ev/shared';

import { ukDate, ukMidnight } from '@/features/reservations/start-slots';

import { fullName } from './admin-reservations';

export const NO_SHOW_WARNING = NO_SHOW_LIMIT - 1;

export function isBlocked(user: AdminUser, now: number): boolean {
  return (
    user.blockedAt !== null ||
    (user.reservationsBlockedUntil !== null && Date.parse(user.reservationsBlockedUntil) > now)
  );
}

export const ADMIN_USER_TABS = ['all', 'admins', 'noShows', 'blocked'] as const;
export type AdminUserTab = (typeof ADMIN_USER_TABS)[number];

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

export function filterUsers(users: AdminUser[], query: string): AdminUser[] {
  const needle = query.trim().toLocaleLowerCase();
  return needle
    ? users.filter((user) => `${fullName(user)} ${user.email}`.toLocaleLowerCase().includes(needle))
    : users;
}

export function noShowShare(user: AdminUser): { percent: number } | null {
  return user.reservations > 0
    ? { percent: Math.round((user.noShows / user.reservations) * 100) }
    : null;
}

export function lastActiveDay(at: string, now: number): 'today' | 'yesterday' | 'earlier' {
  const day = ukDate(at);
  if (day === ukDate(now)) {
    return 'today';
  }
  return day === ukDate(ukMidnight(ukDate(now), -1)) ? 'yesterday' : 'earlier';
}

const AVATAR_COLORS = ['#7A5AF0', '#C26A1B', '#2F9C85', '#2456E6', '#8F1D14'] as const;

export function avatarColor(id: string): string {
  const sum = Array.from(id).reduce((total, char) => total + char.charCodeAt(0), 0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length] ?? AVATAR_COLORS[0];
}
