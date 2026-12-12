import type { ReactNode } from 'react';

/** The heading every screen of the design opens with: a mono eyebrow, the title and a lead line. */
export function PageHeader({
  eyebrow,
  title,
  lead,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      {eyebrow && (
        <p className="font-mono text-[13px] tracking-[0.06em] text-muted-foreground uppercase">
          {eyebrow}
        </p>
      )}
      <h1 className="max-w-[860px] font-display text-[46px] leading-[1.08] font-semibold tracking-[-0.02em] text-balance">
        {title}
      </h1>
      {lead && <p className="text-muted-foreground">{lead}</p>}
    </div>
  );
}
