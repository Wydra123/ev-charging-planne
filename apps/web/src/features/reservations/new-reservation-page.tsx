import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/shared/ui/page-header';

import { ReservationForm } from './reservation-form';

/** `/reservations/new` according to the design `Rezerwacja` (R-FE-3). */
export function NewReservationPage() {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-7">
      <PageHeader
        eyebrow={t('reservation.eyebrow')}
        title={t('reservation.title')}
        lead={t('reservation.lead')}
      />
      <ReservationForm />
    </section>
  );
}
