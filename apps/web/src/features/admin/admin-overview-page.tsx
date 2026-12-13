import { useTranslation } from 'react-i18next';

import { Button } from '@/shared/ui/button';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { ActivityLog } from './activity-log';
import { AdminPageHeader } from './admin-page-header';
import { OverviewKpis } from './overview-kpis';
import { OverviewServices } from './overview-services';
import { TrafficChart } from './traffic-chart';
import { useAdminOverview } from './use-admin-overview';

/** „Przegląd i aktywność” (design `Admin`): the state of the API, the database and the services. */
export function AdminOverviewPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('admin.overview.title'));
  const overview = useAdminOverview();

  return (
    <>
      <AdminPageHeader title={t('admin.overview.title')} lead={t('admin.overview.lead')} />
      {overview.data ? (
        <>
          <OverviewKpis overview={overview.data} />
          <div className="flex flex-wrap items-stretch gap-3.5">
            <TrafficChart hours={overview.data.traffic.hours} />
            <OverviewServices overview={overview.data} />
          </div>
        </>
      ) : (
        overview.isError && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-xl border border-err-bd bg-err-bg px-4 py-3 text-err-ink"
          >
            {t('admin.loadError')}
            <Button variant="outline" size="sm" onClick={() => void overview.refetch()}>
              {t('admin.retry')}
            </Button>
          </div>
        )
      )}
      <ActivityLog />
    </>
  );
}
