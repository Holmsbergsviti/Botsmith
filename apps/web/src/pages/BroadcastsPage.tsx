import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Megaphone, Plus, Send, Trash2 } from 'lucide-react';
import { botsApi, broadcastsApi, type Broadcast } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Spinner from '../components/ui/Spinner';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function BroadcastsPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: bot } = useQuery({
    queryKey: ['bot', botId],
    queryFn: () => botsApi.get(botId!).then((r) => r.data.bot),
    enabled: !!botId,
  });
  const { data, isLoading } = useQuery({
    queryKey: ['broadcasts', botId],
    queryFn: () => broadcastsApi.list(botId!).then((r) => r.data),
    enabled: !!botId,
  });

  const [text, setText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [buttons, setButtons] = useState<{ label: string; url: string }[]>([]);
  const [tag, setTag] = useState('');
  const [progress, setProgress] = useState<Broadcast | null>(null);

  const audience = tag ? data?.audiences.tags.find((t) => t.tag === tag)?.count ?? 0 : data?.audiences.everyone ?? 0;

  // The server sends one small batch per call, so keep calling until it's done
  const run = async (broadcast: Broadcast) => {
    let current = broadcast;
    setProgress(current);
    try {
      while (current.status !== 'DONE') {
        current = (await broadcastsApi.sendBatch(botId!, current.id)).data.broadcast;
        setProgress(current);
      }
      toast(`Sent to ${current.sent} people${current.failed ? `, ${current.failed} not delivered` : ''}`, 'success');
      return true;
    } catch (err) {
      toast(errorMessage(err, 'Sending paused. Press Continue in the list below to finish.'), 'error');
      return false;
    } finally {
      setProgress(null);
      qc.invalidateQueries({ queryKey: ['broadcasts', botId] });
    }
  };

  const send = async () => {
    if (!confirmSend(audience)) return;
    try {
      const { data: created } = await broadcastsApi.create(botId!, {
        text,
        imageUrl: imageUrl.trim() || undefined,
        buttons: buttons.filter((b) => b.label && b.url),
        tag: tag || undefined,
      });
      if (await run(created.broadcast)) {
        setText('');
        setImageUrl('');
        setButtons([]);
      }
    } catch (err) {
      toast(errorMessage(err, 'Could not start the broadcast'), 'error');
    }
  };

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? 'Bot'}
        </Link>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 grid md:grid-cols-[1fr_280px] gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-hob-indigo" />
              <h1 className="font-serif text-2xl font-bold text-hob-indigo">New broadcast</h1>
            </div>
            <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
              Send to
              <select
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white outline-none focus:border-hob-indigo"
              >
                <option value="">Everyone ({data?.audiences.everyone ?? 0})</option>
                {data?.audiences.tags.map((t) => (
                  <option key={t.tag} value={t.tag}>
                    People tagged #{t.tag} ({t.count})
                  </option>
                ))}
              </select>
            </label>
            <Textarea label="Message" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="New menu this week! 🍕" />
            <Input
              label="Picture (optional)"
              type="url"
              placeholder="https://…"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            <div className="space-y-2">
              <p className="text-sm font-medium text-hob-charcoal">Link buttons (optional)</p>
              {buttons.map((b, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    aria-label="Button label"
                    placeholder="Label"
                    value={b.label}
                    onChange={(e) => setButtons((all) => all.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                  />
                  <Input
                    aria-label="Button link"
                    placeholder="https://…"
                    value={b.url}
                    onChange={(e) => setButtons((all) => all.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
                  />
                  <button className="p-2 text-gray-400 hover:text-red-600" title="Remove" onClick={() => setButtons((all) => all.filter((_, j) => j !== i))}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {buttons.length < 6 && (
                <Button size="sm" variant="ghost" onClick={() => setButtons((all) => [...all, { label: '', url: '' }])}>
                  <Plus className="w-3.5 h-3.5" /> Button
                </Button>
              )}
            </div>

            {progress ? (
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full bg-hob-indigo transition-all"
                    style={{ width: `${Math.round(((progress.sent + progress.failed) / Math.max(1, progress.total)) * 100)}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500">
                  Sending… {progress.sent + progress.failed} of {progress.total}. Keep this page open.
                </p>
              </div>
            ) : (
              <Button onClick={send} disabled={!text.trim() || !audience}>
                <Send className="w-4 h-4" /> Send to {audience} {audience === 1 ? 'person' : 'people'}
              </Button>
            )}
            <p className="text-xs text-gray-400">
              Tip: use a "Tag person" block in your flow (e.g. tag buyers as "customer") to send offers to just those people.
            </p>
          </div>

          {/* Preview */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">Preview</p>
            <div className="rounded-2xl bg-[#e7ebf0] p-3">
              <div className="rounded-2xl rounded-bl-sm bg-white shadow-sm overflow-hidden">
                {imageUrl && <img src={imageUrl} alt="" className="w-full max-h-40 object-cover" />}
                <p className="px-3 py-2 text-sm whitespace-pre-wrap">{text || 'Your message…'}</p>
              </div>
              {buttons
                .filter((b) => b.label)
                .map((b, i) => (
                  <p key={i} className="mt-1 rounded-lg bg-white/80 px-3 py-1.5 text-sm text-center text-sky-700 font-medium">
                    🔗 {b.label}
                  </p>
                ))}
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <h2 className="font-serif text-xl font-bold text-hob-indigo px-6 py-4 border-b border-gray-100">Sent broadcasts</h2>
          {isLoading ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : !data?.broadcasts.length ? (
            <p className="text-center py-10 text-gray-400 text-sm">Nothing sent yet.</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {data.broadcasts.map((b) => (
                <div key={b.id} className="flex items-center gap-4 px-6 py-3 text-sm">
                  <span className="text-gray-500 w-36 shrink-0">{new Date(b.createdAt).toLocaleString()}</span>
                  <span className="flex-1 truncate">{b.text}</span>
                  <span className="text-gray-500 shrink-0">{b.tag ? `#${b.tag}` : 'Everyone'}</span>
                  <span className="shrink-0 font-medium">
                    {b.status === 'DONE' ? `${b.sent}/${b.total} delivered` : `paused at ${b.sent + b.failed}/${b.total}`}
                  </span>
                  {b.status === 'SENDING' && !progress && (
                    <Button size="sm" variant="ghost" onClick={() => void run(b)}>
                      Continue
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function confirmSend(count: number) {
  return window.confirm(`Send this message to ${count} ${count === 1 ? 'person' : 'people'}? This can't be undone.`);
}
