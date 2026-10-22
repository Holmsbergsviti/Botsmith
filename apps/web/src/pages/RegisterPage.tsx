import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bot } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import GoogleButton from '../components/GoogleButton';
import TelegramButton from '../components/TelegramButton';
import { nextPath } from '../lib/guest';
import { LanguageSwitch, useT, withNodes } from '../i18n';

export default function RegisterPage() {
  const { login, user, isLoading } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const navigate = useNavigate();
  // Coming from "Sign up to publish": go back to the bot, not to the start
  const location = useLocation();
  const after = nextPath(location.state) ?? '/welcome';

  // Signed in from another tab (Telegram opens its link in a new one): carry on here, where the person came from
  useEffect(() => {
    if (!isLoading && user && !user.isGuest) navigate(after, { replace: true });
  }, [user, isLoading, after, navigate]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirm?: string; agreed?: string; form?: string }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const errs: typeof errors = {};
    if (!email) errs.email = t('Email is required');
    if (!password || password.length < 8) errs.password = t('Password must be at least 8 characters');
    if (password !== confirm) errs.confirm = t('Passwords do not match');
    if (!agreed) errs.agreed = t('Please agree to the terms to continue');
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      const res = await authApi.register(email, password, agreed);
      login(res.data.token, res.data.user);
      toast(t('Account created! Welcome to Botsmith 🎉'), 'success');
      navigate(after, { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Registration failed');
      setErrors({ form: msg });
      toast(msg, 'error');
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
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo mt-4">{t('Create your account')}</h1>
          <p className="text-gray-500 mt-2">{t('Start building for free — no credit card required')}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          <TelegramButton divider={!import.meta.env.VITE_GOOGLE_CLIENT_ID} />
          <GoogleButton onDone={() => navigate(after, { replace: true })} />
          <form onSubmit={handleSubmit} className="space-y-5">
            {errors.form && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
                {errors.form}
              </div>
            )}
            <Input
              label={t('Email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              error={errors.email}
              autoComplete="email"
            />
            <Input
              label={t('Password')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('At least 8 characters')}
              error={errors.password}
              autoComplete="new-password"
            />
            <Input
              label={t('Confirm password')}
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={t('Repeat your password')}
              error={errors.confirm}
              autoComplete="new-password"
            />
            <div>
              <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 shrink-0 accent-hob-indigo"
                />
                <span>
                  {withNodes(t('I agree to the {terms} and {privacy}'), {
                    terms: (
                      <Link to="/terms" target="_blank" className="text-hob-indigo font-semibold hover:underline">
                        {t('terms of service')}
                      </Link>
                    ),
                    privacy: (
                      <Link to="/privacy" target="_blank" className="text-hob-indigo font-semibold hover:underline">
                        {t('privacy policy')}
                      </Link>
                    ),
                  })}
                </span>
              </label>
              {errors.agreed && <p className="text-xs text-red-600 mt-1.5">{errors.agreed}</p>}
            </div>
            <Button type="submit" loading={loading} className="w-full" size="lg">
              {t('Create account')}
            </Button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-6">
            {t('Already have an account?')}{' '}
            <Link to="/login" state={location.state} className="text-hob-indigo font-semibold hover:underline">
              {t('Log in')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
