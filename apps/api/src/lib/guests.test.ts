import { describe, expect, it } from 'vitest';
import { GUEST_TTL_DAYS, adoptGuest, deleteStaleGuests, guestDenied } from './guests.js';

describe('guestDenied', () => {
  it('lets a guest build and try: practice bots, flows, apps, templates, their own list', () => {
    for (const [method, path] of [
      ['GET', '/api/auth/me'],
      ['GET', '/api/bots/'],
      ['POST', '/api/bots/practice'],
      ['GET', '/api/bots/:id'],
      ['PATCH', '/api/bots/:id'],
      ['DELETE', '/api/bots/:id'],
      ['GET', '/api/bots/:id/flow'],
      ['PUT', '/api/bots/:id/flow'],
      ['POST', '/api/bots/:id/flow/publish'],
      ['PUT', '/api/bots/:id/app'],
      ['POST', '/api/bots/:id/app/publish'],
      ['GET', '/api/templates'],
      ['GET', '/api/notifications'],
    ] as const) {
      expect(guestDenied(method, path), `${method} ${path}`).toBe(false);
    }
  });

  it('turns a guest away from connecting a real bot, anything that sends out, AI, uploads, billing and the account', () => {
    for (const [method, path] of [
      ['POST', '/api/bots/'],
      ['POST', '/api/bots'],
      ['POST', '/api/bots/:id/connect'],
      ['POST', '/api/bots/:id/managed-link'],
      ['POST', '/api/bots/:id/key'],
      ['POST', '/api/bots/:id/activate'],
      ['POST', '/api/bots/:id/merge'],
      ['PUT', '/api/bots/:id/ai'],
      ['POST', '/api/bots/:id/ai/try'],
      ['POST', '/api/bots/:id/broadcasts'],
      ['GET', '/api/bots/:id/inbox'],
      ['POST', '/api/bots/:id/channels'],
      ['POST', '/api/bots/:id/memberships'],
      ['GET', '/api/billing'],
      ['POST', '/api/billing/checkout'],
      ['POST', '/api/uploads/sign'],
      ['POST', '/api/auth/password'],
      ['DELETE', '/api/auth/account'],
      ['POST', '/api/auth/telegram/link'],
    ] as const) {
      expect(guestDenied(method, path), `${method} ${path}`).toBe(true);
    }
  });

  it('does not confuse a route that only starts like a denied one', () => {
    expect(guestDenied('GET', '/api/bots/:id/airport')).toBe(false);
    expect(guestDenied('GET', '/api/billingx')).toBe(false);
  });
});

type UserRow = { id: string; isGuest: boolean; plan: 'FREE' | 'GROW'; createdAt?: Date };
type BotRow = { id: string; userId: string };

function fakeDb(users: UserRow[], bots: BotRow[]) {
  const tx = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => users.find((u) => u.id === where.id) ?? null,
      delete: async ({ where }: { where: { id: string } }) => {
        const i = users.findIndex((u) => u.id === where.id);
        users.splice(i, 1);
        for (const b of bots.filter((x) => x.userId === where.id)) bots.splice(bots.indexOf(b), 1); // cascade
      },
      deleteMany: async ({ where }: { where: { isGuest: boolean; createdAt: { lt: Date } } }) => {
        const gone = users.filter((u) => u.isGuest === where.isGuest && u.createdAt! < where.createdAt.lt);
        for (const u of gone) {
          users.splice(users.indexOf(u), 1);
          for (const b of bots.filter((x) => x.userId === u.id)) bots.splice(bots.indexOf(b), 1);
        }
        return { count: gone.length };
      },
    },
    bot: {
      count: async ({ where }: { where: { userId: string } }) => bots.filter((b) => b.userId === where.userId).length,
      updateMany: async ({ where, data }: { where: { userId: string }; data: { userId: string } }) => {
        const rows = bots.filter((b) => b.userId === where.userId);
        for (const b of rows) b.userId = data.userId;
        return { count: rows.length };
      },
    },
  };
  return { ...tx, $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) } as never;
}

