import { Tabs as TabsPrimitive } from 'radix-ui';
import { type ComponentProps, createContext, useContext } from 'react';

import { cn } from '@/lib/utils';

type TabsVariant = 'segmented' | 'line';

const TabsVariantContext = createContext<TabsVariant>('segmented');

const LIST_STYLES: Record<TabsVariant, string> = {
  segmented: 'grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-chip p-1',
  line: 'flex gap-1 border-b border-line px-4 pt-3',
};

const TRIGGER_STYLES: Record<TabsVariant, string> = {
  segmented:
    'rounded-[9px] px-3 text-sm data-[state=active]:bg-surface data-[state=active]:shadow-[0_1px_3px_rgba(0,0,0,0.12)]',
  line: 'border-b-3 border-transparent px-3.5 text-[15px] data-[state=active]:border-ink',
};

function Tabs(props: ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" {...props} />;
}

function TabsList({
  className,
  variant = 'segmented',
  ...props
}: ComponentProps<typeof TabsPrimitive.List> & { variant?: TabsVariant }) {
  return (
    <TabsVariantContext value={variant}>
      <TabsPrimitive.List
        data-slot="tabs-list"
        data-variant={variant}
        className={cn(LIST_STYLES[variant], className)}
        {...props}
      />
    </TabsVariantContext>
  );
}

function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  const variant = useContext(TabsVariantContext);
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        'min-h-11 font-semibold text-muted-foreground transition-colors data-[state=active]:text-ink',
        TRIGGER_STYLES[variant],
        className,
      )}
      {...props}
    />
  );
}

function TabsContent(props: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
