import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, KeyRound, Lock, Save, Send, Sparkles } from 'lucide-react';
import { PLANS, formatPeople, formatUsd } from '@hob/flow';
import { aiApi, botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Spinner from '../components/ui/Spinner';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

const EXAMPLE = `We're Bella's Bakery, 12 Main Street. Open Tue–Sun, 8:00–18:00, closed Mondays.
Delivery within 5 km for $3, free over $30. Order by 14:00 for same-day delivery.
Custom cakes need 3 days' notice, from $45. We have gluten-free bread on weekends.
Payment: cash, card, Apple Pay.`;

export default function AiPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: bot } = useQuery({ queryKey: ['bot', botId], queryFn: () => botsApi.get(botId!).then((r) => r.data.bot), enabled: !!botId });
  const { data: ai, isLoading } = useQuery({ queryKey: ['ai', botId], queryFn: () => aiApi.get(botId!).then((r) => r.data.ai), enabled: !!botId });

  const [enabled, setEnabled] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState<{ from: 'you' | 'bot' | 'error'; text: string }[]>([]);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!ai) return;
    setEnabled(ai.enabled);
    setInstructions(ai.instructions);
  }, [ai]);

  const save = async (extra: { apiKey?: string | null } = {}) => {
    setSaving(true);
    try {
      const { data } = await aiApi.save(botId!, { enabled, instructions, ...extra });
      qc.setQueryData(['ai', botId], data.ai);
      toast(extra.apiKey === null ? 'API key removed' : extra.apiKey ? 'API key saved' : 'AI answers saved', 'success');
      setApiKey('');
    } catch (err) {
      toast(errorMessage(err, 'Could not save'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setChat((c) => [...c, { from: 'you', text: q }]);
    setQuestion('');
    setAsking(true);
    try {
      const { data } = await aiApi.tryIt(botId!, q, instructions);
      setChat((c) => [...c, { from: 'bot', text: data.answer }]);
      qc.invalidateQueries({ queryKey: ['ai', botId] });
    } catch (err) {
      setChat((c) => [...c, { from: 'error', text: errorMessage(err, 'No answer') }]);
    } finally {
      setAsking(false);
    }
  };

  const keyStatus = !ai
    ? ''
    : ai.hasOwnKey
      ? 'Using your own Anthropic API key: Anthropic bills you directly, and Botsmith charges nothing for AI.'
      : ai.platformKey
        ? `${formatPeople(ai.answersThisMonth)} AI answers in the last 30 days across your bots. ${formatPeople(ai.included)} a month are included, then ${formatUsd(ai.pricePer1000)} per 1,000. With your own key, Botsmith doesn't charge for AI.`
        : 'Add your Anthropic API key to turn on AI answers.';

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? 'Bot'}
        </Link>

        {isLoading || !ai ? (
          <Spinner />
        ) : !ai.allowed ? (
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-3 max-w-2xl">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-hob-indigo" />
              <h1 className="font-serif text-2xl font-bold text-hob-indigo">AI answers are on the Grow plan</h1>
            </div>
            <p className="text-sm text-gray-600">
              On Grow, your bot can answer questions your flow doesn't cover, using what you write about your business. {formatPeople(PLANS.GROW.aiIncluded)}{' '}
              answers a month are included, then {formatUsd(ai.pricePer1000)} per 1,000, or use your own Anthropic key and Botsmith charges
              nothing for AI.
            </p>
            <Link to="/account#plan">
              <Button size="sm">See Grow</Button>
            </Link>
          </section>
        ) : (
          <div className="grid lg:grid-cols-[1fr_340px] gap-8 items-start">
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-hob-indigo" />
                <h1 className="font-serif text-2xl font-bold text-hob-indigo">AI answers</h1>
              </div>
              <p className="text-sm text-gray-600">
                When someone asks something your flow and commands don't cover, the bot answers with AI, using only what you write below.
                If the answer isn't there, it says so instead of guessing. Conversations with a person in the inbox are never answered by AI.
              </p>
              <label className="flex items-center gap-2 text-sm font-medium text-hob-charcoal">
                <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="accent-hob-indigo w-4 h-4" />
                Answer questions with AI
              </label>
              <Textarea
                id="ai-instructions"
                label="About your business"
                rows={10}
                placeholder={EXAMPLE}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
              <p className="text-xs text-gray-500">
                Opening hours, prices, delivery, policies, FAQs. You can also say how to talk, e.g. "be formal" or "use emoji".
              </p>
              <Button onClick={() => save()} loading={saving}>
                <Save className="w-4 h-4" /> Save
              </Button>

              <div className="rounded-xl bg-gray-50 p-4 space-y-3 text-sm">
                <p className="font-medium text-hob-charcoal flex items-center gap-1.5"><KeyRound className="w-4 h-4" /> API key</p>
                <p className="text-gray-600">{keyStatus}</p>
                <div className="flex gap-2">
                  <Input id="ai-key" aria-label="Anthropic API key" type="password" autoComplete="off" placeholder="sk-ant-…" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
                  <Button size="sm" onClick={() => save({ apiKey: apiKey.trim() })} disabled={!apiKey.trim()} loading={saving}>
                    Save key
                  </Button>
                </div>
                {ai.hasOwnKey && (
                  <Button size="sm" variant="ghost" onClick={() => save({ apiKey: null })}>
                    Remove my key
                  </Button>
                )}
                <p className="text-xs text-gray-500">
                  Get a key at console.anthropic.com. It's stored encrypted and never shown again.
                </p>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3 lg:sticky lg:top-6">
              <p className="font-medium text-hob-charcoal">Try it</p>
              <p className="text-xs text-gray-500">Ask what a customer would. Uses the text on the left, even before you save.</p>
              <div className="rounded-xl bg-[#e7ebf0] p-3 space-y-2 min-h-[200px] max-h-[420px] overflow-y-auto">
                {chat.map((m, i) => (
                  <p
                    key={i}
                    className={
                      m.from === 'you'
                        ? 'ml-8 rounded-2xl bg-[#d9fdd3] px-3 py-2 text-sm whitespace-pre-wrap'
                        : m.from === 'bot'
                          ? 'mr-8 rounded-2xl bg-white px-3 py-2 text-sm whitespace-pre-wrap'
                          : 'text-xs text-red-600 text-center'
                    }
                  >
                    {m.text}
                  </p>
                ))}
                {asking && <p className="mr-8 rounded-2xl bg-white px-3 py-2 text-sm text-gray-400">typing…</p>}
              </div>
              <form onSubmit={ask} className="flex gap-2">
                <Input id="ai-question" aria-label="Question" placeholder="Are you open on Monday?" value={question} onChange={(e) => setQuestion(e.target.value)} />
                <Button size="sm" type="submit" disabled={asking || !question.trim()}>
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
