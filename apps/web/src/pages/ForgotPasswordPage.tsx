import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, MailCheck } from 'lucide-react';
import { authApi } from '../lib/api';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { LanguageSwitch, useT } from '../i18n';

/** "Forgot password": asks for the email and sends a one-hour link to choose a new password. */
export default function ForgotPasswordPage() {
  const { t } = useT();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (!email) return setError(t('Email is required'));
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Something went wrong. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-hob-cream flex items-center justify-center px-4 relative">
      <div className="absolute top-4 right-4">
        <LanguageSwitch />
      </div>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 font-serif font-bold text-2xl text-hob-indigo">
            <Bot className="w-8 h-8 text-hob-gold" />
            Botsmith
          </Link>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo mt-4">{t('Forgot your password?')}</h1>
          <p className="text-gray-500 mt-2">{t("Enter your email and we'll send you a link to choose a new one.")}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {sent ? (
            <div className="text-center space-y-3">
              <MailCheck className="w-10 h-10 text-hob-gold mx-auto" />
              <p className="text-gray-700">
                {t('If an account uses that email, a link to choose a new password is on its way. It works for one hour.')}
              </p>
              <p className="text-sm text-gray-500">{t("Didn't get it? Check spam, or look for a message from the Botsmith bot in Telegram.")}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">{error}</div>}
              <Input
                label={t('Email')}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
              />
              <Button type="submit" loading={loading} className="w-full" size="lg">
                {t('Send reset link')}
              </Button>
            </form>
          )}
          <p className="text-center text-sm text-gray-500 mt-6">
            <Link to="/login" className="text-hob-indigo font-semibold hover:underline">
              {t('Back to log in')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
