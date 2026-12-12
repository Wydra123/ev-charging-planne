import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { LANGUAGES, type Language } from '@/i18n/detect-language';
import { chooseLanguage } from '@/i18n/i18n';

// Each language named in itself, whatever the interface language is: a visitor looks for their own.
const NAMES: Record<Language, { short: string; full: string }> = {
  pl: { short: 'PL', full: 'Polski' },
  en: { short: 'EN', full: 'English' },
};

/** „PL / EN” in the header, „Polski / English” in the menu, as in the design. */
export function LanguageSwitch({
  variant,
  className,
}: {
  variant: 'short' | 'full';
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
            aria-label={variant === 'short' ? NAMES[language].full : undefined}
            onClick={() => chooseLanguage(language)}
            className={cn(
              'rounded-full px-3 py-1.5 text-[13px] font-semibold',
              variant === 'short' ? 'min-h-8' : 'min-h-10',
              current ? 'bg-chip text-ink' : 'text-muted-foreground hover:text-ink',
            )}
          >
            {NAMES[language][variant]}
          </button>
        );
      })}
    </div>
  );
}
