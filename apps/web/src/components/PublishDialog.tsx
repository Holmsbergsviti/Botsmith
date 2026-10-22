import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Check, Copy, ExternalLink, Rocket, X } from 'lucide-react';
import { botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Button from './ui/Button';
import { useT } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

/** Asks for the Telegram bot token only now, at the end, and walks through getting one from @BotFather. */
export default function PublishDialog({ botId, onClose }: { botId: string; onClose: () => void }) {
  const { t } = useT();
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [liveAs, setLiveAs] = useState<string | null>(null);
  // What was collected while trying the bot out (test chat, test sign-ups) is cleared as it goes live, unless unticked
  const [startFresh, setStartFresh] = useState(true);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText('/newbot');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(t('Could not copy. Type /newbot in the chat instead.'), 'error');
    }
  };

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await botsApi.connect(botId, token.trim(), startFresh);
      qc.invalidateQueries({ queryKey: ['bot', botId] });
      qc.invalidateQueries({ queryKey: ['bots'] });
      setLiveAs(data.bot.username ?? '');
    } catch (err) {
      setError(errorMessage(err, t('Could not connect')));
    } finally {
      setBusy(false);
    }
  };

  // Someone building as a guest signs up first; the draft comes with them, and this dialog opens again after
  if (user?.isGuest) {
    const next = { next: `/bots/${botId}?publish=1` };
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4 animate-fade-in" role="dialog" aria-modal="true" onClick={onClose}>
        <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 animate-sheet-up sm:animate-scale-in" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-start justify-between mb-4">
            <h2 className="font-serif text-xl font-bold text-hob-indigo">{t('Sign up to publish')}</h2>
            <button onClick={onClose} aria-label={t('Close')} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-sm text-gray-600 mb-2">{t('Your bot is ready to try. To put it on Telegram, make a free account so it is kept safe, then add its bot key.')}</p>
          <p className="text-sm text-gray-500 mb-5">{t('Your draft comes with you.')}</p>
          <div className="flex flex-col gap-2">
            <Button className="w-full" onClick={() => navigate('/register', { state: next })}>
              {t('Create a free account')}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => navigate('/login', { state: next })}>
              {t('I already have an account')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4 animate-fade-in" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto animate-sheet-up sm:animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-4">
          <h2 className="font-serif text-xl font-bold text-hob-indigo">{liveAs === null ? t('Publish to Telegram') : t('Your bot is live! 🚀')}</h2>
          <button onClick={onClose} aria-label={t('Close')} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {liveAs !== null ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">{t('Everything you built is now live. Share the link and people can start chatting.')}</p>
            {liveAs && (
              <a href={`https://t.me/${liveAs}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-hob-indigo underline">
                t.me/{liveAs} <ExternalLink className="w-4 h-4" />
              </a>
            )}
            <Button className="w-full" onClick={onClose}>
              {t('Done')}
            </Button>
          </div>
        ) : (
          <form onSubmit={publish} className="space-y-5">
            <p className="text-sm text-gray-500">{t('Your bot is a draft. To put it on Telegram it needs its own bot key. It takes about a minute.')}</p>
            <Step n={1} title={t('Open @BotFather in Telegram')}>
              <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-hob-indigo underline">
                @BotFather <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </Step>
            <Step n={2} title={t('Send this message and follow its questions')}>
              <div className="flex items-center gap-2">
                <code className="bg-gray-100 rounded-lg px-3 py-1.5 text-sm">/newbot</code>
                <Button type="button" size="sm" variant="ghost" onClick={copy}>
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? t('Copied') : t('Copy')}
                </Button>
              </div>
            </Step>
            <Step n={3} title={t('Paste the bot key it gives you')}>
              <input
                aria-label={t('Bot key')}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="1234567890:ABCdef…"
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-hob-indigo"
              />
              {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
            </Step>
            <label className="flex items-start gap-2.5 text-sm text-gray-600 cursor-pointer">
              <input type="checkbox" className="mt-0.5" checked={startFresh} onChange={(e) => setStartFresh(e.target.checked)} />
              <span>
                <span className="font-medium text-hob-charcoal">{t('Start fresh')}</span>
                {' · '}
                {t('Clear the chats, submissions and statistics from my testing when it goes live.')}
              </span>
            </label>
            <Button type="submit" className="w-full" loading={busy} disabled={!token.trim()}>
              <Rocket className="w-4 h-4" /> {t('Check and publish')}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="shrink-0 w-6 h-6 rounded-full bg-hob-indigo text-white text-xs font-bold flex items-center justify-center mt-0.5">{n}</span>
      <div className="flex-1 space-y-2">
        <p className="text-sm font-semibold text-hob-charcoal">{title}</p>
        {children}
      </div>
    </div>
  );
}
