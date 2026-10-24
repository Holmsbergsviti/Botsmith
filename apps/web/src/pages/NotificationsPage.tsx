import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bell, CheckCheck, CreditCard, Info, PauseCircle, Users } from 'lucide-react';
import { notificationsApi, type Notice } from '../lib/api';
import { noticeText } from '../lib/noticeText';
import { cn } from '../lib/utils';
import Navbar from '../components/layout/Navbar';
import BackButton from '../components/BackButton';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import { useT } from '../i18n';

const ICONS: Record<string, React.ReactNode> = {
  bot_pausing: <PauseCircle className="w-5 h-5" />,
  bot_paused: <PauseCircle className="w-5 h-5" />,
  key_problem: <AlertTriangle className="w-5 h-5" />,
  usage_warning: <Users className="w-5 h-5" />,
  usage_limit: <Users className="w-5 h-5" />,
  payment_failed: <CreditCard className="w-5 h-5" />,
  subscription_ending: <CreditCard className="w-5 h-5" />,
  plan_ended: <CreditCard className="w-5 h-5" />,
  card_missing: <CreditCard className="w-5 h-5" />,
};
const URGENT = new Set(['key_problem', 'payment_failed', 'bot_paused', 'usage_limit', 'plan_ended']);

/** The account inbox: what the owner should know about their bots and plan. Botsmith only tells; it never changes anything by itself. */
export default function NotificationsPage() {
  const { t, locale } = useT();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list().then((r) => r.data),
    refetchInterval: 60_000,
  });
  const markRead = useMutation({
    mutationFn: (ids?: string[]) => notificationsApi.read(ids),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const notices = data?.notifications ?? [];
  const unread = data?.unread ?? 0;

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <BackButton />
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo">{t('Notifications')}</h1>
          {unread > 0 && (
            <Button size="sm" variant="ghost" onClick={() => markRead.mutate(undefined)} loading={markRead.isPending}>
              <CheckCheck className="w-4 h-4" /> {t('Mark all as read')}
            </Button>
          )}
        </div>
        <p className="text-gray-500 mb-6 sm:mb-8">
          {t('Things you should know about your bots and your plan. We only tell you here: nothing changes unless you change it.')}
        </p>

        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner className="w-8 h-8" /></div>
        ) : !notices.length ? (
          <div className="text-center py-20 text-gray-500">
            <div className="inline-flex rounded-2xl bg-hob-indigo/10 p-4 text-hob-indigo mb-4"><Bell className="w-8 h-8" /></div>
            <p className="font-semibold text-hob-charcoal">{t('Nothing here yet')}</p>
            <p className="text-sm">{t("If a bot is about to pause, a payment fails or you reach a limit, you'll see it here.")}</p>
          </div>
        ) : (
          <ul className="space-y-3 animate-fade-up">
            {notices.map((n) => (
              <NoticeCard key={n.id} notice={n} locale={locale} onOpen={() => !n.readAt && markRead.mutate([n.id])} />
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

function NoticeCard({ notice, locale, onOpen }: { notice: Notice; locale: string; onOpen: () => void }) {
  const { t } = useT();
  const { title, body } = noticeText(notice, t, locale);
  const unread = !notice.readAt;
  const urgent = URGENT.has(notice.kind);
  const content = (
    <div className={cn('flex gap-3 rounded-2xl border bg-white p-4 sm:p-5 shadow-sm transition-colors', unread ? 'border-hob-indigo/30' : 'border-gray-100', notice.link && 'hover:border-hob-indigo')}>
      <span className={cn('mt-0.5 shrink-0 rounded-xl p-2', urgent ? 'bg-red-50 text-red-600' : 'bg-hob-indigo/10 text-hob-indigo')}>{ICONS[notice.kind] ?? <Info className="w-5 h-5" />}</span>
      <div className="min-w-0 flex-1">
        <p className={cn('text-hob-charcoal', unread ? 'font-semibold' : 'font-medium')}>{title}</p>
        {body && <p className="mt-0.5 text-sm text-gray-600">{body}</p>}
        <p className="mt-1.5 text-xs text-gray-400">{new Date(notice.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })}</p>
      </div>
      {unread && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-hob-indigo" aria-label={t('Unread')} />}
    </div>
  );
  return (
    <li>
      {notice.link ? (
        <Link to={notice.link} onClick={onOpen} className="block">{content}</Link>
      ) : (
        <button type="button" onClick={onOpen} className="block w-full text-left">{content}</button>
      )}
    </li>
  );
}
