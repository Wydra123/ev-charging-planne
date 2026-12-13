import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/** A pill that narrows a list in the panel (design `Admin`); the pressed one is filled. */
export function FilterChip({
  pressed,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'type' | 'aria-pressed'> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'min-h-8.5 rounded-full border px-3 text-[13px] font-semibold',
        pressed ? 'border-sel-bg bg-sel-bg text-sel-ink' : 'border-line hover:border-ink',
        className,
      )}
      {...props}
    />
  );
}
