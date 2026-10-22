import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, ChevronLeft, Eraser } from 'lucide-react';
import { allBlocks } from '@hob/flow';
import { analyticsApi, appsApi, botsApi, flowsApi } from '../lib/api';
import Navbar from '../components/layout/Navbar';
import ResetDataDialog from '../components/ResetDataDialog';
import Spinner from '../components/ui/Spinner';
import { BLOCKS, summary } from '../components/flow/blocks';
import { barWidth, saleName } from '../lib/analytics';
import { cn } from '../lib/utils';
import { activeLocale, useT } from '../i18n';

const RANGES = [7, 30, 90] as const;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const shortDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(activeLocale(), { month: 'short', day: 'numeric' });

export default function AnalyticsPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { t } = useT();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [resetting, setResetting] = useState(false);
  const { data: bot } = useQuery({ queryKey: ['bot', botId], queryFn: () => botsApi.get(botId!).then((r) => r.data.bot), enabled: !!botId });
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', botId, days],
    queryFn: () => analyticsApi.get(botId!, days).then((r) => r.data),
    enabled: !!botId,
  });
  const { data: flow } = useQuery({ queryKey: ['flow', botId], queryFn: () => flowsApi.get(botId!).then((r) => r.data.draft), enabled: !!botId });
  const { data: app } = useQuery({ queryKey: ['app', botId], queryFn: () => appsApi.get(botId!).then((r) => r.data.draft), enabled: !!botId });
  const nodes = new Map((flow?.nodes ?? []).map((n) => [n.id, n]));
  const appBlocks = app ? allBlocks(app) : [];
  const flowName = (id: string) => {
    const node = nodes.get(id);
    return node ? summary(node) || t(BLOCKS[node.type].label) : undefined;
  };

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      {resetting && <ResetDataDialog botId={botId!} preselect={['submissions', 'chats', 'stats']} onClose={() => setResetting(false)} />}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? t('Bot')}
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-hob-indigo" />
            <h1 className="font-serif text-2xl font-bold text-hob-indigo">{t('Analytics')}</h1>
          </div>
          <div className="flex items-center gap-3">
          {bot && !bot.shared && (
            <button onClick={() => setResetting(true)} title={t('Clear the chats, sign-ups and numbers, for example after testing')} className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 hover:border-red-200 hover:text-red-600">
              <Eraser className="w-4 h-4" /> {t('Reset data…')}
            </button>
          )}
          <div className="inline-flex rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Time range')}>
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setDays(r)}
                aria-pressed={days === r}
                className={cn('px-3 py-1.5 text-sm rounded-lg', days === r ? 'bg-hob-indigo text-white' : 'text-gray-600 hover:text-hob-indigo')}
              >
                {t('{count} days', { count: r })}
              </button>
            ))}
          </div>
          </div>
        </div>

        {isLoading || !data ? (
          <Spinner />
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Tile label={t('People in total')} value={data.totalPeople} />
              <Tile label={t('New in {count} days', { count: days })} value={sum(data.series.newPeople)} />
              <Tile label={t('Messages received in {count} days', { count: days })} value={sum(data.series.messagesIn)} />
              <Tile label={t('Stars earned in {count} days', { count: days })} value={`${sum(data.series.stars)} ⭐`} />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <DailyChart title={t('New people')} days={data.days} values={data.series.newPeople} />
              <DailyChart title={t('Active people (sent a message)')} days={data.days} values={data.series.activePeople} />
              <DailyChart title={t('Messages received')} days={data.days} values={data.series.messagesIn} />
              <DailyChart title={t('Stars earned')} days={data.days} values={data.series.stars} unit="⭐" />
              <DailyChart title={t('Bookings and form answers')} days={data.days} values={data.series.answers} />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <Breakdown
                title={t('Bookings and form answers')}
                hint={t('What people sent you from your Mini App in this period. A cancelled booking is not counted.')}
                empty={t('Nothing yet. Add a form or a booking block to your Mini App.')}
                rows={data.forms.map((f) => ({ key: f.formName, label: f.formName, tag: f.booking ? t('Booking') : t('Form'), value: f.count, text: String(f.count) }))}
              />
              <Breakdown
                title={t('What sold')}
                hint={t('What people paid for in Stars in this period, best first.')}
                empty={t('No sales in this period yet.')}
                rows={data.sales.map((x) => ({ key: x.nodeId, label: saleName(x.nodeId, flowName, appBlocks) ?? t('Deleted item'), tag: t('Sold: {count}', { count: x.sold }), value: x.stars, text: `${x.stars} ⭐` }))}
              />
            </div>
            <p className="text-xs text-gray-400">{t('Days are counted in UTC.')}</p>
          </>
        )}
      </main>
    </div>
  );
}

