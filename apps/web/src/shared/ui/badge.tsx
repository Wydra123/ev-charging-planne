import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex w-fit shrink-0 items-center rounded-full', {
  variants: {
    variant: {
      cta: 'bg-cta font-bold text-cta-ink',
      warn: 'bg-warn-bg font-semibold text-warn-ink',
    },
    size: {
      default: 'px-2.5 py-1 text-xs',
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
