import type { FastifyInstance, FastifyRequest } from 'fastify';

// Slows down password guessing and mass sign-ups by counting recent failures per
// key (an email, an address, an account). Stored in the database, so the limits hold
// across serverless instances.

export interface Limit {
  key: string;
  max: number;
  windowMs: number;
}

const MINUTE = 60_000;
export const LIMITS = {
  loginEmail: (email: string): Limit => ({ key: `login:email:${email.toLowerCase()}`, max: 5, windowMs: 15 * MINUTE }),
  loginIp: (ip: string): Limit => ({ key: `login:ip:${ip}`, max: 20, windowMs: 15 * MINUTE }),
  registerIp: (ip: string): Limit => ({ key: `register:ip:${ip}`, max: 5, windowMs: 60 * MINUTE }),
  guestIp: (ip: string): Limit => ({ key: `guest:ip:${ip}`, max: 10, windowMs: 60 * MINUTE }),
  uploadUser: (userId: string): Limit => ({ key: `upload:user:${userId}`, max: 60, windowMs: 60 * MINUTE }),
  waitlistIp: (ip: string): Limit => ({ key: `waitlist:ip:${ip}`, max: 10, windowMs: 60 * MINUTE }),
  password: (userId: string): Limit => ({ key: `password:user:${userId}`, max: 5, windowMs: 15 * MINUTE }),
  forgotIp: (ip: string): Limit => ({ key: `forgot:ip:${ip}`, max: 10, windowMs: 60 * MINUTE }),
  forgotEmail: (email: string): Limit => ({ key: `forgot:email:${email.toLowerCase()}`, max: 3, windowMs: 60 * MINUTE }),
  resetIp: (ip: string): Limit => ({ key: `reset:ip:${ip}`, max: 10, windowMs: 15 * MINUTE }),
  testRequestUser: (userId: string): Limit => ({ key: `test-request:user:${userId}`, max: 60, windowMs: 60 * MINUTE }),
};

/** The visitor's address: Netlify's header when behind it, else the socket address. */
export function clientIp(request: FastifyRequest): string {
  const netlify = request.headers['x-nf-client-connection-ip'];
  return (typeof netlify === 'string' && netlify) || request.ip;
}

/** Minutes to wait if any of these keys is over its limit, else null. */
export async function blockedFor(fastify: FastifyInstance, limits: Limit[]): Promise<number | null> {
  let wait = 0;
  for (const limit of limits) {
    const since = new Date(Date.now() - limit.windowMs);
    const recent = await fastify.prisma.authAttempt.findMany({
      where: { key: limit.key, createdAt: { gte: since } },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
    });
    if (recent.length >= limit.max) {
      // Free again once the oldest counted attempt leaves the window
      const freeAt = recent[recent.length - limit.max]!.createdAt.getTime() + limit.windowMs;
      wait = Math.max(wait, Math.ceil((freeAt - Date.now()) / MINUTE));
    }
  }
  return wait > 0 ? wait : null;
}

export async function recordAttempt(fastify: FastifyInstance, limits: Limit[]): Promise<void> {
  await fastify.prisma.authAttempt.createMany({ data: limits.map((l) => ({ key: l.key })) });
}

/** Forgets a key's failures, e.g. after a successful sign-in. */
export async function clearAttempts(fastify: FastifyInstance, limits: Limit[]): Promise<void> {
  await fastify.prisma.authAttempt.deleteMany({ where: { key: { in: limits.map((l) => l.key) } } });
}

/** Scheduler: drops attempts older than a day. */
export async function pruneAttempts(fastify: FastifyInstance): Promise<void> {
  await fastify.prisma.authAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * MINUTE) } } });
}

export const tooMany = (minutes: number) =>
  `Too many attempts. Please wait ${minutes} minute${minutes === 1 ? '' : 's'} and try again.`;
