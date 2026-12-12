import type { Reservation } from '@ev/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { Button } from '@/shared/ui/button';

import { useReservations } from './use-reservations';

/**
 * The reservation of the page's `:id`, from the account's list: pages of one reservation open at
 * once when the list is already loaded (D-196) and also work when their address is opened later.
 * Says so while the list loads, when it fails and when the account has no such reservation.
 */
export function ReservationGate({
  children,
}: {
  children: (reservation: Reservation) => ReactNode;
}) {
  const { t } = useTranslation();
  const { id } = useParams();
  const reservations = useReservations();

  if (reservations.isPending) {
    return (
      <p role="status" className="text-muted-foreground">
        {t('reservationPage.loading')}
      </p>
    );
  }
  if (reservations.isError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-err-bd bg-err-bg px-4 py-3 font-semibold text-err-ink"
      >
        {t('reservationPage.error')}
        <Button variant="outline" size="sm" onClick={() => void reservations.refetch()}>
          {t('reservationPage.retry')}
        </Button>
      </div>
    );
  }
  const reservation = reservations.data.find((item) => item.id === id);
  if (!reservation) {
    return (
      <section className="flex max-w-xl flex-col items-start gap-3">
        <h1 className="font-display text-[38px] leading-[1.1] font-semibold tracking-[-0.02em]">
          {t('reservationPage.notFound.title')}
        </h1>
        <p className="text-muted-foreground">{t('reservationPage.notFound.text')}</p>
        <Button asChild variant="outline">
          <Link to="/reservations">{t('reservationPage.list')}</Link>
        </Button>
      </section>
    );
  }
  return children(reservation);
}
