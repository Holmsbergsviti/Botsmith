// Botsmith plans, priced by how many people use your bots each month.
// Shared by the website (pricing, account page) and the API (limits), so the
// numbers can't drift apart.

export const PLAN_IDS = ['FREE', 'STARTER', 'GROWTH', 'BUSINESS'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface PlanInfo {
  id: PlanId;
  name: string;
  /** US dollars per month */
  price: number;
  /** Different people who used any of your bots in the last 30 days */
  people: number;
  /** null = unlimited */
  bots: number | null;
  /** AI answers per bot per day on Botsmith's AI key (unlimited with your own key) */
  aiPerDay: number;
  /** Replies from simple /commands end with "Powered by Botsmith" */
  branding: boolean;
  blurb: string;
  extras: string[];
}

export const PLANS: Record<PlanId, PlanInfo> = {
  FREE: {
    id: 'FREE',
    name: 'Free',
    price: 0,
    people: 250,
    bots: 1,
    aiPerDay: 20,
    branding: true,
    blurb: 'Try everything with a small audience',
    extras: ['Every builder and block', 'Inbox, broadcasts, channels and groups'],
  },
  STARTER: {
    id: 'STARTER',
    name: 'Starter',
    price: 9,
    people: 1_000,
    bots: 3,
    aiPerDay: 100,
    branding: false,
    blurb: 'A shop, café or club getting going',
    extras: ['No Botsmith branding', 'Email support'],
  },
  GROWTH: {
    id: 'GROWTH',
    name: 'Growth',
    price: 29,
    people: 5_000,
    bots: 10,
    aiPerDay: 500,
    branding: false,
    blurb: 'Busy businesses and growing channels',
    extras: ['No Botsmith branding', 'Email support'],
  },
  BUSINESS: {
    id: 'BUSINESS',
    name: 'Business',
    price: 79,
    people: 25_000,
    bots: null,
    aiPerDay: 2_000,
    branding: false,
    blurb: 'Agencies and large audiences',
    extras: ['No Botsmith branding', 'Priority support'],
  },
};

/** Days a person counts as active after their last message or tap. */
export const ACTIVE_DAYS = 30;
/** Owners are warned at these shares of their limit. */
export const USAGE_WARNINGS = [0.8, 1] as const;

export const formatPeople = (n: number) => n.toLocaleString('en-US');

/** The cheapest plan that fits this many monthly people, or null when even Business is too small. */
export function planForPeople(people: number): PlanInfo | null {
  return PLAN_IDS.map((id) => PLANS[id]).find((p) => people <= p.people) ?? null;
}
