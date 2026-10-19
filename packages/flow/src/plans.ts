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
  /** AI answers per bot per day on Botsmith's AI key (unlimited with your own key) */
  aiPerDay: number;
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
    blurb: 'Try every feature with a small audience',
    people: 50,
    peopleLimit: 50,
    bots: 1,
    aiPerDay: 5,
    salesFee: 0.05,
    branding: true,
    extras: ['Every builder and block'],
  },
  GROW: {
    id: 'GROW',
    name: 'Grow',
    blurb: 'Pay as you grow; each person gets cheaper as you scale',
    people: 500,
    peopleLimit: null,
    bots: null,
    aiPerDay: 1_000,
    salesFee: 0.02,
    branding: false,
    extras: ['Every builder and block', 'No Botsmith branding', 'Priority support'],
  },
};

/** Grow's monthly base fee in US dollars, which includes PLANS.GROW.people people. */
export const GROW_BASE_PRICE = 9;

/** Price per 1,000 extra people, by audience size. Falls as the audience grows. */
export const PRICE_BANDS: { upTo: number; per1000: number }[] = [
  { upTo: 5_000, per1000: 10 },
  { upTo: 25_000, per1000: 7 },
  { upTo: 100_000, per1000: 4 },
  { upTo: Number.POSITIVE_INFINITY, per1000: 2 },
];

/** What Telegram pays developers per Star, in US dollars (approximate). */
export const STAR_USD = 0.013;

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
  /** Usage part, in US dollars */
  usage: number;
  /** Stars earned through the bots in the period */
  stars: number;
  /** Share of those Stars, in Stars and in dollars */
  feeStars: number;
  fee: number;
  total: number;
  /** Usage price per person, in US cents */
  centsPerPerson: number;
}

/** The monthly bill for a plan, an audience and the Stars the bots earned. */
export function estimateBill(plan: PlanId, people: number, stars = 0): Bill {
  const usage = plan === 'FREE' ? 0 : growPrice(people);
  const feeStars = Math.round(stars * PLANS[plan].salesFee);
  const fee = round2(feeStars * STAR_USD);
  return {
    usage,
    stars,
    feeStars,
    fee,
    total: round2(usage + fee),
    centsPerPerson: people > 0 ? round2((usage / people) * 100) : 0,
  };
}

/** Whether Free can't hold this audience. */
export const needsGrow = (people: number) => people > (PLANS.FREE.peopleLimit ?? Infinity);
