import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Download, Eraser, Star, Trash2 } from 'lucide-react';
import { isBookingRecord } from '@hob/flow';
import BookingsSection from '../components/BookingsSection';
import { splitBookings } from '../lib/bookings';
import { botsApi, flowsApi, type Submission } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import ResetDataDialog from '../components/ResetDataDialog';
import { useT, withNodes } from '../i18n';

export default function SubmissionsPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { t, locale } = useT();
  const [form, setForm] = useState<string | undefined>();
  const [downloading, setDownloading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const qc = useQueryClient();
  // The row whose delete button was pressed, waiting for "Yes"
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const { data: bot } = useQuery({
    queryKey: ['bot', botId],
    queryFn: () => botsApi.get(botId!).then((r) => r.data.bot),
    enabled: !!botId,
  });
  const { data, isLoading } = useQuery({
    queryKey: ['submissions', botId, form],
    queryFn: () => flowsApi.submissions(botId!, form).then((r) => r.data),
    enabled: !!botId,
  });
  const { data: payments } = useQuery({
    queryKey: ['payments', botId],
    queryFn: () => flowsApi.payments(botId!).then((r) => r.data.payments),
    enabled: !!botId,
  });

  // Opening this screen counts everything on it as seen, so the "new" count on the bot page clears
  useEffect(() => {
    if (botId) void botsApi.seen(botId, 'submissions').catch(() => undefined);
  }, [botId]);

  const everything = data?.submissions ?? [];
  // Bookings have their own section with dates and cancelling; the table below is for form answers
  const { bookings, others: submissions } = splitBookings(everything);
  const columns = [...new Set(submissions.flatMap((s) => Object.keys(s.data)))];

  const remove = async (s: Submission) => {
    setRemoving(s.id);
    try {
      await flowsApi.deleteSubmission(botId!, s.id);
      await qc.invalidateQueries({ queryKey: ['submissions', botId] });
      toast(isBookingRecord(s.data) ? t('Booking deleted. That time is free again.') : t('Deleted'), 'success');
    } catch {
      toast(t('Could not delete it. Try again.'), 'error');
    } finally {
      setRemoving(null);
      setConfirming(null);
    }
  };

  const downloadCsv = async () => {
    setDownloading(true);
    try {
      const res = await flowsApi.submissionsCsv(botId!, form);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${form ?? 'submissions'}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast(t('Failed to export CSV'), 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      {resetting && <ResetDataDialog botId={botId!} preselect={['submissions']} onClose={() => setResetting(false)} />}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? t('Bot')}
        </Link>

        {bookings.length > 0 && <BookingsSection botId={botId!} bookings={bookings} />}

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex flex-wrap items-center gap-3 px-4 sm:px-6 py-4 border-b border-gray-100">
            <h1 className="font-serif text-xl font-bold text-hob-indigo mr-auto">{t('Form submissions')}</h1>
            {bot && !bot.shared && (
              <button onClick={() => setResetting(true)} className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-red-600">
                <Eraser className="w-3.5 h-3.5" /> {t('Clear…')}
              </button>
            )}
            <div className="flex flex-wrap gap-1.5">
              <FilterChip active={!form} onClick={() => setForm(undefined)}>{t('All')}</FilterChip>
              {data?.forms.map((f) => (
                <FilterChip key={f.name} active={form === f.name} onClick={() => setForm(f.name)}>
                  {f.name} ({f.count})
                </FilterChip>
              ))}
            </div>
            <Button size="sm" variant="ghost" onClick={downloadCsv} loading={downloading} disabled={!everything.length}>
              <Download className="w-4 h-4" /> CSV
            </Button>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : !submissions.length && bookings.length ? (
            <p className="text-center py-10 text-gray-400">{t('No form answers yet. Your bookings are above.')}</p>
          ) : !submissions.length ? (
            <p className="text-center py-16 text-gray-400">
              {withNodes(t('No submissions yet. Add a {block} block to your flow to collect answers.'), { block: <strong>{t('Save form')}</strong> })}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-gray-400">
                  <tr>
                    <th className="px-4 sm:px-6 py-3 font-medium">{t('When')}</th>
                    <th className="px-3 py-3 font-medium">{t('Form')}</th>
                    <th className="px-3 py-3 font-medium">{t('User')}</th>
                    {columns.map((c) => (
                      <th key={c} className="px-3 py-3 font-medium">{c}</th>
                    ))}
                    <th className="px-3 sm:px-6 py-3"><span className="sr-only">{t('Delete')}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {submissions.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50">
                      <td className="px-4 sm:px-6 py-3 whitespace-nowrap text-gray-500">{new Date(s.createdAt).toLocaleString(locale)}</td>
                      <td className="px-3 py-3">{s.formName}</td>
                      <td className="px-3 py-3 text-gray-600">
                        {s.botUser?.username ? `@${s.botUser.username}` : s.botUser?.firstName ?? '—'}
                      </td>
                      {columns.map((c) => (
                        <td key={c} className="px-3 py-3 text-hob-charcoal">{s.data[c] ?? ''}</td>
                      ))}
                      <td className="px-3 sm:px-6 py-3 text-right whitespace-nowrap">
                        {confirming === s.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <span className="text-gray-500">{isBookingRecord(s.data) ? t('Delete this booking?') : t('Delete this row?')}</span>
                            <button className="font-medium text-red-600 hover:underline disabled:opacity-50" disabled={removing === s.id} onClick={() => void remove(s)}>
                              {removing === s.id ? '…' : t('Yes, delete')}
                            </button>
                            <button className="text-gray-500 hover:underline" disabled={removing === s.id} onClick={() => setConfirming(null)}>
                              {t('Keep')}
                            </button>
                          </span>
                        ) : (
                          <button className="p-1.5 text-gray-400 hover:text-red-600" title={t('Delete')} aria-label={t('Delete')} onClick={() => setConfirming(s.id)}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-2 px-4 sm:px-6 py-4 border-b border-gray-100">
            <Star className="w-5 h-5 text-hob-gold" />
            <h2 className="font-serif text-xl font-bold text-hob-indigo">{t('Payments')}</h2>
            <span className="ml-auto text-sm text-gray-500">
              {t('{stars} ⭐ total', { stars: payments?.reduce((sum, p) => sum + p.amount, 0) ?? 0 })}
            </span>
          </div>
          {!payments?.length ? (
            <p className="text-center py-12 text-gray-400">{t('No payments yet.')}</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center gap-4 px-4 sm:px-6 py-3 text-sm">
                  <span className="text-gray-500 w-44">{new Date(p.createdAt).toLocaleString(locale)}</span>
                  <span className="flex-1">{p.botUser?.username ? `@${p.botUser.username}` : p.botUser?.firstName ?? '—'}</span>
                  <span className="font-semibold">{p.amount} ⭐</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`text-xs px-3 py-1 rounded-full border transition-colors ${
        active ? 'bg-hob-indigo text-white border-hob-indigo' : 'border-gray-200 text-gray-600 hover:border-hob-indigo'
      }`}
    >
      {children}
    </button>
  );
}
