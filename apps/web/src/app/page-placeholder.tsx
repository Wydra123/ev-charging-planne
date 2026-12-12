import type { ParseKeys } from 'i18next';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/shared/ui/page-header';

/** Stands in for a screen until its task replaces it (T5.4a, T5.6, T5.8, T5.9, T5.12, T5.12a). */
export function PagePlaceholder({ title, children }: { title: ParseKeys; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-7">
      <PageHeader title={t(title)} />
      {children}
    </section>
  );
}
