import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bot } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../lib/api';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { LanguageSwitch, useT } from '../i18n';

/** Opened from the reset link: choose a new password, then carry on signed in. */
export default function ResetPasswordPage() {
  const { t } = useT();
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const code = params.get('code') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (password.length < 8) errs.password = t('Password must be at least 8 characters');
    if (password !== confirm) errs.confirm = t('Passwords do not match');
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    try {
      const res = await authApi.resetPassword(code, password);
      login(res.data.token, res.data.user);
      toast(t('Password changed. You are signed in.'), 'success');
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      setErrors({ form: (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Something went wrong. Please try again.') });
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
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo mt-4">{t('Choose a new password')}</h1>
          <p className="text-gray-500 mt-2">{t("You'll be signed out on your other devices.")}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {!code ? (
            <p className="text-gray-700 text-center">{t('This link has expired or was already used. Ask for a new one.')}</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errors.form && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">{errors.form}</div>}
              <Input
                label={t('New password')}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('At least 8 characters')}
                error={errors.password}
                autoComplete="new-password"
                autoFocus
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
              <Button type="submit" loading={loading} className="w-full" size="lg">
                {t('Save new password')}
              </Button>
            </form>
          )}
          <p className="text-center text-sm text-gray-500 mt-6">
            <Link to="/forgot-password" className="text-hob-indigo font-semibold hover:underline">
              {t('Get a new link')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
