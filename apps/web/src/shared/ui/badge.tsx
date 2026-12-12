import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

// After shadcn/ui's Badge, cut down to the design's pills: „Najczystszy z 3 dni”, „Niepełne dane”.
const badgeVariants = cva('inline-flex w-fit shrink-0 items-center rounded-full', {
  variants: {
    variant: {
      /** Good news, e.g. the cleanest day. */
      cta: 'bg-cta font-bold text-cta-ink',
      /** Something to keep in mind, e.g. a day with part of its forecast missing. */
      warn: 'bg-warn-bg font-semibold text-warn-ink',
    },
    size: {
      default: 'px-2.5 py-1 text-xs',
      /** The label of a section, e.g. „NAJCZYSTSZY DZIEŃ”. */
      lg: 'px-3 py-1.5 text-[13px] tracking-[0.02em]',
    },
  },
  defaultVariants: { variant: 'cta', size: 'default' },
});

function Badge({
  className,
  variant,
  size,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Badge };
