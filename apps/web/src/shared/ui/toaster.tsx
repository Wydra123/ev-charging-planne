import type { CSSProperties } from 'react';
import { Toaster as Sonner } from 'sonner';

/**
 * Where toasts appear, e.g. „Zarezerwowano”. sonner's own colour variables point at the theme's
 * tokens, so toasts follow the palette and the light or dark mode without a theme of their own.
 */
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
