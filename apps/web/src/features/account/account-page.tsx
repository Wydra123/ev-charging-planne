import { useTranslation } from 'react-i18next';

import { AdminEntry } from '@/features/admin/admin-entry';
import { PageHeader } from '@/shared/ui/page-header';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { AppearanceCard } from './appearance-card';
import { NotificationsCard } from './notifications-card';
import { PersonalDataForm } from './personal-data-form';
import { SessionCard } from './session-card';
import { useMe } from './use-me';

export function AccountPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('account.title'));
  const { data: me } = useMe();

  return (
    <section className="flex flex-col gap-7">
      <PageHeader
        eyebrow={t('account.eyebrow')}
        title={t('account.title')}
        lead={t('account.lead')}
      />
      {me && (
        <div className="flex flex-wrap items-start gap-6">
          <PersonalDataForm key={me.id} me={me} />
          <div className="flex min-w-0 flex-[2_1_380px] flex-col gap-6">
            <AppearanceCard me={me} />
            <NotificationsCard me={me} />
            {me.role === 'ADMIN' && <AdminEntry />}
            <SessionCard />
          </div>
        </div>
      )}
    </section>
  );
}