/** A short list of named rows with a bar each, longest first */
function Breakdown({ title, hint, empty, rows }: { title: string; hint: string; empty: string; rows: { key: string; label: string; tag: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-3">
      <h2 className="font-serif text-xl font-bold text-hob-indigo">{title}</h2>
      <p className="text-sm text-gray-500">{hint}</p>
      {!rows.length ? (
        <p className="text-sm text-gray-400 py-6 text-center">{empty}</p>
      ) : (
        <ul className="text-sm">
          {rows.map((r) => (
            <li key={r.key} className="border-t border-gray-50 py-2 space-y-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="line-clamp-1 text-hob-charcoal">{r.label}</span>
                <span className="shrink-0 text-xs text-gray-400">{r.tag}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 rounded-full bg-gray-100">
                  <div className="h-2 rounded-full bg-hob-indigo" style={{ width: barWidth(r.value, max) }} />
                </div>
                <span className="w-16 text-right tabular-nums text-gray-600">{r.text}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Tile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <p className="text-2xl font-bold text-hob-indigo tabular-nums">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  );
}

/** One series of daily bars with a hover readout. */
function DailyChart({ title, days, values, unit = '' }: { title: string; days: string[]; values: number[]; unit?: string }) {
  const { t } = useT();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...values);
  const W = 600;
  const H = 120;
  const gap = days.length > 40 ? 1 : 2;
  const bw = W / days.length;
  const shown = hover ?? values.length - 1;
  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <h3 className="text-sm font-medium text-hob-charcoal">{title}</h3>
        <p className="text-xs text-gray-500 tabular-nums" aria-live="polite">
          {shortDay(days[shown]!)}: <span className="font-semibold text-hob-charcoal">{values[shown]}{unit && ` ${unit}`}</span>
        </p>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H + 18}`}
        className="w-full h-auto"
        role="img"
        aria-label={t('{title}, {count} days, {total} in total', { title, count: days.length, total: sum(values) })}
        onMouseLeave={() => setHover(null)}
      >
        <line x1={0} x2={W} y1={H} y2={H} stroke="currentColor" className="text-gray-200" strokeWidth={1} />
        {values.map((v, i) => {
          const h = v ? Math.max(3, (v / max) * (H - 6)) : 0;
          return (
            <g key={days[i]} onMouseEnter={() => setHover(i)}>
              {/* Full-height hit area, wider than the bar */}
              <rect x={i * bw} y={0} width={bw} height={H} fill="transparent" />
              {h > 0 && (
                <rect
                  x={i * bw + gap / 2}
                  y={H - h}
                  width={Math.max(1, bw - gap)}
                  height={h}
                  rx={Math.min(4, (bw - gap) / 2)}
                  className={cn('fill-hob-indigo', hover !== null && hover !== i && 'opacity-50')}
                />
              )}
            </g>
          );
        })}
        <text x={0} y={H + 14} className="fill-gray-400" fontSize={11}>{shortDay(days[0]!)}</text>
        <text x={W} y={H + 14} textAnchor="end" className="fill-gray-400" fontSize={11}>{shortDay(days[days.length - 1]!)}</text>
      </svg>
    </section>
  );
}
