import { ShieldCheck } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/shared/ui/button';

export function AdminEntry() {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-2xl border border-line bg-surface px-7 py-6"
    >
      <div>
        <h2 id={titleId} className="text-lg font-semibold">
          {t('admin.entry.title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('admin.entry.description')}</p>
      </div>
      <Button asChild variant="outline">
        <Link to="/admin">
          <ShieldCheck aria-hidden="true" />
          {t('admin.entry.open')}
        </Link>
      </Button>
    </section>
  );
}
