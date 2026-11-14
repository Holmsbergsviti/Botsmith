import { describe, expect, it } from 'vitest';
import { Prisma } from '@hob/db';
import type { Session } from '@hob/flow';
import { claimStep, saveClaimed, type SessionTable } from './sessionClaim';

/** A one-person session table in memory; every call yields first, so two claims really do interleave */
function table(start?: Record<string, string>) {
  let row: { nodeId: string | null; vars: Record<string, string>; updatedAt: Date } | null = start ? { nodeId: null, vars: start, updatedAt: new Date(1000) } : null;
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const t: SessionTable & { row: () => typeof row } = {
    row: () => row,
    async findUnique() {
      await tick();
      return row && { ...row, vars: { ...row.vars } };
    },
    async create({ data }) {
      await tick();
      if (row) throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' });
      row = { nodeId: data.nodeId, vars: data.vars as Record<string, string>, updatedAt: data.updatedAt };
    },
    async updateMany({ where, data }) {
      await tick();
      if (!row || (where.updatedAt && row.updatedAt.getTime() !== where.updatedAt.getTime())) return { count: 0 };
      row = { nodeId: data.nodeId, vars: data.vars as Record<string, string>, updatedAt: data.updatedAt };
      return { count: 1 };
    },
  };
  return t;
}

const ids = { botId: 'b', botUserId: 'u' };
/** One tap: drink a potion */
const drink = (saved: { vars: Record<string, string> } | null): { session: Session } => ({
  session: { nodeId: null, vars: { ...saved?.vars, potions: String(Number(saved?.vars.potions ?? 0) - 1) } },
});

describe('claiming a step', () => {
  it('counts two taps at the same moment twice', async () => {
    const t = table({ potions: '5' });
    await Promise.all([claimStep(t, ids, drink), claimStep(t, ids, drink), claimStep(t, ids, drink)]);
    expect(t.row()?.vars.potions).toBe('2');
  });

  it('starts a new person once, even when their first two messages race', async () => {
    const t = table();
    await Promise.all([claimStep(t, ids, drink), claimStep(t, ids, drink)]);
    expect(t.row()?.vars.potions).toBe('-2');
  });

  it('saves nothing for an event the flow does not handle', async () => {
    const t = table({ potions: '5' });
    expect(await claimStep(t, ids, () => null)).toBeNull();
    expect(t.row()?.updatedAt.getTime()).toBe(1000);
  });

  it('saves a later change, unless another tap moved the person on', async () => {
    const t = table({ potions: '5' });
    const first = (await claimStep(t, ids, drink))!;
    const stamp = await saveClaimed(t, 'u', first.stamp, { nodeId: null, vars: { potions: '4', tags: 'vip' } });
    expect(stamp).not.toBeNull();
    expect(t.row()?.vars.tags).toBe('vip');
    // Another tap claims a step; the old one's late change must not undo it
    await claimStep(t, ids, drink);
    expect(await saveClaimed(t, 'u', stamp!, { nodeId: null, vars: { potions: '4' } })).toBeNull();
    expect(t.row()?.vars.potions).toBe('3');
  });
});
