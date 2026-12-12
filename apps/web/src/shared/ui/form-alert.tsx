import type { ReactNode } from 'react';

/** Why a form could not be sent, e.g. a wrong password; read out as soon as it appears. */
export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-md border border-err-bd bg-err-bg px-3 py-2.5 text-sm font-semibold text-err-ink"
    >
      {children}
    </p>
  );
}
