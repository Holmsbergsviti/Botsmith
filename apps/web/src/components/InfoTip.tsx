import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { useT } from '../i18n';

/** A small "What is this?" button that opens a short plain-words explanation. */
export default function InfoTip({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block align-middle">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t('What is this?')}
        aria-expanded={open}
        className="text-gray-400 hover:text-hob-indigo"
      >
        <Info className="w-4 h-4" />
      </button>
      {open && (
        <span className="absolute left-0 top-6 z-20 w-64 animate-scale-in rounded-xl bg-white border border-gray-200 shadow-lg p-3 text-xs font-normal normal-case tracking-normal text-gray-600">
          {children}
        </span>
      )}
    </span>
  );
}
