import React from 'react';
import { useConfirm } from '../context/ConfirmContext';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Crown } from 'lucide-react';
import { botsApi, membershipsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import { cn } from '../lib/utils';
import { useT, withNodes } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function MembersPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { t, locale } = useT();
  const qc = useQueryClient();
  const { data: bot } = useQuery({ queryKey: ['bot', botId], queryFn: () => botsApi.get(botId!).then((r) => r.data.bot), enabled: !!botId });
  const { data, isLoading } = useQuery({
    queryKey: ['memberships', botId],
    queryFn: () => membershipsApi.list(botId!).then((r) => r.data),
    enabled: !!botId,
  });

  const cancel = async (id: string, name: string) => {
    const ok = await confirm({
      message: t("Stop {name}'s subscription? They keep access until the month they paid for ends.", { name }),
      confirmLabel: t('Stop subscription'),
      danger: true,
    });
    if (!ok) return;
    try {
      await membershipsApi.cancel(botId!, id);
      toast(t('Subscription canceled'), 'success');
      qc.invalidateQueries({ queryKey: ['memberships', botId] });
    } catch (err) {
      toast(errorMessage(err, t('Could not cancel')), 'error');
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
            <Crown className="w-5 h-5 text-hob-indigo" />
            <h1 className="font-serif text-2xl font-bold text-hob-indigo">{t('Paid members')}</h1>
          </div>
          <p className="text-sm text-gray-600">
            {withNodes(
              t(
                "People who subscribed through a {block} block in your flow. Telegram charges them in Stars every 30 days until they cancel; when a payment doesn't come, they're removed from your members-only chat.",
              ),
              { block: <strong>{t('Paid membership')}</strong> },
            )}
          </p>
          {data && (
            <div className="flex gap-6">
              <Stat label={t('Active members')} value={data.summary.active} />
              <Stat label={t('Stars a month')} value={`${data.summary.starsPerMonth} ⭐`} />
            </div>
          )}
          {!isLoading && !data?.memberships.length && (
            <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              {withNodes(t('No members yet. Add a Paid membership block in the {builder} and publish.'), {
                builder: (
                  <Link className="text-hob-indigo underline" to={`/bots/${botId}/flow`}>
                    {t('flow builder')}
                  </Link>
                ),
              })}
            </p>
          )}
        </section>

        {isLoading ? (
          <Spinner />
        ) : data && data.memberships.length > 0 ? (
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
            {data.memberships.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 sm:px-6 py-3 text-sm">
                <span className="flex-1 min-w-0 truncate font-medium">
                  {m.name} {m.username && <span className="text-gray-400 font-normal">@{m.username}</span>}
                </span>
                <span className="text-gray-500">{m.title} · {m.amount} ⭐</span>
                <span className={cn(m.status === 'ACTIVE' ? 'text-emerald-700' : 'text-gray-400')}>
                  {m.status !== 'ACTIVE'
                    ? t('ended')
                    : m.renews
                      ? t('paid until {date}', { date: new Date(m.expiresAt).toLocaleDateString(locale) })
                      : t('ends {date}, not renewing', { date: new Date(m.expiresAt).toLocaleDateString(locale) })}
                </span>
                {m.status === 'ACTIVE' && m.renews && (
                  <Button size="sm" variant="ghost" onClick={() => cancel(m.id, m.name)}>
                    {t('Stop renewing')}
                  </Button>
                )}
              </div>
            ))}
          </section>
        ) : null}
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-2xl font-bold text-hob-indigo">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}
