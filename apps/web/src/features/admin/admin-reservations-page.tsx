import { Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useNow } from '@/features/energy/use-now';
import { useChargers } from '@/features/reservations/use-chargers';
import { Button } from '@/shared/ui/button';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { AdminPageHeader } from './admin-page-header';
import { AdminReservationRow } from './admin-reservation-row';
import {
  ADMIN_RESERVATION_TABS,
  type AdminReservationFilter,
  type AdminReservationTab,
  filterReservations,
  inTab,
} from './admin-reservations';
import { FilterChip } from './filter-chip';
import { useAdminReservations } from './use-admin-reservations';

const FIELD =
  'min-h-11 rounded-[10px] border border-input bg-surface text-[15px] text-ink placeholder:text-muted-foreground';

const COLUMNS = ['reservation', 'user', 'charger', 'term', 'presence', 'status'] as const;

/**
 * „Rezerwacje” of the panel (design `AdminRezerwacje`): every reservation of the last 30 days and
 * ahead, found by number, client or charger, in tabs by status.
 */
export function AdminReservationsPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('admin.reservations.title'));
  const reservations = useAdminReservations();
  const chargers = useChargers();
  const now = useNow();
  const [filter, setFilter] = useState<AdminReservationFilter>({ query: '', chargerId: '' });
  const [tab, setTab] = useState<AdminReservationTab>('all');
  const matching = filterReservations(reservations.data ?? [], filter);
  const shown = matching.filter((reservation) => inTab(tab, reservation, now));

  return (
    <>
      <AdminPageHeader title={t('admin.reservations.title')} lead={t('admin.reservations.lead')} />
      <section
        aria-label={t('admin.reservations.list')}
        className="overflow-hidden rounded-2xl border border-line bg-surface"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-line px-5 py-4">
          <label className="relative block min-w-0 flex-[1_1_260px]">
            <Search
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={filter.query}
              onChange={(event) => setFilter({ ...filter, query: event.target.value })}
              placeholder={t('admin.reservations.searchPlaceholder')}
              aria-label={t('admin.reservations.search')}
              className={`${FIELD} w-full pr-3 pl-10`}
            />
          </label>
          <select
            value={filter.chargerId}
            onChange={(event) => setFilter({ ...filter, chargerId: event.target.value })}
            aria-label={t('admin.reservations.charger')}
            className={`${FIELD} px-2.5 font-medium`}
          >
            <option value="">{t('admin.reservations.allChargers')}</option>
            {chargers.data?.map((charger) => (
              <option key={charger.id} value={charger.id}>
                {t('admin.reservations.chargerOption', { code: charger.code, city: charger.city })}
              </option>
            ))}
          </select>
        </div>
        <div
          role="group"
          aria-label={t('admin.reservations.tabs')}
          className="flex flex-wrap gap-1.5 border-b border-line px-5 py-3"
        >
          {ADMIN_RESERVATION_TABS.map((option) => (
            <FilterChip key={option} pressed={tab === option} onClick={() => setTab(option)}>
              {t(`admin.reservations.tab.${option}`, {
                n: matching.filter((reservation) => inTab(option, reservation, now)).length,
              })}
            </FilterChip>
          ))}
        </div>
        {reservations.isError && !reservations.data ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 px-5 py-5 text-err-ink">
            {t('admin.loadError')}
            <Button variant="outline" size="sm" onClick={() => void reservations.refetch()}>
              {t('admin.retry')}
            </Button>
          </div>
        ) : (
          reservations.data &&
          (shown.length === 0 ? (
            <p className="px-5 py-10 text-center text-muted-foreground">
              {t('admin.reservations.empty')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-bg/60 text-left text-xs tracking-[0.04em] text-muted-foreground uppercase">
                    {COLUMNS.map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="border-b border-line px-3 py-2.5 font-semibold"
                      >
                        {t(`admin.reservations.columns.${column}`)}
                      </th>
                    ))}
                    <th
                      scope="col"
                      className="border-b border-line px-3 py-2.5 text-right font-semibold"
                    >
                      {t('admin.reservations.columns.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((reservation) => (
                    <AdminReservationRow key={reservation.id} reservation={reservation} now={now} />
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}
      </section>
      <p className="text-[13px] text-muted-foreground">{t('admin.reservations.note')}</p>
    </>
  );
}
