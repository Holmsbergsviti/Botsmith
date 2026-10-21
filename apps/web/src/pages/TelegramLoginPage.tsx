import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/ui/Spinner';
import { useT } from '../i18n';

// The page the Botsmith bot's "Sign in to Botsmith" button opens: /tg-login?code=...
// It swaps the short-lived code for a sign-in and goes to the dashboard.

export default function TelegramLoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const { t } = useT();
  const [error, setError] = useState<string | null>(null);
  const code = params.get('code');

  useEffect(() => {
    if (!code) {
      setError(t('This sign-in link has expired. Tap Continue with Telegram again.'));
      return;
    }
    authApi
      .telegramCode(code)
      .then(({ data }) => {
        login(data.token, data.user);
        navigate('/dashboard', { replace: true });
      })
      .catch((err) => setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Could not sign you in. Close the app and open it again.')));
    // Runs once for the code in the link
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  return (
    <div className="min-h-screen bg-hob-cream flex flex-col items-center justify-center px-4 text-center gap-4">
      {error ? (
        <>
          <p className="text-red-600 max-w-sm" role="alert">{error}</p>
          <Link to="/login" className="text-hob-indigo font-semibold hover:underline">{t('Back to log in')}</Link>
        </>
      ) : (
        <Spinner className="w-8 h-8" />
      )}
    </div>
  );
}
