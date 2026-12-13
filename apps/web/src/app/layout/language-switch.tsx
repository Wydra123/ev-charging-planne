import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { LANGUAGES, type Language } from '@/i18n/detect-language';
import { chooseLanguage } from '@/i18n/i18n';

const NAMES: Record<Language, { short: string; full: string }> = {
  pl: { short: 'PL', full: 'Polski' },
  en: { short: 'EN', full: 'English' },
};

export function LanguageSwitch({
  large = false,
  className,
}: {
  large?: boolean;
  className?: string;
}) {
  const { t, i18n } = useTranslation();

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className={cn('flex rounded-full border border-line p-[3px]', className)}
    >
      {LANGUAGES.map((language) => {
        const current = i18n.resolvedLanguage === language;
        return (
          <button
            key={language}
            type="button"
            lang={language}
            aria-pressed={current}
            aria-label={NAMES[language].full}
            onClick={() => chooseLanguage(language)}
            className={cn(
              'rounded-full py-1.5 text-[13px] font-semibold',
              large ? 'min-h-10 px-4' : 'min-h-8 px-3',
              current ? 'bg-chip text-ink' : 'text-muted-foreground hover:text-ink',
            )}
          >
            {NAMES[language].short}
          </button>
        );
      })}
    </div>
  );
}
