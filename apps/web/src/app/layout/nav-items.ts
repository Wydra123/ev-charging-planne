import { Calendar, ChartPie, List, type LucideIcon, User, Zap } from 'lucide-react';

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

/** Listed in the menu only: on wide screens the account is the avatar in the header (T5.4a). */
export const ACCOUNT_NAV: NavItem = { to: '/account', label: 'account', icon: User };
