import type { AdminUser } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { initials } from '@/features/account/initials';
import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import type { MailRequest } from './admin-mail-dialog';
import { fullName } from './admin-reservations';
import { AdminUserActions } from './admin-user-actions';
import { avatarColor, isBlocked, lastActiveDay, NO_SHOW_WARNING, noShowShare } from './admin-users';

/** One account of the panel's list (design `AdminUzytkownicy`), its times in the UK. */
export function AdminUserRow({
  user,
  now,
  isMe,
  onMail,
}: {
  user: AdminUser;
  now: number;
  /** The row of the admin looking at the list. */
  isMe: boolean;
  /** Opens „Wyślij e-mail” to the account. */
  onMail: (request: MailRequest) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const share = noShowShare(user);
  const blocked = isBlocked(user, now);
  const time = format.dateTime(user.lastActiveAt, {
    timeZone: UK_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  });
  const day = (at: string) =>
    format.dateTime(at, {
      timeZone: UK_TIME_ZONE,
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
    });

  return (
    <tr className="border-b border-line last:border-b-0">
      <td className="px-3 py-3">
        <span className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-bold text-white"
            style={{ background: user.role === 'ADMIN' ? '#15171C' : avatarColor(user.id) }}
          >
            {initials(user)}
          </span>
          <span className="min-w-0">
            <span className="block font-semibold whitespace-nowrap">
              {fullName(user)}
              {user.isDemo && (
                <span className="ml-2 rounded-full bg-chip px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                  {t('admin.users.demo')}
                </span>
              )}
            </span>
            <span className="block text-[13px] whitespace-nowrap text-muted-foreground">
              {user.email}
            </span>
          </span>
        </span>
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            'inline-block rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
            user.role === 'ADMIN' ? 'bg-[#15171C] text-[#D4F75A]' : 'bg-[#EEEDE7] text-[#3A3D44]',
          )}
        >
          {t(`admin.users.role.${user.role}`)}
        </span>
      </td>
      <td className="px-3 py-3 tabular-nums">{format.number(user.reservations)}</td>
      <td className="px-3 py-3 whitespace-nowrap">
        <span className="font-semibold tabular-nums">
          {share
            ? t('admin.users.noShowShare', {
                n: user.noShows,
                total: user.reservations,
                percent: share.percent,
              })
            : t('admin.users.none')}
        </span>
        {user.noShows >= NO_SHOW_WARNING && (
          <span className="ml-2 rounded-full bg-[#FDECEA] px-2 py-0.5 text-xs font-bold text-[#8F1D14]">
            {t('admin.users.warning')}
          </span>
        )}
      </td>
      <td className="px-3 py-3 text-[13px] whitespace-nowrap text-muted-foreground">
        {t(`admin.users.lastActive.${lastActiveDay(user.lastActiveAt, now)}`, {
          time,
          date: day(user.lastActiveAt),
        })}
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            'inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap',
            blocked ? 'bg-[#FDECEA] text-[#8F1D14]' : 'bg-[#E3F4EE] text-[#0B5C4C]',
          )}
        >
          {t(blocked ? 'admin.users.status.blocked' : 'admin.users.status.active')}
        </span>
        {blocked && (
          <span className="block text-xs whitespace-nowrap text-muted-foreground">
            {user.blockedAt !== null || user.reservationsBlockedUntil === null
              ? t('admin.users.blockedBy.admin')
              : t('admin.users.blockedBy.noShows', { date: day(user.reservationsBlockedUntil) })}
          </span>
        )}
      </td>
      <td className="px-3 py-3 text-right whitespace-nowrap">
        <AdminUserActions
          user={user}
          blocked={blocked}
          isMe={isMe}
          onMail={() =>
            onMail({
              recipient: user,
              template: user.noShows >= NO_SHOW_WARNING ? 'noShow' : 'custom',
            })
          }
        />
      </td>
    </tr>
  );
}
