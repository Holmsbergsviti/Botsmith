import { describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { resetData } from './resetData';

// A stand-in for the database that records what was deleted
function fakeFastify() {
  const calls: { table: string; where: unknown }[] = [];
  const table = (name: string, count: number) => ({
    deleteMany: async ({ where }: { where: unknown }) => {
      calls.push({ table: name, where });
      return { count };
    },
  });
  const tx = {
    submission: table('submission', 3),
    message: table('message', 40),
    scheduledJob: table('scheduledJob', 1),
    botUser: table('botUser', 12),
    blockStat: table('blockStat', 9),
  };
  const fastify = { prisma: { $transaction: async (fn: (t: typeof tx) => Promise<void>) => fn(tx) } } as unknown as FastifyInstance;
  return { fastify, calls };
}

describe('resetData', () => {
  it('clears only what was chosen, for this bot', async () => {
    const { fastify, calls } = fakeFastify();
    const done = await resetData(fastify, 'bot1', ['submissions']);
    expect(done).toEqual({ submissions: 3, chats: 0, stats: 0 });
    expect(calls).toEqual([{ table: 'submission', where: { botId: 'bot1' } }]);
  });

  it('keeps people who paid or are members when clearing chats', async () => {
    const { fastify, calls } = fakeFastify();
    const done = await resetData(fastify, 'bot1', ['chats']);
    expect(done.chats).toBe(12);
    const people = calls.find((c) => c.table === 'botUser');
    expect(people?.where).toEqual({ botId: 'bot1', payments: { none: {} }, memberships: { none: {} } });
    expect(calls.map((c) => c.table)).toEqual(['message', 'scheduledJob', 'botUser']);
  });

  it('never touches payments', async () => {
    const { fastify, calls } = fakeFastify();
    await resetData(fastify, 'bot1', ['submissions', 'chats', 'stats']);
    expect(calls.map((c) => c.table)).not.toContain('payment');
    expect(calls).toHaveLength(5);
  });
});
