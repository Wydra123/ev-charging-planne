import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Names the browser tab after the page, „Moje rezerwacje · EV Charging Planner”: the first thing
 * a screen reader says on a new page, and how a visitor tells tabs apart (WCAG 2.4.2).
 */
export function useDocumentTitle(page: string): void {
  const { t } = useTranslation();
  const app = t('app.name');
  useEffect(() => {
    document.title = `${page} · ${app}`;
  }, [page, app]);
}
