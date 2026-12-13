import type { CSSProperties } from 'react';
import { Toaster as Sonner } from 'sonner';

export function Toaster() {
  return (
    <Sonner
      className="font-sans"
      style={
        {
          '--normal-bg': 'var(--surface)',
          '--normal-text': 'var(--ink)',
          '--normal-border': 'var(--line)',
          '--border-radius': '12px',
        } as CSSProperties
      }
      toastOptions={{ classNames: { description: 'text-muted-foreground!' } }}
    />
  );
}
