import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Calendar, ChevronLeft, HelpCircle, Layers, MessageCircle, Smartphone, Sparkles, ShoppingBag, Swords, Target, Utensils } from 'lucide-react';
import { botsApi } from '../lib/api';
import { applyApp, applyBundle, applyFlow } from '../lib/applyBundle';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';
import Spinner from '../components/ui/Spinner';
import { GOALS } from '../content/goals';
import { BUNDLES } from '../content/bundles';
import { FLOW_TEMPLATES } from '../components/flow/templates';
import { APP_TEMPLATES } from '../components/miniapp/appBlocks';
import { useT } from '../i18n';

const ICONS = { sell: ShoppingBag, book: Calendar, quiz: Sparkles, help: HelpCircle, leads: Target, game: Swords, other: Utensils };

type Goal = (typeof GOALS)[number];
type Kind = 'both' | 'chat' | 'app';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

/**
 * The first screen for a newcomer, in three taps: what the bot is for, what to build (a chat and a Mini App
 * together, or just one), and a starting template. It ends in a draft bot, so no Telegram bot is needed yet, and
 * no sign-up either: someone who is not signed in starts as a guest and signs up when they publish.
 */
export default function WelcomePage() {
  const { t } = useT();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { user, isLoading, startGuest } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [goal, setGoal] = useState<Goal | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const start = async (template: string) => {
    setBusy(template);
    const bundle = kind === 'both' ? BUNDLES.find((b) => b.id === template) : undefined;
    const flowTemplate = kind === 'chat' ? FLOW_TEMPLATES.find((tpl) => tpl.id === template) : undefined;
    const appTemplate = kind === 'app' ? APP_TEMPLATES.find((tpl) => tpl.id === template) : undefined;
    const starter = bundle ?? flowTemplate ?? appTemplate;
    try {
      if (!user) await startGuest();
      else if (user.isGuest) {
        // A guest has room for one draft: starting another replaces it, after asking
        const { data: mine } = await botsApi.list();
        if (mine.bots.length) {
          const ok = await confirm({
            title: t('Replace your draft?'),
            message: t('You can only keep one draft until you sign up. Starting a new one deletes the one you have.'),
            confirmLabel: t('Start a new draft'),
          });
          if (!ok) return setBusy(null);
          for (const old of mine.bots) await botsApi.delete(old.id);
        }
      }
      const { data } = await botsApi.practice(bundle ? t(bundle.name) : t('My first bot'));
      qc.invalidateQueries({ queryKey: ['bots'] });
      const botId = data.bot.id;
      if (starter) {
        // Saved and published right away, so you can try it at once. After that, only changes need publishing
        try {
          if (bundle) await applyBundle(botId, bundle, t, true);
          else if (flowTemplate) await applyFlow(botId, flowTemplate.nodes, t, true);
          else if (appTemplate) await applyApp(botId, appTemplate.app, t, true);
          toast(
            bundle
              ? t('"{name}" is ready as a chat and a Mini App. Try both. Changes you make later need Publish.', { name: t(bundle.name) })
              : t('"{name}" is ready. Try it. Changes you make later need Publish.', { name: t(starter.name) }),
            'success',
          );
        } catch (err) {
          toast(errorMessage(err, t('The draft was created, but the template could not be loaded.')), 'error');
        }
        navigate(bundle ? `/bots/${botId}` : `/bots/${botId}/${appTemplate ? 'app' : 'flow'}`);
        return;
      }
      navigate(`/bots/${botId}/${kind === 'app' ? 'app' : 'flow'}`);
    } catch (err) {
      toast(errorMessage(err, t('Could not create a draft')), 'error');
      setBusy(null);
    }
  };

  const back = () => (kind ? setKind(null) : setGoal(null));
  const pick = <T extends { id: string }>(ids: readonly string[], list: T[]) =>
    ids.map((id) => list.find((item) => item.id === id)).flatMap((item) => (item ? [item] : []));
  const cards =
    goal && kind === 'both'
      ? pick(goal.bundle, BUNDLES)
      : goal && kind === 'chat'
        ? pick(goal.flow, FLOW_TEMPLATES)
        : goal && kind === 'app'
          ? pick(goal.app, APP_TEMPLATES)
          : [];

  if (isLoading) return <div className="min-h-screen bg-hob-cream" />;
  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-14">
        {goal && (
          <button onClick={back} disabled={busy !== null} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-hob-indigo mb-4">
            <ChevronLeft className="w-4 h-4" /> {t('Back')}
          </button>
        )}

        {!goal && (
          <div key="goal" className="animate-fade-up">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo text-center mb-2">{t("What's your bot for?")}</h1>
            <p className="text-gray-500 text-center mb-8">{t('Pick one and we will set up a draft you can try right away. No Telegram and no sign-up needed yet.')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GOALS.map((g) => {
                const Icon = ICONS[g.id];
                return (
                  <button
                    key={g.id}
                    onClick={() => setGoal(g)}
                    className="text-left bg-white rounded-2xl border border-gray-100 p-5 flex items-start gap-4 hover:border-hob-indigo/40 hover:shadow-md transition"
                  >
                    <span className="bg-hob-indigo/10 text-hob-indigo p-3 rounded-xl">
                      <Icon className="w-6 h-6" />
                    </span>
                    <span>
                      <span className="block font-semibold text-hob-charcoal">{t(g.title)}</span>
                      <span className="block text-sm text-gray-500">{t(g.hint)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-center text-sm text-gray-500 mt-8">
              {t('Already have a bot key from @BotFather?')}{' '}
              <Link to="/bots/new" className="font-semibold text-hob-indigo underline">
                {t('Add it now')}
              </Link>
            </p>
          </div>
        )}

        {goal && !kind && (
          <div key="kind" className="animate-fade-up">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo text-center mb-2">{t('What do you want to build?')}</h1>
            <p className="text-gray-500 text-center mb-8">{t('You can add the other one later.')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {goal.bundle.length > 0 && (
                <button onClick={() => setKind('both')} className="sm:col-span-2 text-left bg-white rounded-2xl border-2 border-hob-indigo/30 p-5 hover:border-hob-indigo hover:shadow-md transition">
                  <span className="inline-flex bg-hob-indigo/10 text-hob-indigo p-3 rounded-xl mb-3">
                    <Layers className="w-6 h-6" />
                  </span>
                  <span className="block font-semibold text-hob-charcoal">{t('A chat bot and a Mini App together')}</span>
                  <span className="block text-sm text-gray-500">
                    {t('The chat answers and takes quick requests, with a button that opens the app for the full experience. Both are made to match.')}
                  </span>
                  <span className="inline-block mt-2 text-xs font-semibold text-hob-indigo">{t('Best for most bots')}</span>
                </button>
              )}
              <button onClick={() => setKind('chat')} className="text-left bg-white rounded-2xl border border-gray-200 p-5 hover:border-hob-indigo hover:shadow-md transition">
                <span className="inline-flex bg-hob-indigo/10 text-hob-indigo p-3 rounded-xl mb-3">
                  <MessageCircle className="w-6 h-6" />
                </span>
                <span className="block font-semibold text-hob-charcoal">{t('Just a chat bot')}</span>
                <span className="block text-sm text-gray-500">{t('It talks with people step by step: menus, questions, buttons and orders.')}</span>
              </button>
              <button onClick={() => setKind('app')} className="text-left bg-white rounded-2xl border border-gray-200 p-5 hover:border-hob-indigo hover:shadow-md transition">
                <span className="inline-flex bg-hob-gold/20 text-hob-indigo p-3 rounded-xl mb-3">
                  <Smartphone className="w-6 h-6" />
                </span>
                <span className="block font-semibold text-hob-charcoal">{t('Just a Mini App')}</span>
                <span className="block text-sm text-gray-500">{t('A page that opens inside Telegram, like a small website with products and forms.')}</span>
              </button>
            </div>
          </div>
        )}

        {goal && kind && (
          <div key="template" className="animate-fade-up">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo text-center mb-2">{t('Pick a starting point')}</h1>
            <p className="text-gray-500 text-center mb-8">{t('You can change everything afterwards.')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {cards.map((tpl) => (
                <button
                  key={tpl.id}
                  disabled={busy !== null}
                  onClick={() => start(tpl.id)}
                  className="text-left bg-white rounded-2xl border border-gray-100 p-5 flex items-start gap-4 hover:border-hob-indigo/40 hover:shadow-md transition disabled:opacity-60"
                >
                  <span className="text-3xl">{busy === tpl.id ? <Spinner /> : tpl.emoji}</span>
                  <span>
                    <span className="block font-semibold text-hob-charcoal">{t(tpl.name)}</span>
                    <span className="block text-sm text-gray-500">{t(tpl.description)}</span>
                    {kind === 'both' && (
                      <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-hob-indigo/10 px-2 py-0.5 text-xs font-medium text-hob-indigo">
                        <MessageCircle className="w-3 h-3" /> {t('Chat')} + <Smartphone className="w-3 h-3" /> {t('App')}
                      </span>
                    )}
                  </span>
                </button>
              ))}
              <button
                disabled={busy !== null}
                onClick={() => start('')}
                className="text-left bg-white rounded-2xl border border-dashed border-gray-300 p-5 flex items-start gap-4 hover:border-hob-indigo/40 transition disabled:opacity-60"
              >
                <span className="text-3xl">{busy === '' ? <Spinner /> : '✨'}</span>
                <span>
                  <span className="block font-semibold text-hob-charcoal">{t('Start empty')}</span>
                  <span className="block text-sm text-gray-500">{t('Build it yourself from nothing.')}</span>
                </span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
