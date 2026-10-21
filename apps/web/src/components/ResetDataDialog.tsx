import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eraser, X } from 'lucide-react';
import { botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from './ui/Button';
import Spinner from './ui/Spinner';
import { useT } from '../i18n';

export type ResetPart = 'submissions' | 'chats' | 'stats';

/**
 * "Start fresh": clears what was collected while the bot was being tried out. Shows what is there,
 * lets the owner pick, and says plainly what stays (payments, and people who paid).
 */
export default function ResetDataDialog({ botId, preselect, onClose }: { botId: string; preselect: ResetPart[]; onClose: () => void }) {
  const { t, locale } = useT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [chosen, setChosen] = useState<Set<ResetPart>>(new Set(preselect));
  const [busy, setBusy] = useState(false);
  const num = (n: number) => n.toLocaleString(locale);

  const { data, isLoading } = useQuery({
    queryKey: ['bot-data', botId],
    queryFn: () => botsApi.data(botId).then((r) => r.data.data),
    gcTime: 0,
  });

  const rows: { part: ResetPart; label: string; detail: string; count: number }[] = data
    ? [
        {
          part: 'submissions',
          label: t('Submissions'),
          detail: t('{count} form answers and orders', { count: data.submissions }),
          count: data.submissions,
        },
        {
          part: 'chats',
          label: t('People and chats'),
          detail: t('{people} people, {messages} messages (also clears the inbox and the audience counts)', { people: num(data.people), messages: num(data.messages) }),
          count: data.people + data.messages,
        },
        {
          part: 'stats',
          label: t('Statistics'),
          detail: t('Which blocks people visited, for the Analytics page'),
          count: data.statDays,
        },
      ]
    : [];
  const toggle = (part: ResetPart) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (!next.delete(part)) next.add(part);
      return next;
    });
  const nothing = !!data && rows.every((r) => r.count === 0);

  const run = async () => {
    setBusy(true);
    try {
      await botsApi.reset(botId, [...chosen]);
      qc.invalidateQueries();
      toast(t('Cleared. You are starting fresh.'), 'success');
      onClose();
    } catch (err) {
      toast((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Could not clear the data'), 'error');
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4 animate-fade-in" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto animate-sheet-up sm:animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-2">
          <h2 className="font-serif text-xl font-bold text-hob-indigo">{t('Start fresh')}</h2>
          <button onClick={onClose} aria-label={t('Close')} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-4">{t('Clear what was collected while you were trying things out, so real use starts from zero. This cannot be undone.')}</p>

        {isLoading ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : nothing ? (
          <p className="py-6 text-center text-sm text-gray-500">{t('There is nothing to clear yet.')}</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.part}>
                <label className={`flex gap-3 rounded-xl border p-3 cursor-pointer ${chosen.has(row.part) ? 'border-hob-indigo/40 bg-hob-indigo/5' : 'border-gray-200'} ${row.count === 0 ? 'opacity-50' : ''}`}>
                  <input type="checkbox" className="mt-1" checked={chosen.has(row.part) && row.count > 0} disabled={row.count === 0} onChange={() => toggle(row.part)} />
                  <span>
                    <span className="block text-sm font-semibold text-hob-charcoal">{row.label}</span>
                    <span className="block text-xs text-gray-500">{row.detail}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}

        {!!data && (
          <p className="mt-4 text-xs text-gray-500">
            {t('Kept: payment records ({count}) and people who paid or are members, because those are real customers. Your flow, app and settings are not touched.', { count: data.payments })}
          </p>
        )}

        <div className="mt-5 flex gap-3">
          <Button variant="ghost" className="flex-1" onClick={onClose}>{t('Cancel')}</Button>
          <Button variant="danger" className="flex-1" onClick={run} loading={busy} disabled={nothing || !data || ![...chosen].some((p) => rows.find((r) => r.part === p)?.count)}>
            <Eraser className="w-4 h-4" /> {t('Clear selected')}
          </Button>
        </div>
      </div>
    </div>
  );
}
