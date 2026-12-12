import { Link } from 'react-router';

import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';

/** Any unknown address. Not in the design, so it is built from the design's page heading. */
export function NotFoundPage() {
  return (
    <section className="flex flex-col items-start gap-7">
      <PageHeader
        eyebrow="Błąd 404"
        title="Nie ma takiej strony"
        lead="Adres mógł się zmienić albo zawiera literówkę."
      />
      <Button asChild>
        <Link to="/">Wróć do miksu energii</Link>
      </Button>
    </section>
  );
}
