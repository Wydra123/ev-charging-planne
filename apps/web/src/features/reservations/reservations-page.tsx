import type { Reservation } from '@ev/shared';
import { CalendarDays, Download, Plus } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { useMe } from '@/features/account/use-me';
import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useNow } from '@/features/energy/use-now';
import { useFormat } from '@/i18n/format';
import { downloadFile } from '@/lib/download';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { CancelReservationDialog } from './cancel-reservation-dialog';
import { reservationTabs } from './my-reservations';
import {
  type ExportContext,
  type ExportFile,
  reservationsCsv,
  reservationsIcs,
} from './reservation-export';
import { ReservationTable } from './reservation-table';
import { termIn } from './term-in';
import { useChargers } from './use-chargers';
import { useCancelReservation, useReservations, useSetReminder } from './use-reservations';

type Tab = 'upcoming' | 'past';

function saveFile(file: ExportFile) {
  downloadFile(file.name, file.content, file.type);
}

/** `/reservations` according to the design `Moje`: the account's reservations, cancelling (R-FE-4). */
export function ReservationsPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('reservations.title'));
  const format = useFormat();
  const now = useNow();
  const reservations = useReservations();
  // Only for the power under each charger's name; the list works without it.
  const chargers = useChargers();
  const cancel = useCancelReservation();
  const setReminder = useSetReminder();
  // RequireSession opens this page only once the account is known.
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [asked, setAsked] = useState<Reservation | null>(null);
  const upcomingTab = useRef<HTMLButtonElement>(null);

  const tabs = useMemo(
    () => reservationTabs(reservations.data ?? [], now),
    [reservations.data, now],
  );
  const chargerOf = useCallback(
    (chargerId: string) => chargers.data?.find((charger) => charger.id === chargerId),
    [chargers.data],
  );
  const powerOf = useCallback((chargerId: string) => chargerOf(chargerId)?.powerKw, [chargerOf]);
  const exportContext: ExportContext = { t, format, chargerOf };
  const saveIcs = useCallback(
    (reservation: Reservation) =>
      saveFile(reservationsIcs([reservation], now, { t, format, chargerOf })),
    [now, t, format, chargerOf],
  );

  const toggleReminder = (reservation: Reservation, remind: boolean) => {
    setReminder.mutate(
      { reservation, remind },
      { onError: () => toast.error(t('reservations.reminder.error')) },
    );
  };

  const ask = (reservation: Reservation) => {
    cancel.reset();
    setAsked(reservation);
  };
  const confirm = (reservation: Reservation) => {
    cancel.mutate(reservation, {
      onSuccess: () => {
        setAsked(null);
        toast.success(t('reservations.cancel.done.title'), {
          description: t('reservations.cancel.done.text', {
            charger: reservation.charger.code,
            ...termIn(format, reservation.start, reservation.end, UK_TIME_ZONE),
          }),
        });
      },
    });
  };

  return (
    <section className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <PageHeader
          eyebrow={t('reservations.eyebrow')}
          title={t('reservations.title')}
          lead={t('reservations.lead')}
        />
        <div className="flex flex-wrap gap-2.5">
          {/* Not in the design while nothing is there to export: the buttons wait, disabled. */}
          <Button
            variant="outline"
            size="sm"
            disabled={tabs.upcoming.length === 0}
            onClick={() => saveFile(reservationsIcs(tabs.upcoming, now, exportContext))}
            className="bg-surface"
          >
            <CalendarDays aria-hidden />
            {t('reservations.export.ics')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!reservations.data?.length}
            aria-label={t('reservations.export.csvLabel')}
            onClick={() => saveFile(reservationsCsv(reservations.data ?? [], now, exportContext))}
            className="bg-surface"
          >
            <Download aria-hidden />
            {t('reservations.export.csv')}
          </Button>
          <Button asChild variant="primary" size="sm">
            <Link to="/reservations/new">
              <Plus aria-hidden />
              {t('reservations.new')}
            </Link>
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-[18px] border border-line bg-surface">
        {reservations.isPending ? (
          <p role="status" className="animate-glow px-6 py-12 text-center text-muted-foreground">
            {t('reservations.loading')}
          </p>
        ) : reservations.isError ? (
          <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
            <p role="alert">{t('reservations.error')}</p>
            <Button
              variant="outline"
              size="sm"
              aria-disabled={reservations.isFetching}
              onClick={reservations.isFetching ? undefined : () => void reservations.refetch()}
              className="aria-disabled:cursor-default aria-disabled:opacity-60"
            >
              {t('reservations.retry')}
            </Button>
          </div>
        ) : (
          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value === 'past' ? 'past' : 'upcoming')}
          >
            <TabsList variant="line" aria-label={t('reservations.tabs.label')}>
              <TabsTrigger ref={upcomingTab} value="upcoming">
                {t('reservations.tabs.upcoming', { count: tabs.upcoming.length })}
              </TabsTrigger>
              <TabsTrigger value="past">
                {t('reservations.tabs.past', { count: tabs.past.length })}
              </TabsTrigger>
            </TabsList>
            {(['upcoming', 'past'] as const).map((key) => (
              <TabsContent key={key} value={key}>
                {tabs[key].length === 0 ? (
                  <EmptyTab tab={key} />
                ) : (
                  me && (
                    <ReservationTable
                      label={t('reservations.table.label', {
                        tab: t(`reservations.tabs.${key}`, { count: tabs[key].length }),
                      })}
                      reservations={tabs[key]}
                      powerOf={powerOf}
                      now={now}
                      me={me}
                      onCancel={ask}
                      onSaveIcs={saveIcs}
                      onSetReminder={toggleReminder}
                      reminderPendingId={
                        setReminder.isPending ? setReminder.variables.reservation.id : undefined
                      }
                    />
                  )
                )}
              </TabsContent>
            ))}
          </Tabs>
        )}
      </div>

      <p className="text-sm text-muted-foreground">{t('reservations.note')}</p>

      <CancelReservationDialog
        reservation={asked}
        pending={cancel.isPending}
        error={cancel.error}
        onConfirm={confirm}
        onClose={() => setAsked(null)}
        focusAfter={() => upcomingTab.current?.focus()}
      />
    </section>
  );
}

/** Not in the design for the past tab: the same quiet card as „Brak nadchodzących rezerwacji”. */
function EmptyTab({ tab }: { tab: Tab }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <p className="font-display text-[22px] font-semibold">{t(`reservations.empty.${tab}`)}</p>
      {tab === 'upcoming' ? (
        <Link to="/window" className="font-semibold underline underline-offset-2">
          {t('reservations.empty.upcomingAction')}
        </Link>
      ) : (
        <p className="text-muted-foreground">{t('reservations.empty.pastText')}</p>
      )}
    </div>
  );
}
