import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { loadTelegramSdk } from '../lib/telegramSdk';
import { useT } from '../i18n';

// The Botsmith bot opens this page as a Mini App: Telegram vouches for the
// person, we sign them in (creating an account on first visit), then show the page
// the bot asked for, e.g. /tg?next=/bots/123/flow.

const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');

export default function TelegramEntryPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { t } = useT();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const tg = await loadTelegramSdk();
      if (tg) {
        tg.ready();
        tg.expand();
      }
      if (!tg?.initData) {
        if (!cancelled) setError(t('Open this page from the Botsmith bot in Telegram.'));
        return;
      }
      try {
        const { data } = await authApi.telegram(tg.initData);
        if (cancelled) return;
        login(data.token, data.user);
        navigate(safeNext(params.get('next')), { replace: true });
      } catch (err) {
        const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
        if (!cancelled) setError(message ?? t('Could not sign you in. Close the app and open it again.'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [login, navigate, params]);

  return (
    <div className="min-h-screen bg-hob-cream flex flex-col items-center justify-center gap-4 p-6 text-center">
      <img src="/favicon.svg" alt="" className="w-14 h-14" />
      {error ? (
        <>
          <p className="text-gray-600 max-w-sm">{error}</p>
          <Link to="/login" className="text-sm text-hob-indigo underline">
            {t('Sign in with email instead')}
          </Link>
        </>
      ) : (
        <p className="text-gray-500">{t('Signing you in…')}</p>
      )}
    </div>
  );
}
