import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useT } from '../../i18n';

/**
 * A bar under the editor's header that says plainly what will happen to the changes. Drafts save by themselves, so
 * the only time changes can be lost is when something in the draft is invalid and cannot be saved yet. Otherwise the
 * bar only reminds that a draft that was published once is not live yet. Nothing shows when all is live.
 */
export default function UnsavedBar({
  dirty,
  unpublished,
  published,
  blocked,
}: {
  dirty: boolean;
  unpublished: boolean;
  published: boolean;
  /** Something in the draft is invalid, so it can't be saved or published */
  blocked: boolean;
}) {
  const { t } = useT();
  const stuck = dirty && blocked;
  if (!stuck && !(published && (dirty || unpublished))) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 animate-fade-in"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
      <p className="min-w-0 flex-1 basis-64">
        {stuck ? (
          <>
            <strong>{t('Not saved yet.')}</strong> {t('Something in the draft needs fixing before it can be saved. If you leave now, these changes are lost.')}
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
