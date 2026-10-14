import type { Plan } from '@hob/db';

// Plan limits. Prices are shown on the landing page; keep the two in sync.
export const PLANS: Record<Plan, { name: string; bots: number }> = {
  GUEST: { name: 'Guest', bots: 1 },
  RESIDENT: { name: 'Resident', bots: 5 },
  NOBLE: { name: 'Noble', bots: Number.POSITIVE_INFINITY },
};

/** JSON can't carry Infinity, so unlimited is sent as null. */
export const botLimit = (plan: Plan): number | null => (Number.isFinite(PLANS[plan].bots) ? PLANS[plan].bots : null);
