import { useTranslation } from 'react-i18next';
import { Link, Navigate, Outlet, useLocation } from 'react-router';

import { loginPath } from '@/features/account/next-path';
import { useMe } from '@/features/account/use-me';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

/**
 * The admin panel's pages (D-148): a guest signs in first and comes back; a signed-in account
 * without the admin role learns that the panel is not for it. The API refuses them anyway (403).
 */
export function RequireAdmin() {
  const { data: me } = useMe();
  const { pathname, search } = useLocation();

  if (me?.role === 'ADMIN') {
    return <Outlet />;
  }
  if (me) {
    return <AdminOnly />;
  }
  if (me === null) {
    return <Navigate to={loginPath(`${pathname}${search}`)} replace />;
  }
  return null;
}

/** Not in the design: built from the design's page heading, like the page for unknown addresses. */
function AdminOnly() {
  const { t } = useTranslation();
  useDocumentTitle(t('admin.denied.title'));
  return (
    <main className="mx-auto flex max-w-page flex-col items-start gap-7 px-8 pt-11 pb-16">
      <PageHeader
        eyebrow={t('admin.eyebrow')}
        title={t('admin.denied.title')}
        lead={t('admin.denied.lead')}
      />
      <Button asChild>
        <Link to="/">{t('admin.side.back')}</Link>
      </Button>
    </main>
  );
}
