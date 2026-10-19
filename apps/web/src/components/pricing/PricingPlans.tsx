import React, { useState } from 'react';
import { Check, Users } from 'lucide-react';
import { PLANS, PLAN_IDS, formatPeople, planForPeople, type PlanId } from '@hob/flow';
import { cn } from '../../lib/utils';

// Audience sizes on the "how many people" slider
const STOPS = [100, 250, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000];

/**
 * Plan cards priced by monthly people, with a slider that picks the plan for your audience.
 * `current` marks the signed-in person's plan; `action` renders the button under each card.
 */
export default function PricingPlans({
  current,
  initialPeople = 1_000,
  action,
  narrow,
}: {
  /** Two cards per row even on wide screens (inside a narrow column) */
  narrow?: boolean;
  current?: PlanId;
  initialPeople?: number;
  action: (plan: PlanId, recommended: boolean) => React.ReactNode;
}) {
  const startIndex = Math.max(0, STOPS.findIndex((s) => s >= initialPeople));
  const [stop, setStop] = useState(startIndex === -1 ? STOPS.length - 1 : startIndex);
  const people = STOPS[stop]!;
  const fit = planForPeople(people);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6">
        <label htmlFor="people-slider" className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-medium text-hob-charcoal">
          <span className="flex items-center gap-2">
            <Users className="w-4 h-4 text-hob-indigo" /> How many people will use your bots each month?
          </span>
          <span className="text-2xl font-bold text-hob-indigo tabular-nums">
            {people === STOPS[STOPS.length - 1] ? `${formatPeople(people)}+` : formatPeople(people)}
          </span>
        </label>
        <input
          id="people-slider"
          type="range"
          min={0}
          max={STOPS.length - 1}
          step={1}
          value={stop}
          onChange={(e) => setStop(Number(e.target.value))}
          className="w-full mt-3 accent-hob-indigo"
          aria-valuetext={`${formatPeople(people)} people a month`}
        />
        <p className="text-sm text-gray-500 mt-2">
          {fit ? (
            <>
              The <strong className="text-hob-charcoal">{fit.name}</strong> plan fits:{' '}
              {fit.price ? `$${fit.price} a month` : 'free'}.
            </>
          ) : (
            <>More than {formatPeople(PLANS.BUSINESS.people)} people a month? We'll set up a custom plan for you.</>
          )}{' '}
          People count once a month, however many messages they send and however many of your bots they use.
        </p>
      </div>

      <div className={cn('grid sm:grid-cols-2 gap-4', !narrow && 'lg:grid-cols-4')}>
        {PLAN_IDS.map((id) => {
          const plan = PLANS[id];
          const recommended = fit?.id === id;
          const isCurrent = current === id;
          return (
            <div
              key={id}
              className={cn(
                'relative bg-white rounded-2xl border-2 p-5 flex flex-col transition-colors',
                recommended ? 'border-hob-indigo shadow-md' : isCurrent ? 'border-hob-sage' : 'border-gray-100',
              )}
            >
              {(recommended || isCurrent) && (
                <span
                  className={cn(
                    'absolute -top-3 left-5 text-xs font-semibold px-2.5 py-0.5 rounded-full',
                    recommended ? 'bg-hob-indigo text-white' : 'bg-hob-sage text-hob-charcoal',
                  )}
                >
                  {isCurrent ? 'Your plan' : 'Fits your audience'}
                </span>
              )}
              <h3 className="font-serif text-xl font-bold text-hob-indigo">{plan.name}</h3>
              <p className="text-xs text-gray-500 mt-1 min-h-[2rem]">{plan.blurb}</p>
              <p className="mt-3">
                <span className="text-3xl font-bold text-hob-charcoal">{plan.price ? `$${plan.price}` : 'Free'}</span>
                {plan.price > 0 && <span className="text-gray-400 text-sm"> /month</span>}
              </p>
              <p className="mt-3 text-sm font-semibold text-hob-charcoal">Up to {formatPeople(plan.people)} people a month</p>
              <ul className="mt-3 space-y-2 text-sm text-gray-600 flex-1">
                {[
                  plan.bots === null ? 'Unlimited bots' : `${plan.bots} bot${plan.bots === 1 ? '' : 's'}`,
                  `${formatPeople(plan.aiPerDay)} AI answers a day per bot`,
                  ...plan.extras,
                ].map((point) => (
                  <li key={point} className="flex gap-2">
                    <Check className="w-4 h-4 text-hob-sage shrink-0 mt-0.5" /> {point}
                  </li>
                ))}
              </ul>
              <div className="mt-5">{action(id, recommended)}</div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-gray-400 text-center">
        Every plan has every feature. Money people pay your bots in Telegram Stars goes to you; Botsmith takes no cut.
      </p>
    </div>
  );
}
