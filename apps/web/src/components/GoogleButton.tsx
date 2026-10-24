import React, { useEffect, useRef } from 'react';
import { authApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Link } from 'react-router-dom';
import { useT, withNodes } from '../i18n';
import { insideTelegram } from '../lib/telegramSdk';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const SCRIPT = 'https://accounts.google.com/gsi/client';

interface GoogleId {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

/** Whether Google sign-in is offered here: a client id is set, and the page is not inside Telegram (Google's sign-in window comes up blank there) */
export const googleOffered = (): boolean => !!CLIENT_ID && !insideTelegram();

/** "Continue with Google". Shows nothing until VITE_GOOGLE_CLIENT_ID is set. `compact` is just the button, to sit beside another one (see SocialSignIn). */
export default function GoogleButton({ onDone, divider = true, compact = false }: { onDone: (isNew: boolean) => void; divider?: boolean; compact?: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const { login } = useAuth();
  const { toast } = useToast();
  const { t, lang } = useT();
  const hidden = !googleOffered();

  useEffect(() => {
    if (hidden || !CLIENT_ID) return;
    const render = () => {
      const google = window.google?.accounts.id;
      if (!google || !holder.current) return;
      google.initialize({
        client_id: CLIENT_ID,
        callback: async ({ credential }) => {
          try {
            const { data } = await authApi.google(credential);
            login(data.token, data.user);
            onDone(data.isNew);
          } catch (err) {
            toast((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Google sign-in failed. Please try again.'), 'error');
          }
        },
      });
      // Google's own button sits invisibly over ours, so a click is a real Google sign-in
      const width = Math.min(400, Math.max(200, Math.round(holder.current.clientWidth)));
      google.renderButton(holder.current, { theme: 'outline', size: 'large', text: 'continue_with', width, locale: lang });
    };
    if (window.google) return render();
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = SCRIPT;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    return () => script?.removeEventListener('load', render);
    // The button is drawn once; language changes reload the page's text, not Google's button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (hidden) return null;
  // One tree whether or not it is `compact`: Google draws its button into the holder once, so the holder must
  // stay the same element when the page switches between the two (it does, when the Telegram button turns up)
  return (
    <div className={!compact && divider ? 'mb-5' : undefined}>
      <div className="group relative mx-auto h-10 w-full max-w-[400px]">
        {/* Google's own button sits invisibly under ours, so a click is a real Google sign-in. Ours is opaque and lets clicks through, which also hides whatever Google draws (a signed-in account's name and picture) */}
        <div ref={holder} className="absolute inset-0 overflow-hidden rounded-xl opacity-[0.01]" />
        <div
          aria-hidden
          className="pointer-events-none relative flex h-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-hob-charcoal shadow-sm transition group-hover:border-hob-indigo/40 group-hover:shadow-md group-active:scale-[0.99]"
        >
          <GoogleLogo />
          {compact ? 'Google' : t('Continue with Google')}
        </div>
      </div>
      {!compact && <GoogleTerms />}
      {!compact && divider && (
        <div className="flex items-center gap-3 mt-5 text-xs text-gray-400">
          <span className="flex-1 h-px bg-gray-200" /> {t('or with email')} <span className="flex-1 h-px bg-gray-200" />
        </div>
      )}
    </div>
  );
}

/** What signing in with Google agrees to */
export function GoogleTerms() {
  const { t } = useT();
  return (
    <p className="text-xs text-gray-500 text-center mt-3">
      {withNodes(t('By continuing with Google you agree to the {terms} and {privacy}.'), {
        terms: <Link to="/terms" className="underline">{t('terms of service')}</Link>,
        privacy: <Link to="/privacy" className="underline">{t('privacy policy')}</Link>,
      })}
    </p>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
