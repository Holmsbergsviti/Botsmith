import { describe, expect, it } from 'vitest';
import { betterPlan, linkTelegramToAccount, maskEmail, splitRows, unlinkTelegram } from './accountLink.js';

describe('splitRows', () => {
  it('moves rows this account lacks and drops the ones it has', () => {
    const rows = [{ id: '1', k: 'a' }, { id: '2', k: 'b' }, { id: '3', k: 'c' }];
    expect(splitRows(rows, (r) => r.k, ['b'])).toEqual({ move: ['1', '3'], drop: ['2'] });
  });
  it('keeps only one of several rows with the same key', () => {
    const rows = [{ id: '1', k: 'a' }, { id: '2', k: 'a' }];
    expect(splitRows(rows, (r) => r.k, [])).toEqual({ move: ['1'], drop: ['2'] });
  });
  it('does nothing for no rows', () => {
    expect(splitRows([], () => 'x', ['x'])).toEqual({ move: [], drop: [] });
  });
});

describe('betterPlan and maskEmail', () => {
  it('keeps the paid plan', () => {
    expect(betterPlan('FREE', 'GROW')).toBe('GROW');
    expect(betterPlan('GROW', 'FREE')).toBe('GROW');
    expect(betterPlan('FREE', 'FREE')).toBe('FREE');
  });
  it('hides all but the first letter of the address', () => {
    expect(maskEmail('ana@gmail.com')).toBe('a***@gmail.com');
    expect(maskEmail('')).toBeNull();
    expect(maskEmail(null)).toBeNull();
    expect(maskEmail('not-an-email')).toBeNull();
  });
});

// ---- linkTelegramToAccount, against a small in-memory database ----

type Row = Record<string, unknown> & { id?: string };
type Where = Record<string, unknown>;

const matches = (row: Row, where: Where) =>
  Object.entries(where).every(([k, v]) => (v && typeof v === 'object' && 'in' in v ? (v as { in: unknown[] }).in.includes(row[k]) : row[k] === v));

