import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { useT } from '../../i18n';

export interface MoreMenuItem {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}

/** A "⋯" button that opens a list of labelled actions; picking one closes it. */
export default function MoreMenu({ items, className = '' }: { items: MoreMenuItem[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
    };
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={t('More actions')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="p-2 rounded-lg text-gray-600 hover:bg-gray-100"
      >
        <MoreHorizontal className="w-5 h-5" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 z-50 w-56 rounded-xl bg-white shadow-lg border border-gray-100 py-1">
          {items.map((item) => (
            <button
              key={item.label}
              role="menuitem"
              type="button"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm text-left disabled:opacity-40 hover:bg-gray-50 ${
                item.danger ? 'text-red-600' : 'text-hob-charcoal'
              }`}
            >
              <span className="text-gray-500">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
