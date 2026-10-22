// Someone who starts building before signing up is a guest. When they sign up or sign in in the same browser, the
// guest's token is kept here until their bots have moved to the account (components/GuestAdopter.tsx).

export const GUEST_KEY = 'hob_guest_token';

/** Where to send someone after they sign up or in from a gate: a path inside Botsmith, or nothing */
export function nextPath(state: unknown): string | undefined {
  const next = (state as { next?: unknown } | null)?.next;
  // Only paths of this site, never another address
  return typeof next === 'string' && /^\/(?!\/)/.test(next) ? next : undefined;
}
