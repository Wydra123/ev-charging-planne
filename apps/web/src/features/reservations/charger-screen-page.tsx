import { useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { useNow } from '@/features/energy/use-now';
import { ApiError } from '@/lib/api/errors';
import { Button } from '@/shared/ui/button';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { useChargerScreen } from './use-charger-screen';

const SECOND_MS = 1000;

/**
 * `/chargers/:id/screen`: the charger's screen for the demo (D-199), with the arrival code that
 * the check-in takes (D-149) and a countdown to the next one. A real charger would show it itself.
 * Public and without the app's header, like the screen on site.
 */
export function ChargerScreenPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const screen = useChargerScreen(id);
  // Each second, for the countdown.
  const now = useNow(SECOND_MS);
  const codeLabelId = useId();
  useDocumentTitle(
    screen.data
      ? t('chargerScreen.titleOf', { code: screen.data.chargerCode })
      : t('chargerScreen.title'),
  );

  const validUntil = screen.data ? Date.parse(screen.data.validUntil) : undefined;
  const expired = validUntil !== undefined && now >= validUntil;
  const { refetch } = screen;
  // The code has changed on the charger: fetch the new one.
  useEffect(() => {
    if (expired) {
      void refetch();
    }
  }, [expired, refetch]);

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-hero p-6 text-hero-ink">
      <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-[28px] border border-hero-ink/15 bg-hero-ink/5 px-6 py-9 text-center">
        <p className="font-mono text-[13px] tracking-[0.12em] text-hero-ink/70 uppercase">
          {t('chargerScreen.label')}
        </p>
        {screen.isPending ? (
          <p role="status">{t('chargerScreen.loading')}</p>
        ) : screen.isError ? (
          <ScreenError error={screen.error} onRetry={() => void refetch()} />
        ) : (
          <>
            <p className="font-display text-3xl font-semibold">{screen.data.chargerCode}</p>
            <div className="flex flex-col items-center gap-2">
              <p id={codeLabelId} className="text-sm text-hero-ink/70">
                {t('chargerScreen.codeLabel')}
              </p>
              <p
                aria-labelledby={codeLabelId}
                aria-live="polite"
                className="rounded-2xl bg-cta px-6 py-2 font-mono text-[64px] leading-tight font-semibold tracking-[0.2em] text-cta-ink tabular-nums"
              >
                {screen.data.code}
              </p>
            </div>
            <p className="text-sm text-hero-ink/70 tabular-nums">
              {t('chargerScreen.changesIn', {
                time: countdown(Math.max(0, (validUntil ?? now) - now)),
              })}
            </p>
          </>
        )}
      </div>
      <p className="max-w-md text-center text-sm text-hero-ink/70">{t('chargerScreen.demo')}</p>
    </main>
  );
}

function ScreenError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { t } = useTranslation();
  // The API answers 400 for an id that is not a UUID and 404 for an unknown one.
  const unknown =
    error instanceof ApiError && (error.code === 'NOT_FOUND' || error.code === 'VALIDATION_ERROR');
  if (unknown) {
    return <p role="alert">{t('chargerScreen.notFound')}</p>;
  }
  return (
    <div role="alert" className="flex flex-col items-center gap-3">
      <p>{t('chargerScreen.error')}</p>
      <Button variant="default" size="sm" onClick={onRetry}>
        {t('chargerScreen.retry')}
      </Button>
    </div>
  );
}

/** „3:12”: minutes and seconds left, rounded up so it reads 0:00 only when the code changes. */
function countdown(ms: number): string {
  const seconds = Math.ceil(ms / SECOND_MS);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
