import type { ReactNode } from 'react';

import { PageHeader } from '@/shared/ui/page-header';

/** Stands in for a screen until its task replaces it (T5.4a, T5.6, T5.8, T5.9, T5.12, T5.12a). */
export function PagePlaceholder({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="flex flex-col gap-7">
      <PageHeader title={title} />
      {children}
    </section>
  );
}
