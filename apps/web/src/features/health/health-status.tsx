import { useTranslation } from 'react-i18next';

import { useHealth } from './use-health';

export function HealthStatus() {
  const { t } = useTranslation();
  const { data, isPending, isError } = useHealth();

  if (isPending) {
    return <p className="text-slate-500">{t('health.checking')}</p>;
  }

  if (isError) {
    return <StatusLine label={t('health.api')} value={t('health.unavailable')} ok={false} />;
  }

  return (
    <div className="flex flex-col gap-1">
      <StatusLine label={t('health.api')} value={t('health.ok')} ok />
      <StatusLine
        label={t('health.db')}
        value={data.db === 'ok' ? t('health.ok') : t('health.error')}
        ok={data.db === 'ok'}
      />
    </div>
  );
}

function StatusLine({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <p className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`size-2.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-red-500'}`}
      />
      <span className="font-medium">{label}:</span> {value}
    </p>
  );
}
