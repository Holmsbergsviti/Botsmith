import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Send } from 'lucide-react';
import { authApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { loadTelegramSdk, type TelegramWebApp } from '../lib/telegramSdk';
import GoogleButton from '../components/GoogleButton';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import { useT } from '../i18n';

// The Botsmith bot opens this page as a Mini App, e.g. /tg?next=/bots/123/flow.
// Someone already signed in goes straight on. Everyone else chooses how to sign in:
// their Telegram account (Telegram vouches for them, an account is made on first visit),
// Google, or email.

const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');

export default function TelegramEntryPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, isLoading, login } = useAuth();
  const { t } = useT();
  const next = safeNext(params.get('next'));
  const [tg, setTg] = useState<TelegramWebApp | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadTelegramSdk().then((sdk) => {
      if (sdk) {
        sdk.ready();
        sdk.expand();
      }
      setTg(sdk);
    });
  }, []);

  if (user) return <Navigate to={next} replace />;
  if (isLoading || tg === undefined) {
    return (
      <div className="min-h-screen bg-hob-cream flex items-center justify-center">
        <Spinner className="w-8 h-8" />
      </div>
    );
  }

  const withTelegram = async () => {
    if (!tg?.initData) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await authApi.telegram(tg.initData);
      login(data.token, data.user);
      navigate(next, { replace: true });
    } catch (err) {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(message ?? t('Could not sign you in. Close the app and open it again.'));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-hob-cream flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="text-center mb-8">
          <img src="/favicon.svg" alt="" className="w-14 h-14 mx-auto mb-4" />
          <h1 className="font-serif text-2xl font-bold text-hob-indigo">{t('Choose how to continue')}</h1>
          <p className="text-gray-500 text-sm mt-2">{t('Use the account you prefer. You can change it later.')}</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          {tg?.initData && (
            <Button className="w-full" size="lg" loading={busy} onClick={withTelegram}>
              <Send className="w-4 h-4" /> {t('Continue with Telegram')}
            </Button>
          )}
          <GoogleButton divider={false} onDone={() => navigate(next, { replace: true })} />
          <Link to="/login" state={{ from: { pathname: next } }} className="block">
            <Button variant="ghost" className="w-full" size="lg">
              <Mail className="w-4 h-4" /> {t('Log in with email')}
            </Button>
          </Link>
          {tg?.initData && (
            <p className="text-xs text-gray-500 text-center pt-1">
              {t('Signed up with Google? Google sign-in does not work inside Telegram.')}{' '}
              <button type="button" className="underline" onClick={() => tg.openLink(`${window.location.origin}/login`)}>
                {t('Open Botsmith in your browser')}
              </button>
            </p>
          )}
          {!tg?.initData && <p className="text-xs text-gray-500 text-center pt-1">{t('Open this page from the Botsmith bot in Telegram to use your Telegram account.')}</p>}
          {error && <p className="text-sm text-red-600 text-center" role="alert">{error}</p>}
        </div>
      </div>
    </div>
  );
}
