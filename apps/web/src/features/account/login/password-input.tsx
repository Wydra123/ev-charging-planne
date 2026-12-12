import { type ComponentProps, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Input } from '@/shared/ui/input';

/** A password field with the design's „Pokaż / Ukryj” button inside it. */
export function PasswordInput(props: Omit<ComponentProps<'input'>, 'type'>) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);

  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} className="pr-24" />
      {/* The name says what the button does to the password; its text alone („Pokaż”) would not. */}
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? t('login.hidePassword') : t('login.showPassword')}
        className="absolute top-1 right-1 h-10 rounded-sm bg-chip px-3 text-[13px] font-semibold text-ink"
      >
        {shown ? t('login.hide') : t('login.show')}
      </button>
    </div>
  );
}
