import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useT } from '../../i18n';

/** Shown to someone building without an account: their draft is only theirs in this browser until they sign up */
export default function GuestChip({ className }: { className?: string }) {
  const { user } = useAuth();
  const { t } = useT();
  const location = useLocation();
  if (!user?.isGuest) return null;
  return (
    <Link
      to="/register"
      state={{ next: location.pathname + location.search }}
      title={t('You are building without an account. Sign up to keep your draft and publish it.')}
      className={`inline-flex items-center rounded-full bg-hob-gold/20 px-2.5 py-1 text-xs font-semibold text-hob-charcoal hover:bg-hob-gold/30 whitespace-nowrap ${className ?? ''}`}
    >
      {t('Guest draft · Sign up to keep it')}
    </Link>
  );
}
