import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

/** Any unknown address. Not in the design, so it is built from the design's page heading. */
export function NotFoundPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('notFound.title'));
  return (
    <section className="flex flex-col items-start gap-7">
      <PageHeader
        eyebrow={t('notFound.eyebrow')}
        title={t('notFound.title')}
        lead={t('notFound.lead')}
      />
      <Button asChild>
        <Link to="/">{t('notFound.back')}</Link>
      </Button>
    </section>
  );
}
