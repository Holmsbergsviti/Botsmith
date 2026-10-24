import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useT } from '../i18n';

/**
 * "Back" to the page you came from, or to Your bots when this page was opened directly. Inside Telegram there is no
 * browser back button, so the pages reached from the menu carry their own.
 */
export default function BackButton({ fallback = '/dashboard' }: { fallback?: string }) {
  const { t } = useT();
  const navigate = useNavigate();
  const back = () => {
    // The router numbers its history entries: 0 is the first page opened in this tab
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(fallback);
  };
  return (
    <button type="button" onClick={back} className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-hob-indigo">
      <ChevronLeft className="w-4 h-4" /> {t('Back')}
    </button>
  );
}
