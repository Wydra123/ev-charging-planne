import { PASSWORD_MIN_LENGTH, PASSWORD_RULES } from '@ev/shared';
import { Check, Circle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';

/** The rules of a new password (D-150), the length first; the same patterns as the API's schema. */
const RULES = [
  { id: 'length', isMet: (password: string) => password.length >= PASSWORD_MIN_LENGTH },
  ...PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    isMet: (password: string) => rule.pattern.test(password),
  })),
] as const;

/** A checklist under the new password that ticks off each rule while the password is typed. */
export function PasswordRules({ password }: { password: string }) {
  const { t } = useTranslation();

  return (
    <ul
      aria-label={t('login.passwordRules.title')}
      className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]"
    >
      {RULES.map((rule) => {
        const met = rule.isMet(password);
        const Icon = met ? Check : Circle;
        return (
          <li
            key={rule.id}
            className={cn(
              'flex items-center gap-1.5',
              met ? 'text-clean' : 'text-muted-foreground',
            )}
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {t(`login.passwordRules.${rule.id}`, { min: PASSWORD_MIN_LENGTH })}
            <span className="sr-only">
              {met ? t('login.passwordRules.met') : t('login.passwordRules.unmet')}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
