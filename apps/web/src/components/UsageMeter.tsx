import React from 'react';
import { formatUsd, type Bill, type PlanId } from '@hob/flow';
import { cn } from '../lib/utils';
import { useCountUp } from '../lib/useCountUp';
import { useT } from '../i18n';

/** A small pulsing dot that says the number beside it keeps updating. */
export function LiveDot() {
  const { t } = useT();
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-700">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
      </span>
      {t('Live')}
    </span>
  );
}

interface Props {
  plan: PlanId;
  people: number;
  /** null on Grow, which has no limit */
  limit: number | null;
  stars: number;
  bill?: Bill;
  growBill?: Bill;
}

/** What the last 30 days cost on your plan, as one big number that updates as your bots are used, with where it comes from. */
export default function UsageMeter({ plan, people, limit, stars, bill, growBill }: Props) {
  const { t, locale } = useT();
  const num = (n: number) => n.toLocaleString(locale);
  const total = useCountUp(bill?.total ?? 0);
  const over = limit !== null && people > limit;
  const share = limit ? Math.min(1, people / limit) : 0;
  const free = plan === 'FREE';

  const rows: { label: string; detail: string; amount: string }[] = [
    {
      label: t('People'),
      detail: limit === null ? num(people) : t('{used} of {limit}', { used: num(people), limit: num(limit) }),
      amount: free ? t('Included') : formatUsd(bill?.usage ?? 0),
    },
    ...(!free && bill?.aiAnswers ? [{ label: t('AI answers'), detail: num(bill.aiAnswers), amount: formatUsd(bill.ai) }] : []),
    {
      label: t('Share of sales'),
      detail: `${num(stars)} ⭐`,
      amount: bill && bill.fee > 0 ? formatUsd(bill.fee) : formatUsd(0),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">{t('Charged so far, last 30 days')}</p>
          <p className="mt-1 font-serif text-4xl sm:text-5xl font-bold tabular-nums text-hob-indigo">{bill ? formatUsd(total) : '…'}</p>
          {!free && bill && bill.centsPerPerson > 0 && (
            <p className="mt-1 text-sm text-gray-500">{t('about {cents}¢ per person', { cents: Math.round(bill.centsPerPerson * 10) / 10 })}</p>
          )}
        </div>
        <LiveDot />
      </div>

      {limit !== null && (
        <div
          className="h-2.5 overflow-hidden rounded-full bg-gray-100"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={people}
          aria-label={t('People this month')}
        >
          <div
            className={cn('h-full rounded-full transition-[width] duration-500', over ? 'bg-red-500' : share >= 0.8 ? 'bg-hob-gold' : 'bg-hob-indigo')}
            style={{ width: `${Math.max(share * 100, people ? 2 : 0)}%` }}
          />
        </div>
      )}

      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100 text-sm">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="font-medium text-hob-charcoal">{row.label}</span>
            <span className="flex items-baseline gap-3">
              <span className="text-gray-500 tabular-nums">{row.detail}</span>
              <span className="w-16 text-right font-semibold tabular-nums text-hob-charcoal">{row.amount}</span>
            </span>
          </li>
        ))}
      </ul>

      {over && <p className="text-sm text-red-600">{t("You're over the Free plan's people. Grow has no limit.")}</p>}
      {free && growBill && (over || people > (limit ?? 0) * 0.8) && (
        <p className="text-sm text-gray-500">{t('On Grow, the same month would cost {usd} with no people limit.', { usd: formatUsd(growBill.total) })}</p>
      )}
    </div>
  );
}
