import { useId } from 'react';
import { useTranslation } from 'react-i18next';

const HOUR_OPTIONS = [1, 2, 3, 4, 5, 6] as const;

/** „Ile godzin ładowania?”: whole hours from 1 to 6 as a row of pressed / not pressed buttons. */
export function HoursPicker({
  hours,
  onChange,
}: {
  hours: number;
  onChange: (hours: number) => void;
}) {
  const { t } = useTranslation();
  const headingId = useId();

  return (
    <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-4.5 rounded-2xl border border-line bg-surface p-6">
      <div>
        <h2 id={headingId} className="font-display text-[22px] font-semibold">
          {t('window.hours.title')}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{t('window.hours.hint')}</p>
      </div>
      <div role="group" aria-labelledby={headingId} className="grid grid-cols-6 gap-2">
        {HOUR_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === hours}
            onClick={() => onChange(option)}
            className="min-h-13 rounded-xl border border-line font-display text-lg font-semibold transition-colors aria-pressed:border-sel-bg aria-pressed:bg-sel-bg aria-pressed:text-sel-ink"
          >
            {t('window.hours.option', { hours: option })}
          </button>
        ))}
      </div>
      <p className="border-t border-line pt-4 text-[13px] text-muted-foreground">
        {t('window.hours.note')}
      </p>
    </div>
  );
}