function table(rows: Row[]) {
  return {
    rows,
    findUnique: async ({ where }: { where: Where }) => rows.find((r) => matches(r, where)) ?? null,
    findMany: async ({ where = {} }: { where?: Where } = {}) => rows.filter((r) => matches(r, where)),
    update: async ({ where, data }: { where: Where; data: Row }) => Object.assign(rows.find((r) => matches(r, where))!, data),
    updateMany: async ({ where, data }: { where: Where; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    },
    deleteMany: async ({ where }: { where: Where }) => {
      const keep = rows.filter((r) => !matches(r, where));
      const count = rows.length - keep.length;
      rows.splice(0, rows.length, ...keep);
      return { count };
    },
    delete: async ({ where }: { where: Where }) => {
      const i = rows.findIndex((r) => matches(r, where));
      return rows.splice(i, 1)[0];
    },
  };
}

interface World {
  users: Row[];
  bots?: Row[];
  members?: Row[];
  seen?: Row[];
  notices?: Row[];
  billing?: Row[];
}

function fakeFastify(world: World) {
  const users = table(world.users);
  const billing = table(world.billing ?? []);
  const db = {
    user: {
      ...users,
      // `include: { billing: true }` attaches the account's billing row
      findUnique: async ({ where }: { where: Where }) => {
        const user = await users.findUnique({ where });
        return user ? { ...user, billing: billing.rows.find((b) => b.userId === user.id) ?? null } : null;
      },
    },
    bot: table(world.bots ?? []),
    botMember: table(world.members ?? []),
    botSeen: table(world.seen ?? []),
    notification: table(world.notices ?? []),
    billing,
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };
  return { prisma: db } as never;
}

const tg = { id: 777, first_name: 'Alex', last_name: 'Doe', username: 'alex' };
const web = { id: 'web', email: 'ana@gmail.com', googleId: 'g1', telegramId: null, plan: 'FREE', passwordHash: null };
const born = (patch: Row = {}) => ({ id: 'tgacc', email: null, googleId: null, passwordHash: null, telegramId: '777', plan: 'FREE', ...patch });

describe('linkTelegramToAccount', () => {
  it('attaches Telegram to a web account when that Telegram has no account yet', async () => {
    const users = [{ ...web }];
    expect(await linkTelegramToAccount(fakeFastify({ users }), 'web', tg)).toEqual({ ok: true, movedBots: 0 });
    expect(users[0]).toMatchObject({ telegramId: '777', telegramName: 'Alex Doe', email: 'ana@gmail.com', googleId: 'g1' });
  });

  it('moves the bots and everything else of a Telegram-made account, and removes that account', async () => {
    const users = [{ ...web }, born({ plan: 'GROW' })];
    const world: World = {
      users,
      bots: [{ id: 'b1', userId: 'tgacc' }, { id: 'b2', userId: 'tgacc' }, { id: 'b3', userId: 'web' }],
      members: [{ id: 'm1', botId: 'x1', userId: 'tgacc' }, { id: 'm2', botId: 'x1', userId: 'web' }, { id: 'm3', botId: 'x2', userId: 'tgacc' }, { id: 'm4', botId: 'b3', userId: 'tgacc' }],
      seen: [{ id: 's1', botId: 'b1', area: 'inbox', userId: 'tgacc' }, { id: 's2', botId: 'b3', area: 'inbox', userId: 'tgacc' }, { id: 's3', botId: 'b3', area: 'inbox', userId: 'web' }],
      notices: [{ id: 'n1', dedupeKey: 'k1', userId: 'tgacc' }, { id: 'n2', dedupeKey: 'k2', userId: 'tgacc' }, { id: 'n3', dedupeKey: 'k2', userId: 'web' }],
    };
    expect(await linkTelegramToAccount(fakeFastify(world), 'web', tg)).toEqual({ ok: true, movedBots: 2 });

    expect(world.users.map((u) => u.id)).toEqual(['web']);
    expect(users[0]).toMatchObject({ telegramId: '777', plan: 'GROW' });
    expect(world.bots!.every((b) => b.userId === 'web')).toBe(true);
    // x1: web is already a member, so the other copy goes; x2 moves; b3 is web's own bot, so a membership in it is pointless
    expect(world.members!.map((m) => [m.id, m.userId])).toEqual([['m2', 'web'], ['m3', 'web']]);
    expect(world.seen!.map((s) => s.id).sort()).toEqual(['s1', 's3']);
    expect(world.seen!.every((s) => s.userId === 'web')).toBe(true);
    expect(world.notices!.map((n) => n.id).sort()).toEqual(['n1', 'n3']);
    expect(world.notices!.every((n) => n.userId === 'web')).toBe(true);
  });

  it('moves the card on file of the Telegram-made account when the web account has none', async () => {
    const world: World = { users: [{ ...web }, born()], billing: [{ userId: 'tgacc', subscriptionId: 's' }] };
    expect((await linkTelegramToAccount(fakeFastify(world), 'web', tg)).ok).toBe(true);
    expect(world.billing).toEqual([{ userId: 'web', subscriptionId: 's' }]);
  });

  it('refuses when both accounts have their own subscription, and changes nothing', async () => {
    const world: World = { users: [{ ...web }, born()], bots: [{ id: 'b1', userId: 'tgacc' }], billing: [{ userId: 'tgacc' }, { userId: 'web' }] };
    expect(await linkTelegramToAccount(fakeFastify(world), 'web', tg)).toEqual({ ok: false, reason: 'both-billing' });
    expect(world.users).toHaveLength(2);
    expect(world.bots![0]!.userId).toBe('tgacc');
  });

  it('refuses to merge a Telegram that is already part of an account with its own sign-in', async () => {
    for (const patch of [{ email: 'b@x.io' }, { googleId: 'g2' }, { passwordHash: 'hash' }]) {
      const world: World = { users: [{ ...web }, born(patch)], bots: [{ id: 'b1', userId: 'tgacc' }] };
      expect(await linkTelegramToAccount(fakeFastify(world), 'web', tg)).toEqual({ ok: false, reason: 'other-account' });
      expect(world.users).toHaveLength(2);
      expect(world.bots![0]!.userId).toBe('tgacc');
    }
  });

  it('says so when the account already has this Telegram, has another one, or is gone', async () => {
    expect(await linkTelegramToAccount(fakeFastify({ users: [{ ...web, telegramId: '777' }] }), 'web', tg)).toEqual({ ok: false, reason: 'already-linked' });
    expect(await linkTelegramToAccount(fakeFastify({ users: [{ ...web, telegramId: '999' }] }), 'web', tg)).toEqual({ ok: false, reason: 'other-telegram' });
    expect(await linkTelegramToAccount(fakeFastify({ users: [] }), 'web', tg)).toEqual({ ok: false, reason: 'not-found' });
  });
});

describe('unlinkTelegram', () => {
  const linked = { ...web, telegramId: '777', telegramName: 'Alex Doe' };

  it('takes Telegram off an account that has another way in, and keeps everything else', async () => {
    for (const how of [{}, { email: null, googleId: null, passwordHash: 'hash' }, { email: null, googleId: 'g1' }]) {
      const users = [{ ...linked, ...how }];
      const bots = [{ id: 'b1', userId: 'web' }];
      expect(await unlinkTelegram(fakeFastify({ users, bots }), 'web')).toEqual({ ok: true });
      expect(users[0]).toMatchObject({ telegramId: null, telegramName: null });
      expect(users[0]).toMatchObject({ id: 'web', plan: 'FREE' });
      expect(bots).toEqual([{ id: 'b1', userId: 'web' }]);
    }
  });

  it('lets the same Telegram connect again afterwards', async () => {
    const users = [{ ...linked }];
    await unlinkTelegram(fakeFastify({ users }), 'web');
    expect(await linkTelegramToAccount(fakeFastify({ users }), 'web', tg)).toEqual({ ok: true, movedBots: 0 });
    expect(users[0]).toMatchObject({ telegramId: '777' });
  });

  it('refuses when Telegram is the only way into the account', async () => {
    const users = [born({ telegramName: 'Alex Doe' })];
    expect(await unlinkTelegram(fakeFastify({ users }), 'tgacc')).toEqual({ ok: false, reason: 'only-sign-in' });
    expect(users[0]).toMatchObject({ telegramId: '777' });
  });

  it('says so when nothing is connected or the account is gone', async () => {
    expect(await unlinkTelegram(fakeFastify({ users: [{ ...web }] }), 'web')).toEqual({ ok: false, reason: 'not-linked' });
    expect(await unlinkTelegram(fakeFastify({ users: [] }), 'web')).toEqual({ ok: false, reason: 'not-found' });
  });
});
