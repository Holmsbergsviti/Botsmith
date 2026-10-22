import type { FastifyInstance } from 'fastify';

// A sign-in is a signed token that lasts 30 days. To end sessions early (a changed password, "sign out
// everywhere", a deleted account) we remember a per-user "valid after" time and refuse older tokens.

export const SESSION_ENDED = 'Your session has ended. Please log in again.';

export interface SessionState {
  exists: boolean;
  /** Milliseconds; tokens issued before this are refused */
  validAfter: number;
  /** A guest account: someone who has not signed up yet (see lib/guests.ts) */
  isGuest?: boolean;
}

/** Whether a token issued at `iat` (seconds) still counts. */
export function sessionIsValid(state: SessionState, iat: number | undefined): boolean {
  if (!state.exists) return false;
  return !state.validAfter || (iat ?? 0) * 1000 >= state.validAfter;
}

// One lookup per user every 30 seconds, not per request. A revocation is felt at once on the instance that
// made it and within 30 seconds on the others.
const TTL_MS = 30_000;
const cache = new Map<string, { at: number; state: SessionState }>();

export async function sessionState(fastify: FastifyInstance, userId: string): Promise<SessionState> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.state;
  const user = await fastify.prisma.user.findUnique({ where: { id: userId }, select: { sessionsValidAfter: true, isGuest: true } });
  const state: SessionState = { exists: !!user, validAfter: user?.sessionsValidAfter?.getTime() ?? 0, isGuest: user?.isGuest ?? false };
  if (cache.size > 5_000) cache.clear();
  cache.set(userId, { at: Date.now(), state });
  return state;
}

/** Ends every sign-in made so far. Token times are whole seconds, so the cut-off is too: a token made right after still works. */
export async function revokeSessions(fastify: FastifyInstance, userId: string): Promise<void> {
  await fastify.prisma.user.update({ where: { id: userId }, data: { sessionsValidAfter: new Date(Math.floor(Date.now() / 1000) * 1000) } });
  cache.delete(userId);
}

/** Forget what we know of an account, after it was deleted or changed (a guest whose bots moved to a real account) */
export function forgetSession(userId: string): void {
  cache.delete(userId);
}
