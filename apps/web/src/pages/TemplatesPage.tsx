import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Layers, MessageSquare, Search, Smartphone } from 'lucide-react';
import { botsApi } from '../lib/api';
import { applyBundle } from '../lib/applyBundle';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import BackButton from '../components/BackButton';
import Button from '../components/ui/Button';
import { FLOW_TEMPLATES, FLOW_CATEGORIES } from '../components/flow/templates';
import { APP_TEMPLATES, APP_CATEGORIES } from '../components/miniapp/appBlocks';
import { BUNDLES, BUNDLE_CATEGORIES } from '../content/bundles';
import { BLOCKS } from '../components/flow/blocks';
import { APP_BLOCKS } from '../components/miniapp/appBlocks';
import { cn } from '../lib/utils';
import { useT } from '../i18n';

type Kind = 'both' | 'bot' | 'app';

interface Card {
  id: string;
  name: string;
  emoji: string;
  category: string;
  description: string;
  /** Block names inside, in English; translated and counted when shown ("Ask a question ×3") */
  labels: string[];
}

const summarize = (labels: string[]) => {
  const counts = new Map<string, number>();
  labels.forEach((l) => counts.set(l, (counts.get(l) ?? 0) + 1));
  return [...counts].map(([label, n]) => (n > 1 ? `${label} ×${n}` : label));
};

const BOT_CARDS: Card[] = FLOW_TEMPLATES.map((t) => ({
  ...t,
  labels: t.nodes.filter((n) => n.type !== 'start').map((n) => BLOCKS[n.type].label),
}));
const BOTH_CARDS: Card[] = BUNDLES.map((b) => ({
  ...b,
  labels: [...b.flow.filter((n) => n.type !== 'start').map((n) => BLOCKS[n.type].label), ...b.app.blocks.map((blk) => APP_BLOCKS[blk.type].label)],
}));
const APP_CARDS: Card[] = APP_TEMPLATES.map((t) => ({
  ...t,
  labels: t.app.blocks.map((b) => APP_BLOCKS[b.type].label),
}));

