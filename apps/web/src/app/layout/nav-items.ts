import { Calendar, ChartPie, List, LogIn, type LucideIcon, User, Zap } from 'lucide-react';

import type pl from '@/i18n/pl.json';

export interface NavItem {
  to: string;
  label: Exclude<keyof typeof pl.nav, 'label' | 'menu'>;
  icon: LucideIcon;
  end?: boolean;
}

export const MAIN_NAV: readonly NavItem[] = [
  { to: '/', label: 'mix', icon: ChartPie, end: true },
  { to: '/window', label: 'window', icon: Zap },
  { to: '/reservations/new', label: 'newReservation', icon: Calendar },
  { to: '/reservations', label: 'reservations', icon: List, end: true },
];

export const ACCOUNT_NAV: NavItem = { to: '/account', label: 'account', icon: User };

export const SIGN_IN_NAV: NavItem = { to: '/login', label: 'signIn', icon: LogIn };
