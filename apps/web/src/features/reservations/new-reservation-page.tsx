import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/shared/ui/page-header';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { ReservationForm } from './reservation-form';

/** `/reservations/new` according to the design `Rezerwacja` (R-FE-3). */
export function NewReservationPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('reservation.title'));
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
