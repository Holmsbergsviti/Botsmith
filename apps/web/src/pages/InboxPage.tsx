import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Eraser, Headset, Play, Send } from 'lucide-react';
import { botsApi, inboxApi, type Conversation } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import ResetDataDialog from '../components/ResetDataDialog';
import { cn } from '../lib/utils';
import { activeLocale, useT } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

const time = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString(activeLocale(), { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(activeLocale());
};

export default function InboxPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { t } = useT();
  const [selected, setSelected] = useState<string | null>(null);
  // Phones show the list or one chat, not both
  const [chatOpen, setChatOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const { data: bot } = useQuery({
    queryKey: ['bot', botId],
    queryFn: () => botsApi.get(botId!).then((r) => r.data.bot),
    enabled: !!botId,
  });
  // Poll so new messages show up without reloading
  const { data, isLoading } = useQuery({
    queryKey: ['conversations', botId],
    queryFn: () => inboxApi.list(botId!).then((r) => r.data.conversations),
    enabled: !!botId,
    refetchInterval: 10000,
  });
  // What is on screen counts as seen; polling keeps it so while the page is open
  const latest = data?.[0]?.lastMessage?.createdAt;
  useEffect(() => {
    if (botId) void botsApi.seen(botId, 'inbox').catch(() => undefined);
  }, [botId, latest]);

  const conversations = data ?? [];
  const waiting = conversations.filter((c) => c.needsHuman).length;

  useEffect(() => {
    if (!selected && conversations.length) setSelected((conversations.find((c) => c.needsHuman) ?? conversations[0])!.botUserId);
  }, [conversations, selected]);

  return (
    <div className="h-screen flex flex-col bg-hob-cream">
      <Navbar />
      {resetting && <ResetDataDialog botId={botId!} preselect={['chats']} onClose={() => setResetting(false)} />}
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? t('Bot')}
        </Link>
        <h1 className="font-serif text-2xl font-bold text-hob-indigo ml-2">{t('Inbox')}</h1>
        {bot && !bot.shared && (
          <button onClick={() => setResetting(true)} className="ml-auto inline-flex items-center gap-1 text-xs text-gray-500 hover:text-red-600">
            <Eraser className="w-3.5 h-3.5" /> {t('Clear…')}
          </button>
        )}
        {waiting > 0 && (
          <span className="text-xs font-semibold bg-teal-100 text-teal-800 rounded-full px-2.5 py-1">{t('{count} waiting for you', { count: waiting })}</span>
        )}
      </div>

      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-2 sm:px-6 pb-2 sm:pb-6">
        <div className="h-full bg-white rounded-2xl border border-gray-100 shadow-sm flex overflow-hidden">
          <aside className={cn('w-full md:w-72 shrink-0 md:border-r border-gray-100 overflow-y-auto', chatOpen && 'hidden md:block')}>
            {isLoading ? (
              <div className="flex justify-center py-12"><Spinner /></div>
            ) : !conversations.length ? (
              <p className="p-6 text-sm text-gray-400">{t('No conversations yet. They appear here when people message your bot.')}</p>
            ) : (
              conversations.map((c) => (
                <ConversationRow
                  key={c.botUserId}
                  c={c}
                  active={c.botUserId === selected}
                  onClick={() => {
                    setSelected(c.botUserId);
                    setChatOpen(true);
                  }}
                />
              ))
            )}
          </aside>
          <section className={cn('flex-1 min-w-0 flex-col', chatOpen ? 'flex' : 'hidden md:flex')}>
            <button
              onClick={() => setChatOpen(false)}
              className="md:hidden flex items-center gap-1 px-3 py-3 text-sm text-gray-600 border-b border-gray-100"
            >
              <ChevronLeft className="w-5 h-5" /> {t('All chats')}
            </button>
            {selected ? (
              <Thread botId={botId!} botUserId={selected} />
            ) : (
              <p className="m-auto text-sm text-gray-400">{t('Pick a conversation.')}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function ConversationRow({ c, active, onClick }: { c: Conversation; active: boolean; onClick: () => void }) {
  const { t } = useT();
  return (
    <button
      onClick={onClick}
      className={cn('w-full text-left px-4 py-3 border-b border-gray-50 hover:bg-gray-50', active && 'bg-hob-cream')}
    >
      <div className="flex items-center gap-2">
        <span className="font-medium text-sm text-hob-charcoal truncate flex-1">{c.name}</span>
        {c.lastMessage && <span className="text-[11px] text-gray-400">{time(c.lastMessage.createdAt)}</span>}
      </div>
      <div className="flex items-center gap-2 mt-0.5">
        <span className="text-xs text-gray-500 truncate flex-1">
          {c.lastMessage ? `${c.lastMessage.direction === 'OUT' ? `${t('You')}: ` : ''}${c.lastMessage.text}` : ''}
        </span>
        {c.needsHuman && <Headset className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
      </div>
    </button>
  );
}

function Thread({ botId, botUserId }: { botId: string; botUserId: string }) {
  const { toast } = useToast();
  const { t } = useT();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['conversation', botId, botUserId],
    queryFn: () => inboxApi.get(botId, botUserId).then((r) => r.data),
    refetchInterval: 5000,
  });

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [data?.messages.length]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['conversation', botId, botUserId] });
    qc.invalidateQueries({ queryKey: ['conversations', botId] });
  };

  const send = async () => {
    if (!text.trim()) return;
    setSending(true);
    try {
      await inboxApi.reply(botId, botUserId, text);
      setText('');
      refresh();
    } catch (err) {
      toast(errorMessage(err, t('Message not sent')), 'error');
    } finally {
      setSending(false);
    }
  };

  const resume = async () => {
    try {
      await inboxApi.resume(botId, botUserId);
      toast(t('The bot is answering this person again'), 'success');
      refresh();
    } catch {
      toast(t('Could not resume the bot'), 'error');
    }
  };

  if (isLoading || !data) return <div className="m-auto"><Spinner /></div>;
  const { user, messages } = data;

  return (
    <>
      <header className="flex items-center gap-3 px-5 py-3 border-b border-gray-100">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-hob-charcoal truncate">
            {user.name} {user.username && <span className="font-normal text-gray-400">@{user.username}</span>}
          </p>
          <div className="flex flex-wrap gap-1 mt-0.5">
            {user.tags.map((tag) => (
              <span key={tag} className="text-[11px] px-2 py-0.5 rounded-full bg-pink-50 text-pink-700">#{tag}</span>
            ))}
            {user.blocked && <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-50 text-red-700">{t('blocked the bot')}</span>}
          </div>
        </div>
        {user.needsHuman && (
          <Button size="sm" variant="ghost" onClick={resume} title={t('Let the bot answer this person again')}>
            <Play className="w-3.5 h-3.5" /> {t('Resume bot')}
          </Button>
        )}
      </header>

      {user.needsHuman && (
        <p className="px-5 py-2 text-xs bg-teal-50 text-teal-800">
          {t('This person asked for a human. The bot is paused for them until you resume it.')}
        </p>
      )}

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2 bg-[#f4f6f8]">
        {messages.map((m) => (
          <div key={m.id} className={cn('flex', m.direction === 'OUT' ? 'justify-end' : 'justify-start')}>
            <div
              className={cn(
                'max-w-[70%] rounded-2xl px-3 py-1.5 text-sm whitespace-pre-wrap shadow-sm',
                m.direction === 'IN' ? 'bg-white rounded-bl-sm' : m.byOperator ? 'bg-hob-indigo text-white rounded-br-sm' : 'bg-sky-100 rounded-br-sm',
              )}
            >
              {m.text}
              <span className={cn('block text-[10px] mt-0.5', m.direction === 'OUT' && m.byOperator ? 'text-white/60' : 'text-gray-400')}>
                {m.direction === 'OUT' ? (m.byOperator ? t('You') : t('Bot')) : ''} {time(m.createdAt)}
              </span>
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>

      <form
        className="flex gap-2 px-4 py-3 border-t border-gray-100"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={user.blocked ? t('This person blocked the bot') : t('Write a reply…')}
          disabled={user.blocked}
          className="flex-1 px-3 py-2 rounded-xl bg-gray-100 text-sm outline-none focus:ring-2 focus:ring-hob-indigo/20"
        />
        <Button type="submit" size="sm" loading={sending} disabled={!text.trim() || user.blocked}>
          <Send className="w-4 h-4" /> {t('Send')}
        </Button>
      </form>
    </>
  );
}
