import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { useT } from '../i18n';

/** A "?" button for a builder's header: opens a short explanation of what is on the screen. */
export default function EditorHelp({ kind }: { kind: 'flow' | 'app' }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const points =
    kind === 'flow'
      ? [
          t('Steps is your bot\'s conversation from top to bottom. Click a step to change it in the panel on the right.'),
          t('Add a step with the + between steps. Each step has a toolbar to move, copy or delete it.'),
          t('A Start step is a door into the conversation, like the /start command. A bot can have several.'),
          t('Map shows the same conversation as a diagram, handy for branches.'),
          t('The Test chat lets you talk to your bot right here, without Telegram.'),
          t('Save draft keeps your changes for later. Publish makes them live. The bar under the top tells you what is not saved or not live yet.'),
        ]
      : [
          t('The middle is your page, as people will see it inside Telegram. Click a block to change it in the panel on the right.'),
          t('Add a block with the + anywhere on the page. Each block has a toolbar to move, copy or delete it.'),
          t('Start from a template to get a ready page, then change the texts, prices and photos.'),
          t('Button text is what shows next to the message box in Telegram, to open this page.'),
          t('Save draft keeps your changes for later. Publish makes them live. The bar under the top tells you what is not saved or not live yet.'),
        ];
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title={t('How this screen works')}
        aria-label={t('How this screen works')}
        className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-hob-indigo"
      >
        <HelpCircle className="w-4 h-4" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4 animate-fade-in" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto animate-sheet-up sm:animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-3">
              <h2 className="font-serif text-xl font-bold text-hob-indigo">{kind === 'flow' ? t('How the flow builder works') : t('How the app builder works')}</h2>
              <button onClick={() => setOpen(false)} aria-label={t('Close')} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="space-y-2.5 text-sm text-gray-600">
              {points.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-hob-indigo" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
