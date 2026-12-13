import { NO_SHOW_BLOCK_DAYS, NO_SHOW_LIMIT, NO_SHOW_PERIOD_DAYS } from '@ev/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMe } from '@/features/account/use-me';
import { useNow } from '@/features/energy/use-now';
import { Button } from '@/shared/ui/button';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { AdminMailDialog, type MailRequest } from './admin-mail-dialog';
import { AdminPageHeader } from './admin-page-header';
import { AdminUserRow } from './admin-user-row';
import { ADMIN_USER_TABS, type AdminUserTab, filterUsers, inUserTab } from './admin-users';
import { FilterChip } from './filter-chip';
import { SearchField } from './search-field';
import { useAdminUsers } from './use-admin-users';

const COLUMNS = ['user', 'role', 'reservations', 'noShows', 'lastActive', 'status'] as const;

/**
 * „Użytkownicy” of the panel (design `AdminUzytkownicy`, without 2FA): every account with its
 * role, reservations, no-shows and whether it can book.
 */
export function AdminUsersPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('admin.users.title'));
  const users = useAdminUsers();
  const { data: me } = useMe();
  const now = useNow();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<AdminUserTab>('all');
  const [mail, setMail] = useState<MailRequest | null>(null);
  const matching = filterUsers(users.data ?? [], query);
  const shown = matching.filter((user) => inUserTab(tab, user, now));

  return (
    <>
      <AdminPageHeader title={t('admin.users.title')} lead={t('admin.users.lead')} />
      <section
        aria-label={t('admin.users.list')}
        className="overflow-hidden rounded-2xl border border-line bg-surface"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-line px-5 py-4">
          <SearchField
            value={query}
            onChange={setQuery}
            label={t('admin.users.search')}
            placeholder={t('admin.users.searchPlaceholder')}
          />
          <div role="group" aria-label={t('admin.users.tabs')} className="flex flex-wrap gap-1.5">
            {ADMIN_USER_TABS.map((option) => (
              <FilterChip key={option} pressed={tab === option} onClick={() => setTab(option)}>
                {t(`admin.users.tab.${option}`, {
                  n: matching.filter((user) => inUserTab(option, user, now)).length,
                })}
              </FilterChip>
            ))}
          </div>
        </div>
        {users.isError && !users.data ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 px-5 py-5 text-err-ink">
            {t('admin.loadError')}
            <Button variant="outline" size="sm" onClick={() => void users.refetch()}>
              {t('admin.retry')}
            </Button>
          </div>
        ) : (
          users.data &&
          (shown.length === 0 ? (
            <p className="px-5 py-10 text-center text-muted-foreground">{t('admin.users.empty')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-bg/60 text-left text-xs tracking-[0.04em] text-muted-foreground uppercase">
                    {COLUMNS.map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="border-b border-line px-3 py-2.5 font-semibold"
                      >
                        {t(`admin.users.columns.${column}`)}
                      </th>
                    ))}
                    <th
                      scope="col"
                      className="border-b border-line px-3 py-2.5 text-right font-semibold"
                    >
                      {t('admin.users.columns.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((user) => (
                    <AdminUserRow
                      key={user.id}
                      user={user}
                      now={now}
                      isMe={user.id === me?.id}
                      onMail={setMail}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}
      </section>
      <p className="text-[13px] text-muted-foreground">
        {t('admin.users.note', {
          limit: NO_SHOW_LIMIT,
          days: NO_SHOW_PERIOD_DAYS,
          blockDays: NO_SHOW_BLOCK_DAYS,
        })}
      </p>
      <AdminMailDialog request={mail} onClose={() => setMail(null)} />
    </>
  );
}
