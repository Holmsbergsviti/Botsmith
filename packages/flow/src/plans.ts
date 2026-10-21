// Botsmith pricing. Shared by the website (pricing, account page) and the API
// (limits), so the numbers can't drift apart.
//
// Free is deliberately small: enough to try Botsmith, not to run a business on.
// Grow is pay-as-you-grow: a base fee covers the first people, and each further
// person costs less the bigger the audience, so the bill rises with use while the
// price per person falls. Both plans also take a share of the Telegram Stars the
// bots earn; Telegram pays Stars to the owner's bot, so the share is added to the bill.

export const PLAN_IDS = ['FREE', 'GROW'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface PlanInfo {
  id: PlanId;
  name: string;
  blurb: string;
  /** Monthly people included; for Free it's also the limit (null = no limit) */
  people: number;
  peopleLimit: number | null;
  /** null = unlimited */
  bots: number | null;
  /** AI answers: none on Free; on Grow some are included each month, then they're billed */
  ai: boolean;
  aiIncluded: number;
  /** Share of Telegram Stars earned through the bots */
  salesFee: number;
  /** Replies from simple /commands end with "Powered by Botsmith" */
  branding: boolean;
  extras: string[];
}

export const PLANS: Record<PlanId, PlanInfo> = {
  FREE: {
    id: 'FREE',
    name: 'Free',
    blurb: 'Try Botsmith with a small audience',
    people: 50,
    peopleLimit: 50,
    bots: 1,
    ai: false,
    aiIncluded: 0,
    salesFee: 0.05,
    branding: true,
    extras: ['Every builder and block', 'Pauses after 30 days without use'],
  },
  GROW: {
    id: 'GROW',
    name: 'Grow',
    blurb: 'Pay as you grow: about 1¢ per person, and less as you scale',
    people: 500,
    peopleLimit: null,
    bots: null,
    ai: true,
    aiIncluded: 300,
    salesFee: 0.02,
    branding: false,
    extras: ['Every builder and block', 'Never pauses', 'No Botsmith branding', 'Priority support'],
  },
};

/** Grow's monthly base fee in US dollars, which includes PLANS.GROW.people people. */
export const GROW_BASE_PRICE = 4.99;

/** Price per 1,000 extra people, by audience size. Falls as the audience grows. */
export const PRICE_BANDS: { upTo: number; per1000: number }[] = [
  { upTo: 5_000, per1000: 5 },
  { upTo: 25_000, per1000: 3 },
  { upTo: 100_000, per1000: 2 },
  { upTo: Number.POSITIVE_INFINITY, per1000: 1 },
];

/**
 * AI answers past the included ones, per 1,000, in US dollars. An answer costs us
 * about $0.0002 to $0.0006 on Claude Haiku 5.5 ($0.10 / $0.50 per million input /
 * output tokens; a few hundred to a few thousand tokens of business info and chat
 * per answer), so this covers the API with a margin. Owners with their own
 * Anthropic key aren't billed for AI.
 */
export const AI_PRICE_PER_1000 = 1;
/** Safety cap on billed AI answers per bot per day, against runaway loops or abuse. */
export const AI_DAILY_CAP = 2_000;

/** What Telegram pays developers per Star, in US dollars (approximate). */
export const STAR_USD = 0.013;

/** Free-plan bots that nobody has used or edited for this many days are paused. Grow bots never are. */
export const FREE_IDLE_PAUSE_DAYS = 30;
/** The owner is warned this many days before the pause. */
export const FREE_IDLE_WARN_DAYS = 7;

/** Days a person counts as active after their last message or tap. */
export const ACTIVE_DAYS = 30;
/** Free accounts are warned at these shares of their people limit. */
export const USAGE_WARNINGS = [0.8, 1] as const;

const round2 = (n: number) => Math.round(n * 100) / 100;
export const formatPeople = (n: number) => n.toLocaleString('en-US');
export const formatUsd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** Grow's monthly price for this many people: the base fee, then each extra person at their band's rate. */
export function growPrice(people: number): number {
  let price = GROW_BASE_PRICE;
  let from = PLANS.GROW.people;
  for (const band of PRICE_BANDS) {
    if (people <= from) break;
    const inBand = Math.min(people, band.upTo) - from;
    price += (inBand * band.per1000) / 1000;
    from = band.upTo;
  }
  return round2(price);
}

export interface Bill {
  /** People part, in US dollars */
  usage: number;
  /** AI answers on Botsmith's key, and what the ones past the included cost */
  aiAnswers: number;
  ai: number;
  /** Stars earned through the bots in the period */
  stars: number;
  /** Share of those Stars, in Stars and in dollars */
  feeStars: number;
  fee: number;
  total: number;
  /** Usage price per person, in US cents */
  centsPerPerson: number;
}

/** What AI answers past the plan's included ones cost, in US dollars. */
export const aiPrice = (plan: PlanId, answers: number) =>
  PLANS[plan].ai ? round2((Math.max(0, answers - PLANS[plan].aiIncluded) * AI_PRICE_PER_1000) / 1000) : 0;

/** The monthly bill for a plan, an audience, the Stars the bots earned and AI answers on Botsmith's key. */
export function estimateBill(plan: PlanId, people: number, stars = 0, aiAnswers = 0): Bill {
  const usage = plan === 'FREE' ? 0 : growPrice(people);
  const feeStars = Math.round(stars * PLANS[plan].salesFee);
  const fee = round2(feeStars * STAR_USD);
  const ai = aiPrice(plan, aiAnswers);
  return {
    usage,
    aiAnswers: PLANS[plan].ai ? aiAnswers : 0,
    ai,
    stars,
    feeStars,
    fee,
    total: round2(usage + fee + ai),
    centsPerPerson: people > 0 ? round2((usage / people) * 100) : 0,
  };
}

/** Whether Free can't hold this audience. */
export const needsGrow = (people: number) => people > (PLANS.FREE.peopleLimit ?? Infinity);
