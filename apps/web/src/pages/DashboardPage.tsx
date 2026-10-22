import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, Bot, Zap, ZapOff } from 'lucide-react';
import { PLANS, formatUsd } from '@hob/flow';
import { authApi, botsApi, type Bot as BotInfo, type User } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Spinner from '../components/ui/Spinner';
import Navbar from '../components/layout/Navbar';
import { LiveDot } from '../components/UsageMeter';
import NewBadge from '../components/NewBadge';
import { useT } from '../i18n';

export default function DashboardPage() {
  const { toast } = useToast();
  const { t } = useT();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['bots'],
    queryFn: () => botsApi.list().then((r) => r.data.bots),
  });
  // Shares its cache with the Account page, which keeps the numbers up to date
  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: () => authApi.me().then((r) => r.data.user),
    refetchInterval: 60_000,
  });
  const drafts = data?.filter((b) => b.practice) ?? [];
  const published = data?.filter((b) => !b.practice) ?? [];

  const handleToggle = async (id: string, isActive: boolean) => {
    try {
      if (isActive) {
        await botsApi.pause(id);
        toast(t('Bot paused'), 'info');
      } else {
        await botsApi.activate(id);
        toast(t('Bot activated! 🚀'), 'success');
      }
      refetch();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Failed to toggle bot status');
      toast(msg, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="flex min-h-10 items-center justify-between gap-4 mb-6 sm:mb-8">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo">{t('Your bots')}</h1>
          {data && data.length > 0 && (
            <Link
              to="/welcome"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-hob-indigo px-4 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-px hover:bg-indigo-900 hover:shadow-md active:translate-y-0"
            >
              <Plus className="w-4 h-4" /> {t('New bot')}
            </Link>
          )}
        </div>

        {me?.bill && !me.isGuest && data && data.length > 0 && <UsageStrip user={me} />}

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Spinner className="w-10 h-10" />
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-8 animate-fade-up">
            {published.length > 0 && (
              <BotSection title={t('Published')} hint={t('Live in Telegram')}>
                {published.map((bot) => (
                  <BotRow key={bot.id} bot={bot} onToggle={handleToggle} />
                ))}
              </BotSection>
            )}
            {drafts.length > 0 && (
              <BotSection title={t('Drafts')} hint={t('Build and test here, publish when you are ready')}>
                {drafts.map((bot) => (
                  <BotRow key={bot.id} bot={bot} onToggle={handleToggle} />
                ))}
              </BotSection>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

/** This month's cost and audience at a glance; the Account page has the full breakdown. */
function UsageStrip({ user }: { user: User }) {
  const { t, locale } = useT();
  const plan = user.plan ?? 'FREE';
  const limit = user.peopleLimit === undefined ? PLANS.FREE.peopleLimit : user.peopleLimit;
  const people = user.peopleCount ?? 0;
  return (
    <Link
      to="/account#plan"
      className="group mb-8 flex items-center gap-4 rounded-2xl border border-gray-100 bg-white px-4 py-3.5 shadow-sm transition-all hover:-translate-y-px hover:shadow-md sm:px-5"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm text-gray-500">{t('Charged so far, last 30 days')}</p>
          <LiveDot />
        </div>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
          <span className="font-serif text-2xl font-bold tabular-nums text-hob-indigo">{formatUsd(user.bill?.total ?? 0)}</span>
          <span className="text-sm text-gray-500">
            {limit === null
              ? t('{count} people', { count: people })
              : t('{used} of {limit} people', { used: people.toLocaleString(locale), limit: limit.toLocaleString(locale) })}
            {' · '}
            {PLANS[plan].name}
          </span>
        </p>
      </div>
      <span className="hidden shrink-0 text-sm font-medium text-hob-indigo sm:inline">{t('See details')}</span>
      <ChevronRight className="h-5 w-5 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function BotSection({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline gap-2 px-1">
        <h2 className="font-serif text-lg font-bold text-hob-indigo">{title}</h2>
        <p className="truncate text-sm text-gray-400">{hint}</p>
      </div>
      <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">{children}</ul>
    </section>
  );
}

interface BotRowProps {
  bot: Pick<BotInfo, 'id' | 'name' | 'username' | 'isActive' | 'userCount' | 'shared' | 'duplicate' | 'practice' | 'keyProblem' | 'autoPaused' | 'news' | 'createdAt'>;
  onToggle: (id: string, isActive: boolean) => void;
}

/** One bot: a calm row you click to open, with a single action on the right. */
function BotRow({ bot, onToggle }: BotRowProps) {
  const { t, locale } = useT();
  const status = bot.keyProblem
    ? { label: t('Key problem'), dot: 'bg-red-500' }
    : bot.practice
    ? { label: t('Draft'), dot: 'bg-hob-gold' }
    : bot.isActive
      ? { label: t('Live'), dot: 'bg-green-500' }
      : { label: bot.autoPaused ? t('Paused, not used for 30 days') : t('Paused'), dot: 'bg-gray-400' };
  const note = bot.practice ? null : bot.duplicate ? t('Second copy') : bot.shared ? t('Shared with you') : null;

  return (
    <li className="group relative flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-4 transition-colors hover:bg-hob-cream/60">
      {/* The whole row opens the bot; the action button sits above it */}
      <Link to={`/bots/${bot.id}`} className="absolute inset-0" aria-label={bot.name} />
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-hob-indigo/10 font-serif text-lg font-bold text-hob-indigo">
        {(bot.name.trim()[0] ?? '?').toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-semibold text-hob-charcoal">
          <span className="truncate">{bot.name}</span>
          <NewBadge count={(bot.news?.submissions ?? 0) + (bot.news?.inbox ?? 0)} className="shrink-0" />
        </p>
        <p className="mt-0.5 flex items-center gap-2 text-sm text-gray-500">
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${status.dot}`} />
            {status.label}
          </span>
          {bot.username && <span className="hidden truncate text-gray-400 sm:inline">@{bot.username}</span>}
          {note && <span className="hidden text-gray-400 sm:inline">· {note}</span>}
          {/* Tells apart bots that share a name */}
          <span className="hidden text-gray-400 sm:inline">· {t('Created {date}', { date: new Date(bot.createdAt).toLocaleDateString(locale) })}</span>
        </p>
      </div>
      {!bot.practice && (
        <p className="hidden shrink-0 text-sm text-gray-500 md:block">
          {bot.userCount === 1 ? t('1 user') : t('{count} users', { count: bot.userCount ?? 0 })}
        </p>
      )}
      <div className="relative z-10 shrink-0">
        {bot.keyProblem ? (
          <Link
            to={`/bots/${bot.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100"
          >
            {t('Fix the key')}
          </Link>
        ) : bot.practice ? (
          <Link
            to={`/bots/${bot.id}?publish=1`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-hob-indigo px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-900"
          >
            <Zap className="w-4 h-4" /> {t('Publish')}
          </Link>
        ) : (
          <button
            onClick={() => onToggle(bot.id, bot.isActive)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gray-200 px-3.5 text-sm font-medium text-gray-600 transition-colors hover:border-hob-indigo/40 hover:text-hob-indigo"
          >
            {bot.isActive ? <ZapOff className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
            {bot.isActive ? t('Pause') : t('Activate')}
          </button>
        )}
      </div>
      <ChevronRight className="hidden h-5 w-5 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 sm:block" />
    </li>
  );
}

function EmptyState() {
  const { t } = useT();
  return (
    <div className="text-center py-24">
      <div className="bg-hob-indigo/10 text-hob-indigo p-4 rounded-2xl inline-flex mb-6">
        <Bot className="w-12 h-12" />
      </div>
      <h2 className="font-serif text-2xl font-bold text-hob-indigo mb-3">
        {t("You haven't built a bot yet.")}
        <br />
        {t("Let's change that.")}
      </h2>
      <p className="text-gray-500 mb-8 max-w-sm mx-auto">
        {t('Create your first Telegram bot in under 5 minutes. No code required.')}
      </p>
      <Link
        to="/welcome"
        className="inline-flex h-12 items-center gap-2 rounded-full bg-hob-indigo px-6 text-base font-semibold text-white shadow-sm transition-all hover:-translate-y-px hover:bg-indigo-900 hover:shadow-md active:translate-y-0"
      >
        <Plus className="w-5 h-5" /> {t('Create your first bot')}
      </Link>
      <p className="text-sm text-gray-400 mt-6">
        {t('Already have a bot key from @BotFather?')}{' '}
        <Link to="/bots/new" className="font-medium text-gray-500 underline hover:text-hob-indigo">
          {t('Add it now')}
        </Link>
      </p>
    </div>
  );
}
