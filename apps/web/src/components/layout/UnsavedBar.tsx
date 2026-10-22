import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useT } from '../../i18n';

/**
 * A bar under the editor's header that says plainly what will happen to the changes. Drafts save by themselves, so
 * the only time changes can be lost is when something in the draft is invalid and cannot be saved yet: then the bar
 * says what to fix, in full. Otherwise it only reminds that a draft that was published once is not live yet.
 * Nothing shows when all is live.
 */
export default function UnsavedBar({
  dirty,
  unpublished,
  published,
  problem,
}: {
  dirty: boolean;
  unpublished: boolean;
  published: boolean;
  /** What is wrong with the draft, already in the reader's language: it can't be saved or published until fixed */
  problem?: string | null;
}) {
  const { t } = useT();
  if (!problem && !(published && (dirty || unpublished))) return null;
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 text-sm animate-fade-in ${problem ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}
    >
      <AlertTriangle className={`h-4 w-4 shrink-0 ${problem ? 'text-red-600' : 'text-amber-600'}`} aria-hidden />
      <p className="min-w-0 flex-1 basis-64 break-words">
        {problem ? (
          <>
            <strong>{dirty ? t('Not saved yet.') : t('Needs fixing.')}</strong> {problem}{' '}
            {dirty && t('Until it is fixed this draft is not saved, and leaving now loses these changes.')}
          </>
        ) : (
          <>
            <strong>{t('Saved, but not live yet.')}</strong> {t('People in Telegram still see the last published version. Publish to update it.')}
          </>
        )}
      </p>
    </div>
  );
}
