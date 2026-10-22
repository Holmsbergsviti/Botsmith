import React from 'react';
import GoogleButton, { GoogleTerms, googleOffered } from './GoogleButton';
import TelegramButton, { useTelegramBot } from './TelegramButton';
import { useT } from '../i18n';

/**
 * The ways to sign in without a password: Telegram and Google, side by side when both are there (the
 * labels shorten to fit), each alone at full width otherwise. Ends with the divider above the email form.
 */
export default function SocialSignIn({ onGoogleDone }: { onGoogleDone: (isNew: boolean) => void }) {
  const { t } = useT();
  const telegram = !!useTelegramBot();
  const google = googleOffered();
  if (!telegram && !google) return null;
  const both = telegram && google;
  return (
    <div className="mb-5">
      <div className={both ? 'grid grid-cols-2 gap-3' : undefined}>
        <TelegramButton compact={both} divider={false} />
        <GoogleButton compact={both} divider={false} onDone={onGoogleDone} />
      </div>
      {telegram && both && <p className="text-xs text-gray-500 text-center mt-2">{t('Telegram sends you a link to finish signing in.')}</p>}
      {google && both && <GoogleTerms />}
      <div className="flex items-center gap-3 mt-5 text-xs text-gray-400">
        <span className="flex-1 h-px bg-gray-200" /> {t('or with email')} <span className="flex-1 h-px bg-gray-200" />
      </div>
    </div>
  );
}
