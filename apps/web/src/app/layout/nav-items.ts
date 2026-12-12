import { Calendar, ChartPie, List, LogIn, type LucideIcon, User, Zap } from 'lucide-react';

import type pl from '@/i18n/pl.json';

export interface NavItem {
  to: string;
  /** Key under `nav` in the translations. */
  label: Exclude<keyof typeof pl.nav, 'label' | 'menu'>;
  icon: LucideIcon;
  /** Current only on this exact path, so /reservations/new does not light up /reservations. */
  end?: boolean;
}

/** The main navigation, in the design's order. */
export const MAIN_NAV: readonly NavItem[] = [
  { to: '/', label: 'mix', icon: ChartPie, end: true },
  { to: '/window', label: 'window', icon: Zap },
  { to: '/reservations/new', label: 'newReservation', icon: Calendar },
  { to: '/reservations', label: 'reservations', icon: List, end: true },
];

/** Not in the main navigation: the header has the avatar, and the menu lists it last. */
export const ACCOUNT_NAV: NavItem = { to: '/account', label: 'account', icon: User };

/** In the menu instead of the account for a guest; the header adds the page to come back to. */
export const SIGN_IN_NAV: NavItem = { to: '/login', label: 'signIn', icon: LogIn };
