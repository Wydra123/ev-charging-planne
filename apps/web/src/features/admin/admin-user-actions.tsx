import type { AdminUser } from '@ev/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';

import { fullName } from './admin-reservations';
import { MailButton } from './mail-button';
import { blockRefusal, useSetBlocked } from './use-admin-user-actions';

/**
 * Column „Akcje” of an account (design `AdminUzytkownicy`): the envelope opens „Wyślij e-mail”,
 * then „Zablokuj” or „Odblokuj” for a client, „To Ty” on the admin's own row and nothing more on
 * another admin's (D-209).
 */
export function AdminUserActions({
  user,
  blocked,
  isMe,
  onMail,
}: {
  user: AdminUser;
  blocked: boolean;
  isMe: boolean;
  onMail: () => void;
}) {
  const { t } = useTranslation();
  const name = fullName(user);

  return (
    <span className="inline-flex gap-1.5">
      <MailButton name={name} onClick={onMail} />
      {isMe ? (
        <span className="inline-flex min-h-9.5 min-w-24 items-center justify-center text-[13px] text-muted-foreground">
          {t('admin.users.you')}
        </span>
      ) : (
        user.role !== 'ADMIN' && <BlockButton user={user} blocked={blocked} />
      )}
    </span>
  );
}

function BlockButton({ user, blocked }: { user: AdminUser; blocked: boolean }) {
  const { t } = useTranslation();
  const setBlocked = useSetBlocked();
  const name = fullName(user);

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
