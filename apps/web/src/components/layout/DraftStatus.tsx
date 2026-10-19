import React from 'react';
import { cn } from '../../lib/utils';

/**
 * Where the builder's changes are: only on this screen (unsaved), saved as a draft
 * that Telegram doesn't show yet, or live. Save keeps a draft; Publish makes it live.
 */
export default function DraftStatus({
  dirty,
  unpublished,
  publishedAt,
  className,
}: {
  dirty: boolean;
  unpublished: boolean;
  publishedAt: string | null | undefined;
  className?: string;
}) {
  const [dot, text, title] = dirty
    ? ['bg-amber-400', 'Unsaved changes', 'Your changes are only on this screen. Save keeps them as a draft; Publish makes them live.']
    : !publishedAt
      ? ['bg-gray-300', 'Draft, not live yet', 'Saved, but people in Telegram see nothing until you Publish.']
      : unpublished
        ? ['bg-amber-400', 'Draft saved, not live yet', 'People in Telegram still see the last published version. Publish to update it.']
        : ['bg-emerald-500', `Live since ${new Date(publishedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}`, 'What you see here is what people see in Telegram.'];
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-gray-500', className)} title={title}>
      <span className={cn('w-2 h-2 rounded-full', dot)} aria-hidden />
      {text}
    </span>
  );
}
