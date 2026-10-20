import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Bot, Users, MessageSquare, Zap, ZapOff, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import Navbar from '../components/layout/Navbar';
import { useT } from '../i18n';

export default function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const firstName = user?.telegramName?.split(' ')[0] ?? user?.email?.split('@')[0];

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
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <div>
            <h1 className="font-serif text-3xl font-bold text-hob-indigo">
              {firstName ? t('Welcome back, {name} 👋', { name: firstName }) : t('Welcome back 👋')}
            </h1>
            <p className="text-gray-500 mt-1">{t('Manage your bots and track performance.')}</p>
          </div>
          <Link to="/welcome">
            <Button variant="secondary" size="md">
              <Plus className="w-4 h-4" /> {t('New bot')}
            </Button>
          </Link>
        </div>

        {/* Bots grid */}
        {isLoading ? (
          <div className="flex justify-center py-20">
            <Spinner className="w-10 h-10" />
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.map((bot) => (
              <BotCard key={bot.id} bot={bot} onToggle={handleToggle} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

interface BotCardProps {
  bot: {
    id: string;
    name: string;
    username?: string;
    isActive: boolean;
    commandCount?: number;
    userCount?: number; shared?: boolean; duplicate?: boolean; practice?: boolean;
  };
  onToggle: (id: string, isActive: boolean) => void;
}

function BotCard({ bot, onToggle }: BotCardProps) {
  const { t } = useT();
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 flex flex-col gap-4 hover:shadow-md transition-shadow animate-fade-up">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-hob-indigo/10 text-hob-indigo p-2.5 rounded-xl">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-hob-charcoal">{bot.name}</h3>
            {bot.username && (
              <p className="text-xs text-gray-400">@{bot.username}</p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          {bot.practice ? (
            <Badge variant="category">{t('Draft, not live yet')}</Badge>
          ) : (
            <Badge variant={bot.isActive ? 'active' : 'inactive'}>
              {bot.isActive ? t('Active') : t('Paused')}
            </Badge>
          )}
          {bot.practice ? null : bot.duplicate ? (
            <Badge variant="category">{t('Second copy')}</Badge>
          ) : bot.shared ? (
            <Badge>{t('Shared with you')}</Badge>
          ) : null}
        </div>
      </div>

      <div className="flex gap-4 text-sm text-gray-500">
        <div className="flex items-center gap-1.5">
          <Users className="w-4 h-4" />
          <span>{t('{count} users', { count: bot.userCount ?? 0 })}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <MessageSquare className="w-4 h-4" />
          <span>{t('{count} commands', { count: bot.commandCount ?? 0 })}</span>
        </div>
      </div>

      <div className="flex gap-2 mt-auto pt-2 border-t border-gray-50">
        <Link to={`/bots/${bot.id}`} className="flex-1">
          <Button variant="ghost" size="sm" className="w-full">
            <Settings className="w-4 h-4" /> {t('Edit')}
          </Button>
        </Link>
        {bot.practice ? (
          <Link to={`/bots/${bot.id}?publish=1`}>
            <Button variant="primary" size="sm">
              <Zap className="w-4 h-4" /> {t('Publish')}
            </Button>
          </Link>
        ) : (
          <Button
            variant={bot.isActive ? 'danger' : 'primary'}
            size="sm"
            onClick={() => onToggle(bot.id, bot.isActive)}
          >
            {bot.isActive ? (
              <><ZapOff className="w-4 h-4" /> {t('Pause')}</>
            ) : (
              <><Zap className="w-4 h-4" /> {t('Activate')}</>
            )}
          </Button>
        )}
      </div>
    </div>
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
