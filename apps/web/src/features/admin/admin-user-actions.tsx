import type { AdminUser } from '@ev/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';

import { fullName } from './admin-reservations';
import { blockRefusal, useSetBlocked } from './use-admin-user-actions';

/**
 * Column „Akcje” of an account (design `AdminUzytkownicy`): „Zablokuj” or „Odblokuj” for a client,
 * „To Ty” on the admin's own row, nothing on another admin's (D-209).
 */
export function AdminUserActions({
  user,
  blocked,
  isMe,
}: {
  user: AdminUser;
  blocked: boolean;
  isMe: boolean;
}) {
  const { t } = useTranslation();
  const setBlocked = useSetBlocked();
  const name = fullName(user);

  if (isMe) {
    return (
      <span className="inline-flex min-h-9.5 min-w-24 items-center justify-center text-[13px] text-muted-foreground">
        {t('admin.users.you')}
      </span>
    );
  }
  if (user.role === 'ADMIN') {
    return null;
  }
  return (
    <button
      type="button"
      aria-label={t(blocked ? 'admin.users.unblockFor' : 'admin.users.blockFor', { name })}
      aria-disabled={setBlocked.isPending}
      onClick={
        setBlocked.isPending
          ? undefined
          : () =>
              setBlocked.mutate(
                { user, blocked: !blocked },
                {
                  onSuccess: () =>
                    toast.success(
                      t(blocked ? 'admin.users.unblocked' : 'admin.users.blocked', { name }),
                    ),
                  onError: (error) =>
                    toast.error(t(`admin.users.refusal.${blockRefusal(error)}`, { name })),
                },
              )
      }
      className={cn(
        'min-h-9.5 min-w-24 rounded-[10px] border bg-transparent px-2.5 text-[13px] font-semibold aria-disabled:opacity-60',
        blocked ? 'border-[#B9E3D6] text-clean' : 'border-[#F2B8B1] text-err-ink',
      )}
    >
      {t(blocked ? 'admin.users.unblock' : 'admin.users.block')}
    </button>
  );
}
