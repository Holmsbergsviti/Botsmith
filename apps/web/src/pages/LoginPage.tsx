import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Bot } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import SocialSignIn from '../components/SocialSignIn';
import { nextPath } from '../lib/guest';
import { LanguageSwitch, useT } from '../i18n';

export default function LoginPage() {
  const { login, user, isLoading } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const from = nextPath(location.state) ?? (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/dashboard';

  // Signed in from another tab (Telegram opens its link in a new one): carry on here, where the person came from
  useEffect(() => {
    if (!isLoading && user && !user.isGuest) navigate(from, { replace: true });
  }, [user, isLoading, from, navigate]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const errs: typeof errors = {};
    if (!email) errs.email = t('Email is required');
    if (!password) errs.password = t('Password is required');
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      const res = await authApi.login(email, password);
      login(res.data.token, res.data.user);
      toast(t('Welcome back!'), 'success');
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Login failed');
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
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo mt-4">{t('Welcome back')}</h1>
          <p className="text-gray-500 mt-2">{t('Log in to your account')}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          <SocialSignIn onGoogleDone={(isNew) => navigate(isNew && !nextPath(location.state) ? '/welcome' : from, { replace: true })} />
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
              placeholder="••••••••"
              error={errors.password}
              autoComplete="current-password"
            />
            <div className="-mt-2 text-right">
              <Link to="/forgot-password" className="text-sm text-hob-indigo hover:underline">
                {t('Forgot password?')}
              </Link>
            </div>
            <Button type="submit" loading={loading} className="w-full" size="lg">
              {t('Log in')}
            </Button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-6">
            {t("Don't have an account?")}{' '}
            <Link to="/register" state={location.state} className="text-hob-indigo font-semibold hover:underline">
              {t('Sign up free')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
