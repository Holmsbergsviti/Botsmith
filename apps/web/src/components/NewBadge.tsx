import React from 'react';
import { cn } from '../lib/utils';
import { useT } from '../i18n';

/** A small round count for things that are new since you last looked: 1, 3, 10, 99+. Nothing shows at zero. */
export default function NewBadge({ count, className }: { count?: number; className?: string }) {
  const { t } = useT();
  if (!count || count < 1) return null;
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-hob-indigo px-1.5 text-[11px] font-bold leading-none text-white tabular-nums animate-scale-in',
        className,
      )}
      aria-label={t('{count} new', { count })}
      title={t('{count} new', { count })}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
