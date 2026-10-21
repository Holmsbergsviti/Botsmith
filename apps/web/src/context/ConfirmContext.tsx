import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import Button from '../components/ui/Button';
import { useT, withNodes } from '../i18n';

interface ConfirmOptions {
  message: string;
  title?: string;
  /** The button that goes ahead, named for what it does ("Delete bot"), not "OK" */
  confirmLabel?: string;
  /** Red button and a warning icon, for things that can't be undone */
  danger?: boolean;
  /** A second check for things that can't be undone: the button stays off until this is typed (not case-sensitive) */
  requireText?: string;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/** Our own "Are you sure?" box, instead of the browser's plain one. `await confirm({ ... })` gives true or false. */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const [pending, setPending] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);
  const [typed, setTyped] = useState('');
  const cancelButton = useRef<HTMLButtonElement>(null);
  const typedInput = useRef<HTMLInputElement>(null);

  const confirm = useCallback<Confirm>((options) => new Promise((resolve) => {
    setTyped('');
    setPending({ options, resolve });
  }), []);

  const close = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  useEffect(() => {
    if (!pending) return;
    // With a word to type, the cursor starts in the box; otherwise on the safe choice
    (typedInput.current ?? cancelButton.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        pending.resolve(false);
        setPending(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending]);

  const options = pending?.options;
  const matches = !options?.requireText || typed.trim().toLowerCase() === options.requireText.trim().toLowerCase();
  const Icon = options?.danger ? AlertTriangle : HelpCircle;
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 animate-fade-in" role="alertdialog" aria-modal="true" onClick={() => close(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className={`mb-4 inline-flex rounded-xl p-3 ${options.danger ? 'bg-red-50 text-red-600' : 'bg-hob-indigo/10 text-hob-indigo'}`}>
              <Icon className="h-6 w-6" />
            </div>
            <h2 className="font-serif text-xl font-bold text-hob-indigo">{options.title ?? t('Are you sure?')}</h2>
            <p className="mt-2 text-sm text-gray-600">{options.message}</p>
            {options.requireText && (
              <label className="mt-4 block text-sm text-gray-600">
                {withNodes(t('Type {name} to confirm'), { name: <strong className="break-all text-hob-charcoal">{options.requireText}</strong> })}
                <input
                  ref={typedInput}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && matches) close(true);
                  }}
                  autoComplete="off"
                  spellCheck={false}
                  className="mt-1.5 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-hob-charcoal outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
                />
              </label>
            )}
            <div className="mt-6 flex gap-3">
              <button
                ref={cancelButton}
                type="button"
                onClick={() => close(false)}
                className="flex-1 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                {t('Cancel')}
              </button>
              <Button className="flex-1" variant={options.danger ? 'danger' : 'primary'} disabled={!matches} onClick={() => close(true)}>
                {options.confirmLabel ?? t('Confirm')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used inside ConfirmProvider');
  return confirm;
}
