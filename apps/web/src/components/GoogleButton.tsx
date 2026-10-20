import React, { useEffect, useRef } from 'react';
import { authApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Link } from 'react-router-dom';
import { useT, withNodes } from '../i18n';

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

/** "Continue with Google". Shows nothing until VITE_GOOGLE_CLIENT_ID is set. */
export default function GoogleButton({ onDone }: { onDone: (isNew: boolean) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const { login } = useAuth();
  const { toast } = useToast();
  const { t, lang } = useT();

  useEffect(() => {
    if (!CLIENT_ID) return;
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
      google.renderButton(holder.current, { theme: 'outline', size: 'large', text: 'continue_with', width: 320, locale: lang });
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

  if (!CLIENT_ID) return null;
  return (
    <div className="mb-5">
      <div ref={holder} className="flex justify-center" />
      <p className="text-xs text-gray-500 text-center mt-3">
        {withNodes(t('By continuing with Google you agree to the {terms} and {privacy}.'), {
          terms: <Link to="/terms" className="underline">{t('terms of service')}</Link>,
          privacy: <Link to="/privacy" className="underline">{t('privacy policy')}</Link>,
        })}
      </p>
      <div className="flex items-center gap-3 mt-5 text-xs text-gray-400">
        <span className="flex-1 h-px bg-gray-200" /> {t('or with email')} <span className="flex-1 h-px bg-gray-200" />
      </div>
    </div>
  );
}
