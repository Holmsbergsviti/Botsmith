import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AtSign, ChevronLeft, Plus, Save, Trash2 } from 'lucide-react';
import { matchInlineItems, type InlineItem } from '@hob/flow';
import { botsApi, inlineApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Spinner from '../components/ui/Spinner';
import SortableList from '../components/ui/SortableList';
import { newId } from '../components/flow/blocks';
import { useT, withNodes } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function InlinePage() {
  const { id: botId } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { t } = useT();
  const qc = useQueryClient();
  const { data: bot } = useQuery({ queryKey: ['bot', botId], queryFn: () => botsApi.get(botId!).then((r) => r.data.bot), enabled: !!botId });
  const { data, isLoading } = useQuery({ queryKey: ['inline', botId], queryFn: () => inlineApi.get(botId!).then((r) => r.data.items), enabled: !!botId });
  const [items, setItems] = useState<InlineItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (data) setItems(data);
  }, [data]);

  const handle = `@${bot?.username ?? 'your_bot'}`;
  const set = (i: number, patch: Partial<InlineItem>) => setItems((all) => all.map((it, j) => (j === i ? { ...it, ...patch } : it)));

  const save = async () => {
    setSaving(true);
    try {
      const clean = items.map((it) => ({
        ...it,
        description: it.description?.trim() || undefined,
        button: it.button?.label.trim() && it.button.url.trim() ? it.button : undefined,
      }));
      const { data: saved } = await inlineApi.save(botId!, clean);
      qc.setQueryData(['inline', botId], saved.items);
      toast(t('Inline answers saved'), 'success');
    } catch (err) {
      toast(errorMessage(err, t('Could not save')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const preview = matchInlineItems(items.filter((i) => i.title && i.text), query);

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? t('Bot')}
        </Link>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <AtSign className="w-5 h-5 text-hob-indigo" />
            <h1 className="font-serif text-2xl font-bold text-hob-indigo">{t('Inline answers')}</h1>
          </div>
          <p className="text-sm text-gray-600">
            {withNodes(
              t(
                "People can type {bot} in any chat, even ones your bot isn't in, and pick one of these answers to send there. Good for prices, addresses, promo codes or links people share with friends.",
              ),
              { bot: <strong>{handle}</strong> },
            )}
          </p>
          <div className="rounded-xl bg-amber-50 text-amber-900 text-sm p-4">
            {withNodes(t('Turn it on once in Telegram: open @BotFather, send {command}, choose {bot}, and type a hint like "Search answers…".'), {
              command: <code>/setinline</code>,
              bot: handle,
            })}
          </div>
        </section>

        {isLoading ? (
          <Spinner />
        ) : (
          <div className="grid lg:grid-cols-[1fr_320px] gap-8 items-start">
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
              {!items.length && <p className="text-sm text-gray-400">{t('No answers yet.')}</p>}
              <SortableList
                className="space-y-3"
                items={items}
                getId={(it) => it.id}
                onReorder={setItems}
                renderItem={(item, i, dragHandle) => (
                  <div className="rounded-xl border border-gray-200 p-3 space-y-2">
                    <div className="flex gap-1 items-center">
                      {dragHandle}
                      <div className="flex-1">
                        <Input aria-label={t('Title')} placeholder={t('Title, e.g. Opening hours')} value={item.title} onChange={(e) => set(i, { title: e.target.value })} />
                      </div>
                      <button
                        className="p-2 text-gray-400 hover:text-red-600"
                        title={t('Remove answer')}
                        onClick={() => setItems((all) => all.filter((_, j) => j !== i))}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <Input aria-label={t('Short description')} placeholder={t('Short description (optional)')} value={item.description ?? ''} onChange={(e) => set(i, { description: e.target.value })} />
                    <Textarea aria-label={t('Message')} rows={3} placeholder={t('The message that gets sent')} value={item.text} onChange={(e) => set(i, { text: e.target.value })} />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        aria-label={t('Button label')}
                        placeholder={t('Button (optional)')}
                        value={item.button?.label ?? ''}
                        onChange={(e) => set(i, { button: { label: e.target.value, url: item.button?.url ?? '' } })}
                      />
                      <Input
                        aria-label={t('Button link')}
                        placeholder="https://…"
                        value={item.button?.url ?? ''}
                        onChange={(e) => set(i, { button: { label: item.button?.label ?? '', url: e.target.value } })}
                      />
                    </div>
                  </div>
                )}
              />
              <div className="flex gap-2">
                {items.length < 50 && (
                  <Button size="sm" variant="ghost" onClick={() => setItems((all) => [...all, { id: newId(), title: '', text: '' }])}>
                    <Plus className="w-3.5 h-3.5" /> {t('Answer')}
                  </Button>
                )}
                <Button size="sm" onClick={save} loading={saving}>
                  <Save className="w-4 h-4" /> {t('Save')}
                </Button>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3 lg:sticky lg:top-6">
              <p className="font-medium text-hob-charcoal">{t('Preview')}</p>
              <div className="flex items-center gap-1 rounded-xl border border-gray-200 px-3 py-2 text-sm">
                <span className="text-sky-700">{handle}</span>
                <input
                  aria-label={t('Try a search')}
                  className="flex-1 outline-none bg-transparent"
                  placeholder={t('type to search')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <ul className="divide-y divide-gray-100">
                {preview.map((it) => (
                  <li key={it.id} className="py-2">
                    <p className="text-sm font-medium">{it.title}</p>
                    <p className="text-xs text-gray-500 line-clamp-1">{it.description || it.text}</p>
                  </li>
                ))}
                {!query.trim() && bot?.username && (
                  <li className="py-2">
                    <p className="text-sm font-medium">{t('Share {bot}', { bot: bot.name })}</p>
                    <p className="text-xs text-gray-500">https://t.me/{bot.username}</p>
                  </li>
                )}
                {query.trim() && !preview.length && <li className="py-2 text-xs text-gray-400">{t('Nothing matches.')}</li>}
              </ul>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
