import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, ExternalLink, Rocket, Send, X } from 'lucide-react';
import { authApi, botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Button from './ui/Button';
import { useT } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

/**
 * Whether this is a phone or tablet. There a link is only handed to the Telegram app when it is tapped: opening a
 * blank tab first and sending it to Telegram afterwards (which works on a computer) leaves a blank page instead.
 */
const onTouchDevice = (): boolean => {
  try {
    return window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  } catch {
    return false;
  }
};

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

  // Botsmith can create the bot for them: one tap, they confirm in Telegram and own the bot
  const { data: info } = useQuery({ queryKey: ['telegram-bot-info'], queryFn: () => authApi.telegramBotInfo().then((r) => r.data), staleTime: 60_000, retry: false });
  const managed = !!info?.managed;
  const [creating, setCreating] = useState<{ url: string; username: string; since: number } | null>(null);
  const [starting, setStarting] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const touch = onTouchDevice();
  // While they confirm in Telegram, look at the bot every couple of seconds until it is live (for up to 30 minutes)
  const { data: current } = useQuery({
    queryKey: ['bot', botId],
    queryFn: () => botsApi.get(botId).then((r) => r.data.bot),
    enabled: !!creating,
    refetchInterval: creating ? 2000 : false,
  });
  useEffect(() => {
    if (!creating) return;
    if (current && current.practice === false) {
      qc.invalidateQueries({ queryKey: ['bots'] });
      setLiveAs(current.username ?? creating.username);
    } else if (Date.now() - creating.since > 30 * 60_000) {
      setCreating(null);
      setError(t('That took too long. Try again, or use a bot key.'));
    }
  }, [current, creating, qc, t]);

  // After a little while without news, point at the way out
  const [, tick] = useState(0);
  useEffect(() => {
    if (!creating) return;
    const timer = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(timer);
  }, [creating]);
  const slow = !!creating && Date.now() - creating.since > 45_000;

  const createInTelegram = async () => {
    setStarting(true);
    setError('');
    // On a computer: a tab opened now, while the tap still counts, and pointed at Telegram once the link is ready.
    // On a phone the person taps "Open Telegram" themselves once it is ready
    const tab = onTouchDevice() ? null : window.open('', '_blank');
    try {
      const { data } = await botsApi.managedLink(botId, {});
      setCreating({ url: data.url, username: data.username, since: Date.now() });
      if (tab) tab.location.href = data.url;
    } catch (err) {
      tab?.close();
      setError(errorMessage(err, t('Could not start')));
    } finally {
      setStarting(false);
    }
  };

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
      const { data } = await botsApi.connect(botId, token.trim());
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
            <p className="text-sm text-gray-500">
              {t('The chats and sign-ups from your testing are still counted. To clear them, use Reset in')}{' '}
              <Link to={`/bots/${botId}/analytics`} onClick={onClose} className="font-semibold text-hob-indigo underline">{t('Analytics')}</Link>.
            </p>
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
          <div className="space-y-5">
            {managed && !showKey && (
              <>
                {creating ? (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-600">
                      {touch
                        ? t('Tap the button to open Telegram. Confirm your new bot there, then come back: this page goes live by itself.')
                        : t('Telegram should be open with your new bot ready. Confirm it there and this page goes live by itself.')}
                    </p>
                    <p className="text-sm">
                      <span className="text-gray-500">{t('Its username')}: </span>
                      <span className="font-semibold text-hob-charcoal">@{creating.username}</span>
                    </p>
                    {touch ? (
                      <a
                        href={creating.url}
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#229ED9] text-sm font-semibold text-white shadow-sm active:scale-[0.99]"
                      >
                        <Send className="w-4 h-4" /> {t('Open Telegram')}
                      </a>
                    ) : (
                      <a href={creating.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-hob-indigo underline">
                        {t('Open Telegram again')} <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <p className="text-xs text-gray-400 animate-pulse">{t('Waiting for Telegram…')}</p>
                    {slow && <p className="text-sm text-amber-700">{t('Nothing happened in Telegram? You can use a bot key instead.')}</p>}
                    <button type="button" className="text-sm text-gray-500 underline hover:text-hob-indigo" onClick={() => { setCreating(null); setShowKey(true); }}>
                      {t('Use a bot key instead')}
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-gray-600">{t('Botsmith creates your bot in Telegram for you. You confirm one screen and the bot is yours, with everything you built on it.')}</p>
                    {error && <p className="text-sm text-red-600">{error}</p>}
                    <Button type="button" className="w-full" loading={starting} onClick={createInTelegram}>
                      <Send className="w-4 h-4" /> {t('Create my bot in Telegram')}
                    </Button>
                    <button type="button" className="block mx-auto text-sm text-gray-500 underline hover:text-hob-indigo" onClick={() => setShowKey(true)}>
                      {t('I already have a bot key')}
                    </button>
                  </>
                )}
              </>
            )}
            {(!managed || showKey) && (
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
              <Button type="submit" className="w-full" loading={busy} disabled={!token.trim()}>
                <Rocket className="w-4 h-4" /> {t('Check and publish')}
              </Button>
            </form>
            )}
          </div>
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
