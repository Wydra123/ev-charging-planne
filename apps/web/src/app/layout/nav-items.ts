import { Calendar, ChartPie, List, type LucideIcon, User, Zap } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Current only on this exact path, so /reservations/new does not light up /reservations. */
  end?: boolean;
}

/** The main navigation, in the design's order. */
export const MAIN_NAV: readonly NavItem[] = [
  { to: '/', label: 'Miks energii', icon: ChartPie, end: true },
  { to: '/window', label: 'Okno ładowania', icon: Zap },
  { to: '/reservations/new', label: 'Rezerwacja', icon: Calendar },
  { to: '/reservations', label: 'Moje rezerwacje', icon: List, end: true },
];

/** Listed in the menu only: on wide screens the account is the avatar in the header (T5.4a). */
export const ACCOUNT_NAV: NavItem = { to: '/account', label: 'Moje konto', icon: User };
