import React from 'react';
import { AlertTriangle, Rocket, Save } from 'lucide-react';
import Button from '../ui/Button';
import { useT } from '../../i18n';

/**
 * A bar under the editor's header that says plainly what will happen to the changes:
 * not saved yet (lost if you leave), or saved but not live yet. Nothing shows when all is live.
 */
export default function UnsavedBar({
  dirty,
  unpublished,
  published,
  saving,
  publishing,
  blocked,
  onSave,
  onPublish,
}: {
  dirty: boolean;
  unpublished: boolean;
  published: boolean;
  saving: boolean;
  publishing: boolean;
  /** Something in the draft is invalid, so it can't be saved or published */
  blocked: boolean;
  onSave: () => void;
  onPublish: () => void;
}) {
  const { t } = useT();
  if (!dirty && !(unpublished && published)) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 animate-fade-in"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
      <p className="min-w-0 flex-1 basis-64">
        {dirty ? (
          <>
            <strong>{t('You have unsaved changes.')}</strong>{' '}
            {t('If you leave this page now they are lost. Save draft keeps them; Publish also puts them live.')}
          </>
        ) : (
          <>
            <strong>{t('Saved, but not live yet.')}</strong> {t('People in Telegram still see the last published version. Publish to update it.')}
          </>
        )}
      </p>
      <div className="flex gap-2">
        {dirty && (
          <Button size="sm" variant="ghost" onClick={onSave} loading={saving} disabled={blocked}>
            <Save className="h-4 w-4" /> {t('Save draft')}
          </Button>
        )}
        <Button size="sm" onClick={onPublish} loading={publishing} disabled={blocked}>
          <Rocket className="h-4 w-4" /> {t('Publish')}
        </Button>
      </div>
    </div>
  );
}
