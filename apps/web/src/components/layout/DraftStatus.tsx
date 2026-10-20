import React from 'react';
import { cn } from '../../lib/utils';
import { useT } from '../../i18n';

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
  const { t, locale } = useT();
  const [dot, text, title] = dirty
    ? ['bg-amber-400', t('Unsaved changes'), t('Your changes are only on this screen. Save keeps them as a draft; Publish makes them live.')]
    : !publishedAt
      ? ['bg-gray-300', t('Draft, not live yet'), t('Saved, but people in Telegram see nothing until you Publish.')]
      : unpublished
        ? ['bg-amber-400', t('Draft saved, not live yet'), t('People in Telegram still see the last published version. Publish to update it.')]
        : [
            'bg-emerald-500',
            t('Live since {date}', { date: new Date(publishedAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) }),
            t('What you see here is what people see in Telegram.'),
          ];
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-gray-500', className)} title={title}>
      <span className={cn('w-2 h-2 rounded-full', dot)} aria-hidden />
      {text}
    </span>
  );
}
