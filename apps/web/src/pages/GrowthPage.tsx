import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Gift, Trophy } from 'lucide-react';
import { botsApi, channelsApi, growthApi, type Giveaway } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Spinner from '../components/ui/Spinner';
import { cn } from '../lib/utils';
import { useT, withNodes } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function GrowthPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { t } = useT();
  const qc = useQueryClient();
  const { data: bot } = useQuery({ queryKey: ['bot', botId], queryFn: () => botsApi.get(botId!).then((r) => r.data.bot), enabled: !!botId });
  const { data: chatsData } = useQuery({ queryKey: ['channels', botId], queryFn: () => channelsApi.list(botId!).then((r) => r.data), enabled: !!botId });
  const { data: giveaways, isLoading } = useQuery({
    queryKey: ['giveaways', botId],
    queryFn: () => growthApi.giveaways(botId!).then((r) => r.data.giveaways),
    enabled: !!botId,
  });
  const { data: referrals } = useQuery({ queryKey: ['referrals', botId], queryFn: () => growthApi.referrals(botId!).then((r) => r.data), enabled: !!botId });
  const refresh = () => qc.invalidateQueries({ queryKey: ['giveaways', botId] });

  const chats = (chatsData?.chats ?? []).filter((c) => c.isAdmin);
  const [chatId, setChatId] = useState('');
  const [prize, setPrize] = useState('');
  const [description, setDescription] = useState('');
  const [winnersCount, setWinnersCount] = useState(1);
  const [endsAt, setEndsAt] = useState(() => toLocalInput(new Date(Date.now() + 3 * 86_400_000)));
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!chatId && chats.length) setChatId(chats[0]!.id);
  }, [chats, chatId]);

  const create = async () => {
    setSaving(true);
    try {
      await growthApi.createGiveaway(botId!, {
        chatId,
        prize,
        description: description.trim() || undefined,
        winnersCount,
        endsAt: new Date(endsAt).toISOString(),
      });
      toast(t('Giveaway posted'), 'success');
      setPrize('');
      setDescription('');
      refresh();
    } catch (err) {
      toast(errorMessage(err, t('Could not start the giveaway')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast(done, 'success');
      refresh();
    } catch (err) {
      toast(errorMessage(err, t('Something went wrong')), 'error');
    }
  };

  const refLink = `https://t.me/${bot?.username ?? 'your_bot'}?start=r<${t('their Telegram id')}>`;

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? t('Bot')}
        </Link>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-hob-indigo" />
            <h1 className="font-serif text-2xl font-bold text-hob-indigo">{t('Giveaways')}</h1>
          </div>
          <p className="text-sm text-gray-600">
            {t(
              "Post a giveaway to your channel or group. Only members can join, and winners are checked again when they're drawn, so people who join and leave straight away can't win. Winners are announced in the chat and messaged by your bot.",
            )}
          </p>
          {!chats.length ? (
            <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              {withNodes(t('Connect a channel or add your bot to a group first, on the {page} page.'), {
                page: (
                  <Link className="text-hob-indigo underline" to={`/bots/${botId}/channels`}>
                    {t('Channels')}
                  </Link>
                ),
              })}
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
                {t('Post to')}
                <select id="giveaway-chat" value={chatId} onChange={(e) => setChatId(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white">
                  {chats.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </label>
              <Input id="giveaway-prize" label={t('Prize')} placeholder={t('A year of Telegram Premium')} value={prize} onChange={(e) => setPrize(e.target.value)} />
              <div className="sm:col-span-2">
                <Textarea id="giveaway-description" label={t('Details (optional)')} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <Input
                id="giveaway-winners"
                label={t('Number of winners')}
                type="number"
                min={1}
                max={100}
                value={winnersCount}
                onChange={(e) => setWinnersCount(Math.min(100, Math.max(1, Math.floor(Number(e.target.value) || 1))))}
              />
              <Input id="giveaway-ends" label={t('Draw winners on')} type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
              <div>
                <Button onClick={create} loading={saving} disabled={!prize.trim() || !chatId}>
                  <Gift className="w-4 h-4" /> {t('Post giveaway')}
                </Button>
              </div>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <h2 className="font-serif text-xl font-bold text-hob-indigo px-4 sm:px-6 py-4 border-b border-gray-100">{t('Your giveaways')}</h2>
          {isLoading ? (
            <div className="p-6"><Spinner /></div>
          ) : !giveaways?.length ? (
            <p className="text-center py-6 sm:py-10 text-gray-400 text-sm">{t('No giveaways yet.')}</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {giveaways.map((g) => (
                <GiveawayRow
                  key={g.id}
                  giveaway={g}
                  onEnd={() => act(() => growthApi.endGiveaway(botId!, g.id), t('Winners drawn'))}
                  onCancel={() => act(() => growthApi.cancelGiveaway(botId!, g.id), t('Giveaway canceled'))}
                />
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-hob-indigo" />
            <h2 className="font-serif text-xl font-bold text-hob-indigo">{t('Referrals')}</h2>
          </div>
          <p className="text-sm text-gray-600">
            {withNodes(
              t(
                "Everyone who uses your bot has their own invite link. Put {ref_link} in a message in your flow to show it, and {referrals} to show how many people they've brought. Use \"Check an answer\" on {field} to reward people who invite enough friends.",
              ),
              {
                ref_link: <code className="bg-gray-100 rounded px-1">{'{{ref_link}}'}</code>,
                referrals: <code className="bg-gray-100 rounded px-1">{'{{referrals}}'}</code>,
                field: <code className="bg-gray-100 rounded px-1">referrals</code>,
              },
            )}
          </p>
          <p className="text-xs text-gray-500 break-all">{t('Links look like {link}', { link: refLink })}</p>
          {referrals && (
            <div>
              <p className="text-sm text-gray-500 mb-2">
                {referrals.total === 1
                  ? t('1 person joined through an invite link.')
                  : t('{count} people joined through an invite link.', { count: referrals.total })}
              </p>
              {referrals.leaders.length > 0 && (
                <ol className="space-y-1 text-sm">
                  {referrals.leaders.map((l, i) => (
                    <li key={l.id} className="flex gap-3">
                      <span className="w-6 text-gray-400">{i + 1}.</span>
                      <span className="flex-1">{l.name} {l.username && <span className="text-gray-400">@{l.username}</span>}</span>
                      <span className="font-medium">{t('{count} invited', { count: l.invited })}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function GiveawayRow({ giveaway: g, onEnd, onCancel }: { giveaway: Giveaway; onEnd: () => void; onCancel: () => void }) {
  const { t, locale } = useT();
  const status =
    g.status === 'RUNNING'
      ? t('ends {date}', { date: new Date(g.endsAt).toLocaleString(locale) })
      : g.status === 'ENDED'
        ? t('ended')
        : t('canceled');
  return (
    <div className="px-4 sm:px-6 py-3 text-sm space-y-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-medium flex-1 min-w-0 truncate">🎁 {g.prize}</span>
        <span className="text-gray-500">{g.chat.title}</span>
        <span className="text-gray-500">{t('{count} taking part', { count: g._count.entries })}</span>
        <span className={cn('font-medium', g.status === 'RUNNING' && 'text-emerald-700')}>{status}</span>
        {g.status === 'RUNNING' && (
          <>
            <Button size="sm" variant="ghost" onClick={onEnd}>{t('Draw now')}</Button>
            <Button size="sm" variant="ghost" onClick={onCancel}>{t('Cancel')}</Button>
          </>
        )}
      </div>
      {g.winners && (
        <p className="text-gray-600">🏆 {g.winners.length ? g.winners.map((w) => w.name).join(', ') : t('Nobody could be drawn')}</p>
      )}
    </div>
  );
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
