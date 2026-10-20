import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, Bot, Zap, ZapOff } from 'lucide-react';
import { botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import Navbar from '../components/layout/Navbar';
import { useT } from '../i18n';

export default function DashboardPage() {
  const { toast } = useToast();
  const { t } = useT();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['bots'],
    queryFn: () => botsApi.list().then((r) => r.data.bots),
  });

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
        <div className="flex items-center justify-between gap-4 mb-6 sm:mb-8">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo">{t('Your bots')}</h1>
          <Link
            to="/welcome"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-hob-indigo px-4 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-px hover:bg-indigo-900 hover:shadow-md active:translate-y-0"
          >
            <Plus className="w-4 h-4" /> {t('New bot')}
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Spinner className="w-10 h-10" />
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState />
        ) : (
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm animate-fade-up">
            {data.map((bot) => (
              <BotRow key={bot.id} bot={bot} onToggle={handleToggle} />
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

interface BotRowProps {
  bot: {
    id: string;
    name: string;
    username?: string;
    isActive: boolean;
    userCount?: number;
    shared?: boolean;
    duplicate?: boolean;
    practice?: boolean;
  };
  onToggle: (id: string, isActive: boolean) => void;
}

/** One bot: a calm row you click to open, with a single action on the right. */
function BotRow({ bot, onToggle }: BotRowProps) {
  const { t } = useT();
  const status = bot.practice
    ? { label: t('Draft'), dot: 'bg-hob-gold' }
    : bot.isActive
      ? { label: t('Live'), dot: 'bg-green-500' }
      : { label: t('Paused'), dot: 'bg-gray-400' };
  const note = bot.practice ? null : bot.duplicate ? t('Second copy') : bot.shared ? t('Shared with you') : null;

  return (
    <li className="group relative flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-4 transition-colors hover:bg-hob-cream/60">
      {/* The whole row opens the bot; the action button sits above it */}
      <Link to={`/bots/${bot.id}`} className="absolute inset-0" aria-label={bot.name} />
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-hob-indigo/10 font-serif text-lg font-bold text-hob-indigo">
        {(bot.name.trim()[0] ?? '?').toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-hob-charcoal">{bot.name}</p>
        <p className="mt-0.5 flex items-center gap-2 text-sm text-gray-500">
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${status.dot}`} />
            {status.label}
          </span>
          {bot.username && <span className="hidden truncate text-gray-400 sm:inline">@{bot.username}</span>}
          {note && <span className="hidden text-gray-400 sm:inline">· {note}</span>}
        </p>
      </div>
      {!bot.practice && <p className="hidden shrink-0 text-sm text-gray-500 md:block">{t('{count} users', { count: bot.userCount ?? 0 })}</p>}
      <div className="relative z-10 shrink-0">
        {bot.practice ? (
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
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link to="/welcome">
          <Button variant="secondary" size="lg" className="w-full">
            <Plus className="w-5 h-5" /> {t('Create your first bot')}
          </Button>
        </Link>
      </div>
      <p className="text-sm text-gray-500 mt-4">
        {t('Already have a bot key from @BotFather?')}{' '}
        <Link to="/bots/new" className="font-semibold text-hob-indigo underline">
          {t('Add it now')}
        </Link>
      </p>
    </div>
  );
}