describe('adoptGuest', () => {
  it('moves the guest\'s bots to the account and removes the guest', async () => {
    const users: UserRow[] = [{ id: 'g', isGuest: true, plan: 'FREE' }, { id: 'u', isGuest: false, plan: 'FREE' }];
    const bots = [{ id: 'b1', userId: 'g' }];
    expect(await adoptGuest(fakeDb(users, bots), 'g', 'u')).toEqual({ ok: true, moved: 1 });
    expect(bots).toEqual([{ id: 'b1', userId: 'u' }]);
    expect(users.map((u) => u.id)).toEqual(['u']);
  });

  it('moves nothing when the account has no room for the draft, and keeps the guest', async () => {
    const users: UserRow[] = [{ id: 'g', isGuest: true, plan: 'FREE' }, { id: 'u', isGuest: false, plan: 'FREE' }];
    const bots = [{ id: 'b1', userId: 'g' }, { id: 'b0', userId: 'u' }]; // FREE allows one bot
    expect(await adoptGuest(fakeDb(users, bots), 'g', 'u')).toEqual({ ok: false, reason: 'limit' });
    expect(bots.find((b) => b.id === 'b1')!.userId).toBe('g');
    expect(users).toHaveLength(2);
  });

  it('takes any number of bots on a plan without a limit', async () => {
    const users: UserRow[] = [{ id: 'g', isGuest: true, plan: 'FREE' }, { id: 'u', isGuest: false, plan: 'GROW' }];
    const bots = [{ id: 'b1', userId: 'g' }, { id: 'b0', userId: 'u' }];
    expect(await adoptGuest(fakeDb(users, bots), 'g', 'u')).toEqual({ ok: true, moved: 1 });
  });

  it('never takes the bots of a real account, or hands a guest\'s bots to another guest', async () => {
    const users: UserRow[] = [{ id: 'real', isGuest: false, plan: 'GROW' }, { id: 'u', isGuest: false, plan: 'GROW' }, { id: 'g2', isGuest: true, plan: 'FREE' }, { id: 'g', isGuest: true, plan: 'FREE' }];
    const bots = [{ id: 'b', userId: 'real' }];
    expect(await adoptGuest(fakeDb(users, bots), 'real', 'u')).toEqual({ ok: false, reason: 'not-guest' });
    expect(await adoptGuest(fakeDb(users, bots), 'g', 'g2')).toEqual({ ok: false, reason: 'not-guest' });
    expect(await adoptGuest(fakeDb(users, bots), 'g', 'g')).toEqual({ ok: false, reason: 'same' });
    expect(await adoptGuest(fakeDb(users, bots), 'missing', 'u')).toEqual({ ok: false, reason: 'not-guest' });
    expect(bots).toEqual([{ id: 'b', userId: 'real' }]);
  });
});

describe('deleteStaleGuests', () => {
  it('deletes guests older than their sign-in lasts, with their bots, and nobody else', async () => {
    const now = Date.UTC(2026, 9, 22);
    const day = 86_400_000;
    const users: UserRow[] = [
      { id: 'old guest', isGuest: true, plan: 'FREE', createdAt: new Date(now - (GUEST_TTL_DAYS + 1) * day) },
      { id: 'new guest', isGuest: true, plan: 'FREE', createdAt: new Date(now - 2 * day) },
      { id: 'old member', isGuest: false, plan: 'FREE', createdAt: new Date(now - 400 * day) },
    ];
    const bots = [{ id: 'b1', userId: 'old guest' }, { id: 'b2', userId: 'old member' }];
    expect(await deleteStaleGuests(fakeDb(users, bots), now)).toBe(1);
    expect(users.map((u) => u.id)).toEqual(['new guest', 'old member']);
    expect(bots.map((b) => b.id)).toEqual(['b2']);
  });
});
