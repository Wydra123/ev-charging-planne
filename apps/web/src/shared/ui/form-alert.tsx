import type { ReactNode } from 'react';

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
