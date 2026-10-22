import React, { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock, X } from 'lucide-react';
import { flowsApi, type Submission } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { dayLabel, timeRange, viewBookings, whoList, type BookingView } from '../lib/bookings';
import Button from './ui/Button';
import Textarea from './ui/Textarea';
import { useT } from '../i18n';

/** The bookings under Submissions: what is coming up, who booked it, and a way to cancel one or several with a message */
export default function BookingsSection({ botId, bookings }: { botId: string; bookings: Submission[] }) {
  const { t, locale } = useT();
  const [view, setView] = useState<BookingView>('upcoming');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [cancelling, setCancelling] = useState<Submission[] | null>(null);

  const shown = useMemo(() => viewBookings(bookings, view), [bookings, view]);
  const chosen = shown.filter((b) => picked.has(b.id));
  const allPicked = shown.length > 0 && chosen.length === shown.length;
  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const tab = (key: BookingView, label: string) => (
    <button
      key={key}
      type="button"
      aria-pressed={view === key}
      onClick={() => setView(key)}
      className={`text-xs px-3 py-1 rounded-full border transition-colors ${view === key ? 'bg-hob-indigo text-white border-hob-indigo' : 'border-gray-200 text-gray-600 hover:border-hob-indigo'}`}
    >
      {label}
    </button>
  );

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
      {cancelling && (
        <CancelBookingsDialog
          botId={botId}
          bookings={cancelling}
          onClose={() => setCancelling(null)}
          onDone={(ids) => {
            setPicked((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
            setCancelling(null);
          }}
        />
      )}
      <div className="flex flex-wrap items-center gap-3 px-4 sm:px-6 py-4 border-b border-gray-100">
        <CalendarClock className="w-5 h-5 text-hob-indigo" />
        <h2 className="font-serif text-xl font-bold text-hob-indigo mr-auto">{t('Bookings')}</h2>
        <div className="flex gap-1.5">
          {tab('upcoming', t('Upcoming'))}
          {tab('past', t('Past'))}
          {tab('all', t('All'))}
        </div>
        {chosen.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => setCancelling(chosen)}>
            {t('Cancel {n} selected', { n: chosen.length })}
          </Button>
        )}
      </div>

      {!shown.length ? (
        <p className="text-center py-10 text-gray-400">{view === 'upcoming' ? t('No bookings coming up.') : view === 'past' ? t('No past bookings.') : t('No bookings yet.')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="pl-4 sm:pl-6 py-3 w-8">
                  <input type="checkbox" aria-label={t('Select all')} checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(shown.map((b) => b.id)))} />
                </th>
                <th className="px-3 py-3 font-medium">{t('When')}</th>
                <th className="px-3 py-3 font-medium">{t('Service')}</th>
                <th className="px-3 py-3 font-medium">{t('Name')}</th>
                <th className="px-3 py-3 font-medium">{t('Phone')}</th>
                <th className="px-3 py-3 font-medium">{t('User')}</th>
                <th className="px-3 sm:px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {shown.map((b) => (
                <tr key={b.id} className={picked.has(b.id) ? 'bg-hob-indigo/5' : 'hover:bg-gray-50'}>
                  <td className="pl-4 sm:pl-6 py-3">
                    <input type="checkbox" aria-label={t('Select')} checked={picked.has(b.id)} onChange={() => toggle(b.id)} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span className="font-medium text-hob-charcoal">{dayLabel(b.data.date!, locale)}</span>
                    <span className="block text-xs text-gray-500">{timeRange(b.data)}</span>
                  </td>
                  <td className="px-3 py-3">
                    {b.data.service}
                    {b.data.price && <span className="block text-xs text-gray-500">{b.data.price}</span>}
                  </td>
                  <td className="px-3 py-3 text-hob-charcoal">{b.data.name}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-gray-600">{b.data.phone ?? ''}</td>
                  <td className="px-3 py-3 text-gray-600">{b.botUser?.username ? `@${b.botUser.username}` : b.botUser?.firstName ?? '—'}</td>
                  <td className="px-3 sm:px-6 py-3 text-right whitespace-nowrap">
                    <button className="text-xs font-medium text-red-600 hover:underline" onClick={() => setCancelling([b])}>
                      {t('Cancel booking')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Asks what to tell the customers, then cancels: the booking is deleted, its time is free again, and they get a message */
function CancelBookingsDialog({ botId, bookings, onClose, onDone }: { botId: string; bookings: Submission[]; onClose: () => void; onDone: (ids: string[]) => void }) {
  const { t } = useT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [message, setMessage] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const reachable = bookings.filter((b) => b.botUser).length;

  const run = async () => {
    setBusy(true);
    try {
      const { data } = await flowsApi.cancelBookings(botId, bookings.map((b) => b.id), { message: message.trim() || undefined, notify });
      await qc.invalidateQueries({ queryKey: ['submissions', botId] });
      toast(
        [
          data.removed === 1 ? t('Booking cancelled. That time is free again.') : t('{n} bookings cancelled. Those times are free again.', { n: data.removed }),
          notify && data.notified ? t('{n} told in Telegram.', { n: data.notified }) : '',
          notify && data.unreachable ? t('{n} could not be reached (they may have blocked the bot), so tell them yourself.', { n: data.unreachable }) : '',
        ]
          .filter(Boolean)
          .join(' '),
        data.unreachable ? 'info' : 'success',
      );
      onDone(bookings.map((b) => b.id));
    } catch (err) {
      toast((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Could not cancel. Try again.'), 'error');
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4 animate-fade-in" role="dialog" aria-modal="true" onClick={busy ? undefined : onClose}>
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto animate-sheet-up sm:animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-2">
          <h2 className="font-serif text-xl font-bold text-hob-indigo">{bookings.length === 1 ? t('Cancel this booking?') : t('Cancel {n} bookings?', { n: bookings.length })}</h2>
          <button onClick={onClose} disabled={busy} aria-label={t('Close')} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-gray-600 mb-4">
          {whoList(bookings, (n) => t('{n} more', { n }), t('and'))}. {t('Their times become free again.')}
        </p>
        <label className="flex items-start gap-2 text-sm text-hob-charcoal mb-3">
          <input type="checkbox" className="mt-0.5" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          <span>
            {t('Tell them in Telegram')}
            {notify && reachable < bookings.length && <span className="block text-xs text-gray-500">{t("{n} did not book through Telegram, so they can't be told.", { n: bookings.length - reachable })}</span>}
          </span>
        </label>
        {notify && (
          <Textarea
            label={t('Message to them (optional)')}
            rows={3}
            maxLength={500}
            value={message}
            placeholder={t('For example: Sorry, we are closed that day. Please pick another time.')}
            onChange={(e) => setMessage(e.target.value)}
          />
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t('Keep')}
          </Button>
          <Button variant="danger" onClick={() => void run()} loading={busy}>
            {bookings.length === 1 ? t('Cancel booking') : t('Cancel bookings')}
          </Button>
        </div>
      </div>
    </div>
  );
}
