import { CloudOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';

import { useConnectionState } from './use-connection-state';

/**
 * Says why the page stays empty when the API cannot be reached (D-50) and offers a new try. Not in
 * the design: built from its warning colours (D-163). `className` places it on the page.
 */
export function ConnectionBanner({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { state, retry } = useConnectionState();

  if (state === 'online') {
    return null;
  }

  const reconnecting = state === 'reconnecting';
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-6 gap-y-4 rounded-xl bg-warn-bg px-5 py-4 text-warn-ink',
        className,
      )}
    >
      <div role="alert" className="flex min-w-[min(100%,16rem)] flex-1 items-start gap-3">
        <CloudOff aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <div>
          <p className="font-semibold">{t('connection.title')}</p>
          <p className="text-[15px]">{t('connection.description')}</p>
        </div>
      </div>
      {/* aria-disabled, not disabled: a disabled button would drop the focus of whoever clicked. */}
      <Button
        variant="outline"
        size="sm"
        aria-disabled={reconnecting}
        onClick={reconnecting ? undefined : retry}
        className="border-warn-ink/40 text-warn-ink hover:bg-warn-ink/10 aria-disabled:cursor-default aria-disabled:opacity-60"
      >
        {reconnecting ? t('connection.reconnecting') : t('connection.retry')}
      </Button>
    </div>
  );
}
