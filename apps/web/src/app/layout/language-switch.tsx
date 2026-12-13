import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { LANGUAGES, type Language } from '@/i18n/detect-language';
import { chooseLanguage } from '@/i18n/i18n';

// Each language named in itself, whatever the interface language is: a visitor looks for their own.
const NAMES: Record<Language, { short: string; full: string }> = {
  pl: { short: 'PL', full: 'Polski' },
  en: { short: 'EN', full: 'English' },
};

/**
 * „PL / EN” everywhere: in the header, on the sign-in page and in the phone menu. The menu once
 * had „Język: Polski / English” as in the design; the user asked for the same switch as elsewhere.
 * `large` gives the menu a finger-sized target.
 */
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
            // „PL” alone reads poorly with a screen reader; the full name does not.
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
