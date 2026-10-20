import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useT } from '../../i18n';

/**
 * A panel that slides up from the bottom on phones, over a dimmed backdrop.
 * Tapping the backdrop, the close button or pressing Escape closes it.
 */
export default function Sheet({
  open,
  title,
  onClose,
  children,
  tall,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Use most of the screen (editing, chat) instead of fitting the content */
  tall?: boolean;
  footer?: React.ReactNode;
}) {
  const { t } = useT();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-black/30 animate-[fadeIn_150ms_ease-out]" aria-label={t('Close')} onClick={onClose} />
      <div
        className={`relative flex flex-col bg-white rounded-t-2xl shadow-[0_-8px_30px_rgba(0,0,0,0.15)] animate-[sheetUp_200ms_ease-out] ${tall ? 'h-[88vh]' : 'max-h-[80vh]'}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex justify-center pt-2">
          <span className="w-10 h-1 rounded-full bg-gray-200" />
        </div>
        <div className="flex items-center justify-between px-4 pb-2 pt-1 border-b border-gray-100">
          <h2 className="text-base font-semibold text-hob-indigo">{title}</h2>
          <button className="p-2 -mr-2 text-gray-500" aria-label={t('Close')} onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
        {footer && <div className="border-t border-gray-100 p-3">{footer}</div>}
      </div>
    </div>
  );
}
