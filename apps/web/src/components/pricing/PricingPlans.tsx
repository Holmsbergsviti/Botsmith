import React, { useState } from 'react';
import { Check, Sparkles, Star, Users } from 'lucide-react';
import {
  AI_PRICE_PER_1000,
  GROW_BASE_PRICE,
  PLANS,
  PLAN_IDS,
  PRICE_BANDS,
  STAR_USD,
  estimateBill,
  formatPeople,
  formatUsd,
  needsGrow,
  type PlanId,
} from '@hob/flow';
import { cn } from '../../lib/utils';

// Slider positions: audience sizes and monthly Stars sales
const PEOPLE_STOPS = [50, 100, 250, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000];
const STAR_STOPS = [0, 500, 1_000, 5_000, 10_000, 50_000, 100_000, 500_000];
const AI_STOPS = [0, 300, 1_000, 5_000, 20_000, 100_000];

const nearest = (stops: number[], value: number) => stops.reduce((best, s, i) => (Math.abs(s - value) < Math.abs(stops[best]! - value) ? i : best), 0);

/**
 * Free vs Grow, with sliders for audience and Stars sales that show the exact bill.
 * `current` marks the signed-in person's plan; `action` renders the button under each card.
 */
export default function PricingPlans({
  current,
  initialPeople = 1_000,
  initialStars = 0,
  initialAi = 0,
  action,
}: {
  initialAi?: number;
  current?: PlanId;
  initialPeople?: number;
  initialStars?: number;
  action: (plan: PlanId, recommended: boolean) => React.ReactNode;
}) {
  const [peopleStop, setPeopleStop] = useState(() => nearest(PEOPLE_STOPS, initialPeople));
  const [starStop, setStarStop] = useState(() => nearest(STAR_STOPS, initialStars));
  const [aiStop, setAiStop] = useState(() => nearest(AI_STOPS, initialAi));
  const aiAnswers = AI_STOPS[aiStop]!;
  const people = PEOPLE_STOPS[peopleStop]!;
  const stars = STAR_STOPS[starStop]!;
  const recommended: PlanId = needsGrow(people) ? 'GROW' : 'FREE';

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 grid md:grid-cols-3 gap-6">
        <Slider
          id="people-slider"
          icon={<Users className="w-4 h-4 text-hob-indigo" />}
          label="People using your bots each month"
          value={formatPeople(people)}
          stop={peopleStop}
          max={PEOPLE_STOPS.length - 1}
          onChange={setPeopleStop}
          valueText={`${formatPeople(people)} people a month`}
        />
        <Slider
          id="stars-slider"
          icon={<Star className="w-4 h-4 text-hob-indigo" />}
          label="Sales in your bots each month"
          value={stars ? `≈ ${formatUsd(Math.round(stars * STAR_USD))}` : 'None'}
          stop={starStop}
          max={STAR_STOPS.length - 1}
          onChange={setStarStop}
          valueText={`${formatPeople(stars)} Stars a month, about ${formatUsd(Math.round(stars * STAR_USD))}`}
        />
        <Slider
          id="ai-slider"
          icon={<Sparkles className="w-4 h-4 text-hob-indigo" />}
          label="AI answers each month"
          value={formatPeople(aiAnswers)}
          stop={aiStop}
          max={AI_STOPS.length - 1}
          onChange={setAiStop}
          valueText={`${formatPeople(aiAnswers)} AI answers a month`}
        />
        <div className="md:col-span-3 grid sm:grid-cols-2 gap-3 text-xs text-gray-500">
          <p>
            <strong className="text-hob-charcoal">People:</strong> each person who uses your bots counts once a month, however many messages
            they send.
          </p>
          <p>
            <strong className="text-hob-charcoal">Sales:</strong> customers pay in your bot with Telegram Stars ⭐, Telegram's in-app
            currency. The money goes to your bot and you withdraw it in Telegram. If you sell, Botsmith takes a small share, charged to your
            card once a month.
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {PLAN_IDS.map((id) => {
          const plan = PLANS[id];
          const bill = estimateBill(id, people, stars, aiAnswers);
          const tooSmall = id === 'FREE' && needsGrow(people);
          const isRecommended = recommended === id;
          const isCurrent = current === id;
          return (
            <div
              key={id}
              className={cn(
                'relative bg-white rounded-2xl border-2 p-5 sm:p-6 flex flex-col',
                isRecommended ? 'border-hob-indigo shadow-md' : 'border-gray-100',
              )}
            >
              {(isRecommended || isCurrent) && (
                <span
                  className={cn(
                    'absolute -top-3 left-5 text-xs font-semibold px-2.5 py-0.5 rounded-full',
                    isCurrent ? 'bg-hob-sage text-hob-charcoal' : 'bg-hob-indigo text-white',
                  )}
                >
                  {isCurrent ? 'Your plan' : 'Fits your audience'}
                </span>
              )}
              <h3 className="font-serif text-2xl font-bold text-hob-indigo">{plan.name}</h3>
              <p className="text-sm text-gray-500 mt-1">{plan.blurb}</p>

              <div className="mt-4">
                {tooSmall ? (
                  <p className="text-sm text-gray-500">
                    Free holds up to {formatPeople(plan.peopleLimit ?? 0)} people. Move the slider down, or pick Grow.
                  </p>
                ) : (
                  <>
                    <p>
                      <span className="text-4xl font-bold text-hob-charcoal">{formatUsd(bill.total)}</span>
                      <span className="text-gray-400 text-sm"> /month</span>
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {id === 'GROW' ? (
                        <>
                          {formatUsd(bill.usage)} for {formatPeople(people)} people ({bill.centsPerPerson}¢ each)
                          {bill.ai > 0 && <> + {formatUsd(bill.ai)} AI answers</>}
                          {bill.fee > 0 && <> + {formatUsd(bill.fee)} sales share</>}
                        </>
                      ) : bill.fee > 0 ? (
                        <>No fee for people, {formatUsd(bill.fee)} sales share</>
                      ) : (
                        <>Nothing to pay until your bots sell something</>
                      )}
                    </p>
                  </>
                )}
              </div>

              <ul className="mt-4 space-y-2 text-sm text-gray-600 flex-1">
                {[
                  id === 'FREE'
                    ? `Up to ${formatPeople(plan.peopleLimit ?? 0)} people a month`
                    : `${formatUsd(GROW_BASE_PRICE)} a month includes ${formatPeople(plan.people)} people, then cheaper per person as you grow`,
                  plan.bots === null ? 'Unlimited bots' : `${plan.bots} bot`,
                  `${Math.round(plan.salesFee * 100)}% of your sales (only if you sell)`,
                  plan.ai
                    ? `AI answers: ${formatPeople(plan.aiIncluded)} a month included, then ${formatUsd(AI_PRICE_PER_1000)} per 1,000 (free with your own Anthropic key)`
                    : 'No AI answers',
                  ...(plan.branding ? ['"Powered by Botsmith" on simple replies'] : []),
                  ...plan.extras,
                ].map((point) => (
                  <li key={point} className="flex gap-2">
                    <Check className="w-4 h-4 text-hob-sage shrink-0 mt-0.5" /> {point}
                  </li>
                ))}
              </ul>
              <div className="mt-5">{action(id, isRecommended)}</div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6">
        <h3 className="font-serif text-lg font-bold text-hob-indigo">The more people, the less each costs</h3>
        <p className="text-sm text-gray-500 mt-1">
          On Grow, {formatUsd(GROW_BASE_PRICE)} covers your first {formatPeople(PLANS.GROW.people)} people. Each band after that is cheaper.
        </p>
        <table className="w-full text-sm mt-3">
          <thead>
            <tr className="text-left text-xs text-gray-400">
              <th className="py-1 font-medium">People a month</th>
              <th className="py-1 font-medium text-right">Per 1,000 extra people</th>
            </tr>
          </thead>
          <tbody>
            {PRICE_BANDS.map((band, i) => {
              const from = i === 0 ? PLANS.GROW.people : PRICE_BANDS[i - 1]!.upTo;
              return (
                <tr key={band.upTo} className="border-t border-gray-50">
                  <td className="py-2">
                    {Number.isFinite(band.upTo) ? `${formatPeople(from + 1)} to ${formatPeople(band.upTo)}` : `Over ${formatPeople(from)}`}
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums">{formatUsd(band.per1000)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Slider({
  id,
  icon,
  label,
  value,
  stop,
  max,
  onChange,
  valueText,
}: {
  id: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  stop: number;
  max: number;
  onChange: (stop: number) => void;
  valueText: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-medium text-hob-charcoal">
        <span className="flex items-center gap-2">
          {icon} {label}
        </span>
        <span className="text-xl font-bold text-hob-indigo tabular-nums">{value}</span>
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={1}
        value={stop}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full mt-3 accent-hob-indigo"
        aria-valuetext={valueText}
      />
    </div>
  );
}