export default function TemplatesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useT();
  const confirm = useConfirm();
  const { toast } = useToast();
  const [kind, setKind] = useState<Kind>('both');
  const [busy, setBusy] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [botId, setBotId] = useState<string>('');

  const { data: bots } = useQuery({
    queryKey: ['bots'],
    queryFn: () => botsApi.list().then((r) => r.data.bots),
    enabled: !!user,
  });
  const targetBot = bots?.find((b) => b.id === botId) ?? bots?.[0];

  const cards = kind === 'both' ? BOTH_CARDS : kind === 'bot' ? BOT_CARDS : APP_CARDS;
  const categories = kind === 'both' ? BUNDLE_CATEGORIES : kind === 'bot' ? FLOW_CATEGORIES : APP_CATEGORIES;
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    // What people see is what they search: the names and descriptions in their language
    return cards.filter((c) => (!category || c.category === category) && words.every((w) => `${t(c.name)} ${t(c.description)} ${t(c.category)}`.toLowerCase().includes(w)));
  }, [cards, category, query, t]);

  // Opens the builder with the template loaded as an unsaved draft
  const use = async (templateId: string) => {
    if (!targetBot) return;
    if (kind === 'both') {
      const bundle = BUNDLES.find((b) => b.id === templateId);
      if (!bundle) return;
      const ok = await confirm({
        title: t('Replace both drafts?'),
        message: t('This loads the chat and the Mini App into {bot}, replacing their drafts. What is already published stays as it is until you publish.', { bot: targetBot.name }),
        confirmLabel: t('Load both'),
      });
      if (!ok) return;
      setBusy(templateId);
      try {
        await applyBundle(targetBot.id, bundle, t);
        toast(t('"{name}" is ready as a chat and a Mini App. Try both, then publish.', { name: t(bundle.name) }), 'success');
        navigate(`/bots/${targetBot.id}`);
      } catch {
        toast(t('Could not load the template'), 'error');
        setBusy(null);
      }
      return;
    }
    navigate(`/bots/${targetBot.id}/${kind === 'bot' ? 'flow' : 'app'}?template=${templateId}`);
  };

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <BackButton />
        <div className="mb-8">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-hob-indigo mb-3">{t('Templates')}</h1>
          <p className="text-gray-500 text-lg">
            {t('Start from a ready-made bot or Mini App, then change the texts, buttons and pictures to fit your business.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="grid grid-cols-3 gap-1 p-1 bg-white border border-gray-100 rounded-xl text-sm font-medium">
            {(['both', 'bot', 'app'] as const).map((k) => (
              <button
                key={k}
                onClick={() => {
                  setKind(k);
                  setCategory(null);
                }}
                className={cn(
                  'flex items-center gap-1.5 px-4 py-1.5 rounded-lg',
                  kind === k ? 'bg-hob-indigo text-white' : 'text-gray-500 hover:text-hob-indigo',
                )}
              >
                {k === 'both' ? <Layers className="w-4 h-4" /> : k === 'bot' ? <MessageSquare className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
                {k === 'both'
                  ? t('Chat + app ({count})', { count: BOTH_CARDS.length })
                  : k === 'bot'
                    ? t('Chat bots ({count})', { count: BOT_CARDS.length })
                    : t('Mini Apps ({count})', { count: APP_CARDS.length })}
              </button>
            ))}
          </div>

          <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Search templates')}
              aria-label={t('Search templates')}
              className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-hob-indigo"
            />
          </label>

          {user && bots && bots.length > 1 && (
            <label className="ml-auto flex items-center gap-2 text-sm text-gray-600">
              {t('Use in')}
              <select
                value={targetBot?.id ?? ''}
                onChange={(e) => setBotId(e.target.value)}
                className="px-3 py-1.5 border border-gray-200 rounded-xl bg-white text-sm outline-none focus:border-hob-indigo"
              >
                {bots.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        {kind === 'both' && (
          <p className="mb-5 text-sm text-gray-500">
            {t('A chat bot and a Mini App for the same business, made to match: the chat opens the app, and answers from both land in one list.')}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5 mb-8">
          <Chip active={!category} onClick={() => setCategory(null)}>{t('All')}</Chip>
          {categories.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{t(c)}</Chip>
          ))}
        </div>

        {shown.length === 0 && <p className="text-gray-500">{t('No templates match that.')}</p>}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {shown.map((card) => (
            <div key={card.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 flex flex-col gap-3 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2">
                <span className="text-3xl">{card.emoji}</span>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-hob-indigo/70 bg-hob-indigo/5 rounded-full px-2.5 py-1">
                  {t(card.category)}
                </span>
              </div>
              <div>
                <h3 className="font-serif text-xl font-bold text-hob-indigo mb-1">{t(card.name)}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{t(card.description)}</p>
              </div>
              <div className="flex flex-wrap gap-1 mt-auto">
                {summarize(card.labels.map((l) => t(l))).slice(0, 6).map((p) => (
                  <span key={p} className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{p}</span>
                ))}
              </div>
              {!user ? (
                <Link to="/register" className="mt-2">
                  <Button size="sm" className="w-full">{t('Sign up to use this')}</Button>
                </Link>
              ) : targetBot ? (
                <Button size="sm" className="w-full mt-2" loading={busy === card.id} disabled={busy !== null} onClick={() => use(card.id)}>
                  {t('Use in {bot}', { bot: targetBot.name })}
                </Button>
              ) : (
                <Link to="/welcome" className="mt-2">
                  <Button size="sm" variant="ghost" className="w-full">{t('Add a bot first')}</Button>
                </Link>
              )}
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'text-xs px-3 py-1 rounded-full border transition-colors',
        active ? 'bg-hob-indigo text-white border-hob-indigo' : 'bg-white border-gray-200 text-gray-600 hover:border-hob-indigo',
      )}
    >
      {children}
    </button>
  );
}
