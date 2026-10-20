import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Plus, Radio, Send, Trash2 } from 'lucide-react';
import { botsApi, channelsApi, type ChannelPost } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Spinner from '../components/ui/Spinner';
import { cn } from '../lib/utils';
import { useT } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

const REACTION_CHOICES = ['👍', '❤️', '🔥', '😂', '😮', '👎'];

export default function ChannelsPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { t } = useT();
  const qc = useQueryClient();

  const { data: bot } = useQuery({ queryKey: ['bot', botId], queryFn: () => botsApi.get(botId!).then((r) => r.data.bot), enabled: !!botId });
  const { data, isLoading } = useQuery({
    queryKey: ['channels', botId],
    queryFn: () => channelsApi.list(botId!).then((r) => r.data),
    enabled: !!botId,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['channels', botId] });

  const chats = (data?.chats ?? []).filter((c) => c.isAdmin);
  const [connectName, setConnectName] = useState('');
  const [connecting, setConnecting] = useState(false);

  const [chatId, setChatId] = useState('');
  const [text, setText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [buttons, setButtons] = useState<{ label: string; url: string }[]>([]);
  const [reactions, setReactions] = useState<string[]>(['👍', '🔥']);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [sendAt, setSendAt] = useState(() => toLocalInput(new Date(Date.now() + 60 * 60_000)));
  const [repeat, setRepeat] = useState<'' | 'DAILY' | 'WEEKLY'>('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    if (!chatId && chats.length) setChatId(chats[0]!.id);
  }, [chats, chatId]);

  const connect = async () => {
    setConnecting(true);
    try {
      await channelsApi.connect(botId!, connectName);
      toast(t('Channel connected'), 'success');
      setConnectName('');
      refresh();
    } catch (err) {
      toast(errorMessage(err, t('Could not connect the channel')), 'error');
    } finally {
      setConnecting(false);
    }
  };

  const publish = async () => {
    setPosting(true);
    try {
      const later = when === 'later';
      await channelsApi.post(botId!, {
        chatId,
        text,
        imageUrl: imageUrl.trim() || undefined,
        buttons: buttons.filter((b) => b.label && b.url),
        reactions,
        ...(later ? { sendAt: new Date(sendAt).toISOString(), repeat: repeat || undefined } : {}),
      });
      toast(later ? t('Post scheduled') : t('Posted to the channel'), 'success');
      setText('');
      setImageUrl('');
      setButtons([]);
      refresh();
    } catch (err) {
      toast(errorMessage(err, t('Could not post')), 'error');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? t('Bot')}
        </Link>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-hob-indigo" />
            <h1 className="font-serif text-2xl font-bold text-hob-indigo">{t('Channels')}</h1>
          </div>
          {isLoading ? (
            <Spinner />
          ) : (
            <div className="flex flex-wrap gap-2">
              {chats.map((c) => (
                <span key={c.id} className="inline-flex items-center gap-2 rounded-full bg-hob-indigo/5 px-3 py-1 text-sm">
                  {c.title} {c.username && <span className="text-gray-400">@{c.username}</span>}
                  <button
                    title={t('Disconnect')}
                    className="text-gray-400 hover:text-red-600"
                    onClick={async () => {
                      await channelsApi.remove(botId!, c.id);
                      refresh();
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {!chats.length && <p className="text-sm text-gray-500">{t('No channels yet.')}</p>}
            </div>
          )}
          <div className="rounded-xl bg-gray-50 p-4 space-y-3 text-sm">
            <p className="font-medium text-hob-charcoal">{t('Connect a channel')}</p>
            <ol className="list-decimal pl-5 text-gray-600 space-y-0.5">
              <li>{t('In Telegram, open your channel → Administrators → Add admin → @{bot}', { bot: bot?.username ?? 'your_bot' })}</li>
              <li>{t('Allow it to post messages')}</li>
              <li>{t("Enter the channel's @username here. Private channels connect by themselves once you add the bot.")}</li>
            </ol>
            <div className="flex gap-2">
              <Input id="connect-channel" aria-label={t('Channel username')} placeholder="@mychannel" value={connectName} onChange={(e) => setConnectName(e.target.value)} />
              <Button size="sm" onClick={connect} loading={connecting} disabled={connectName.trim().length < 2}>
                {t('Connect')}
              </Button>
            </div>
          </div>
        </section>

        {chats.length > 0 && (
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 grid md:grid-cols-[1fr_280px] gap-8">
            <div className="space-y-4 min-w-0">
              <h2 className="font-serif text-xl font-bold text-hob-indigo">{t('New post')}</h2>
              <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
                {t('Post to')}
                <select id="post-chat" value={chatId} onChange={(e) => setChatId(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white">
                  {chats.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </label>
              <Textarea id="post-text" label={t('Text')} rows={6} value={text} onChange={(e) => setText(e.target.value)} />
              <Input id="post-image" label={t('Picture (optional)')} type="url" placeholder="https://…" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />

              <div className="space-y-2">
                <p className="text-sm font-medium text-hob-charcoal">{t('Vote buttons')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {REACTION_CHOICES.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => setReactions((r) => (r.includes(emoji) ? r.filter((x) => x !== emoji) : [...r, emoji]))}
                      className={cn('text-lg rounded-lg border px-2.5 py-1', reactions.includes(emoji) ? 'border-hob-indigo bg-hob-indigo/5' : 'border-gray-200 opacity-50')}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500">{t('Readers tap to vote; counts update on the post. Tap again to take a vote back.')}</p>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-hob-charcoal">{t('Link buttons')}</p>
                {buttons.map((b, i) => (
                  <div key={i} className="flex gap-2">
                    <Input aria-label={t('Button label')} placeholder={t('Label')} value={b.label} onChange={(e) => setButtons((all) => all.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                    <Input aria-label={t('Button link')} placeholder="https://…" value={b.url} onChange={(e) => setButtons((all) => all.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                    <button className="p-2 text-gray-400 hover:text-red-600" title={t('Remove')} onClick={() => setButtons((all) => all.filter((_, j) => j !== i))}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {buttons.length < 6 && (
                  <Button size="sm" variant="ghost" onClick={() => setButtons((all) => [...all, { label: '', url: '' }])}>
                    <Plus className="w-3.5 h-3.5" /> {t('Button')}
                  </Button>
                )}
                <p className="text-xs text-gray-500">{t('We count how many people click each link.')}</p>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-hob-charcoal mb-1">{t('When')}</legend>
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2"><input type="radio" name="post-when" checked={when === 'now'} onChange={() => setWhen('now')} /> {t('Now')}</label>
                  <label className="flex items-center gap-2"><input type="radio" name="post-when" checked={when === 'later'} onChange={() => setWhen('later')} /> {t('Later')}</label>
                </div>
                {when === 'later' && (
                  <div className="flex flex-wrap gap-3 items-end">
                    <Input id="post-send-at" label={t('Date and time')} type="datetime-local" value={sendAt} onChange={(e) => setSendAt(e.target.value)} />
                    <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
                      {t('Repeat')}
                      <select id="post-repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as typeof repeat)} className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white">
                        <option value="">{t('Only once')}</option>
                        <option value="DAILY">{t('Every day')}</option>
                        <option value="WEEKLY">{t('Every week')}</option>
                      </select>
                    </label>
                  </div>
                )}
              </fieldset>

              <Button onClick={publish} loading={posting} disabled={!text.trim() || !chatId}>
                <Send className="w-4 h-4" /> {when === 'later' ? t('Schedule post') : t('Post now')}
              </Button>
            </div>

            {/* Preview */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">{t('Preview')}</p>
              <div className="rounded-2xl bg-[#e7ebf0] p-3">
                <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
                  {imageUrl && <img src={imageUrl} alt="" className="w-full max-h-40 object-cover" />}
                  <p className="px-3 py-2 text-sm whitespace-pre-wrap break-words">{text || t('Your post…')}</p>
                </div>
                {reactions.length > 0 && (
                  <div className="mt-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${reactions.length}, minmax(0, 1fr))` }}>
                    {reactions.map((r) => (
                      <span key={r} className="rounded-lg bg-white/80 py-1.5 text-center text-sm">{r}</span>
                    ))}
                  </div>
                )}
                {buttons.filter((b) => b.label).map((b, i) => (
                  <p key={i} className="mt-1 rounded-lg bg-white/80 px-3 py-1.5 text-sm text-center text-sky-700 font-medium">🔗 {b.label}</p>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <h2 className="font-serif text-xl font-bold text-hob-indigo px-4 sm:px-6 py-4 border-b border-gray-100">{t('Posts')}</h2>
          {!data?.posts.length ? (
            <p className="text-center py-6 sm:py-10 text-gray-400 text-sm">{t('No posts yet.')}</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {data.posts.map((p) => (
                <PostRow
                  key={p.id}
                  post={p}
                  onCancel={async () => {
                    await channelsApi.cancel(botId!, p.id);
                    refresh();
                  }}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function PostRow({ post, onCancel }: { post: ChannelPost; onCancel: () => void }) {
  const { t, locale } = useT();
  const status =
    post.status === 'SCHEDULED'
      ? post.repeat
        ? post.repeat === 'DAILY'
          ? t('repeats daily')
          : t('repeats weekly')
        : t('scheduled')
      : post.status === 'FAILED'
        ? t('failed')
        : post.status === 'CANCELED'
          ? t('canceled')
          : t('posted');
  const when = post.status === 'SCHEDULED' ? post.sendAt : (post.sentAt ?? post.createdAt);
  const clicks = post.clicks.reduce((a, b) => a + b, 0);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 sm:px-6 py-3 text-sm">
      <span className="text-gray-500 w-36 shrink-0">{when ? new Date(when).toLocaleString(locale) : ''}</span>
      <span className="flex-1 min-w-0 truncate" title={post.error ?? undefined}>{post.text}</span>
      <span className="text-gray-500 shrink-0">{post.chat?.title}</span>
      {post.reactions.length > 0 && (
        <span className="shrink-0">{post.reactions.map((r, i) => `${r} ${post.votes[i] ?? 0}`).join('  ')}</span>
      )}
      {(post.buttons?.length ?? 0) > 0 && <span className="shrink-0 text-gray-500">{t('{count} clicks', { count: clicks })}</span>}
      <span className={cn('shrink-0 font-medium', post.status === 'FAILED' && 'text-red-600')}>{status}</span>
      {post.status === 'SCHEDULED' && (
        <Button size="sm" variant="ghost" onClick={onCancel}>{t('Cancel')}</Button>
      )}
    </div>
  );
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
