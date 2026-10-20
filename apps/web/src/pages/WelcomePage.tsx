import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Calendar, HelpCircle, Sparkles, ShoppingBag, Target, Utensils } from 'lucide-react';
import { botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Spinner from '../components/ui/Spinner';
import { GOALS } from '../content/goals';
import { useT } from '../i18n';

const ICONS = { digital: ShoppingBag, booking: Calendar, 'scored-quiz': Sparkles, faq: HelpCircle, leads: Target, menu: Utensils };

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

/** First stop after sign-up: pick a goal, get a draft bot with that template, no Telegram bot needed yet. */
export default function WelcomePage() {
  const { t } = useT();
  const { toast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);

  const start = async (template: string) => {
    setBusy(template);
    try {
      const { data } = await botsApi.practice(t('My first bot'));
      qc.invalidateQueries({ queryKey: ['bots'] });
      navigate(`/bots/${data.bot.id}/flow?template=${template}`);
    } catch (err) {
      toast(errorMessage(err, t('Could not create a draft')), 'error');
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
        <h1 className="font-serif text-3xl font-bold text-hob-indigo text-center mb-2">{t("What's your bot for?")}</h1>
        <p className="text-gray-500 text-center mb-8">{t('Pick one and we will set up a draft you can try right away. No Telegram needed yet.')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {GOALS.map(({ template, title, hint }) => {
            const Icon = ICONS[template as keyof typeof ICONS];
            return (
            <button
              key={template}
              disabled={busy !== null}
              onClick={() => start(template)}
              className="text-left bg-white rounded-2xl border border-gray-100 p-5 flex items-start gap-4 hover:border-hob-indigo/40 hover:shadow-md transition disabled:opacity-60"
            >
              <span className="bg-hob-indigo/10 text-hob-indigo p-3 rounded-xl">{busy === template ? <Spinner /> : <Icon className="w-6 h-6" />}</span>
              <span>
                <span className="block font-semibold text-hob-charcoal">{t(title)}</span>
                <span className="block text-sm text-gray-500">{t(hint)}</span>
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
      </main>
    </div>
  );
}
