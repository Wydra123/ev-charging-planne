import { useHealth } from './use-health';

export function HealthStatus() {
  const { data, isPending, isError } = useHealth();

  if (isPending) {
    return <p className="text-slate-500">Sprawdzanie połączenia…</p>;
  }

  if (isError) {
    return <StatusLine label="API" value="niedostępne" ok={false} />;
  }

  return (
    <div className="flex flex-col gap-1">
      <StatusLine label="API" value="ok" ok />
      <StatusLine label="DB" value={data.db === 'ok' ? 'ok' : 'błąd'} ok={data.db === 'ok'} />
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
