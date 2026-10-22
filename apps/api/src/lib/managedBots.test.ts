import { describe, expect, it, vi } from 'vitest';
import type { Bot } from '@hob/db';
import { PENDING_MINUTES, claimManagedBot, findPending, newBotLink, startPending, suggestUsername, validUsername } from './managedBots.js';

describe('suggestUsername', () => {
  const fixed = () => 'ab12';
  it('makes a username Telegram accepts from the bot name', () => {
    expect(suggestUsername('My Barber Shop', fixed)).toBe('mybarbershop_ab12_bot');
    expect(validUsername(suggestUsername('My Barber Shop', fixed))).toBe(true);
  });

  it('turns Cyrillic into letters and drops everything else', () => {
    expect(suggestUsername('Барбершоп №1!', fixed)).toBe('barbershop1_ab12_bot');
  });

  it('starts with a letter, and copes with a name that has no letters or digits at all', () => {
    expect(suggestUsername('123 cafe', fixed)).toBe('my123cafe_ab12_bot');
    expect(suggestUsername('★★★', fixed)).toBe('my_ab12_bot');
    expect(suggestUsername('', fixed)).toBe('my_ab12_bot');
  });

  it('keeps a long name within 32 characters', () => {
    const made = suggestUsername('A very long name for a little shop in town', fixed);
    expect(made.length).toBeLessThanOrEqual(32);
    expect(validUsername(made)).toBe(true);
  });

  it('is valid with the real random part', () => {
    for (let i = 0; i < 50; i++) expect(validUsername(suggestUsername('Shop'))).toBe(true);
  });
});

describe('validUsername', () => {
  it('follows Telegram\'s rule', () => {
    expect(validUsername('shop_bot')).toBe(true);
    expect(validUsername('ShopBot')).toBe(true);
    expect(validUsername('bot')).toBe(false); // too short
    expect(validUsername('1shop_bot')).toBe(false); // starts with a digit
    expect(validUsername('shop_bots')).toBe(false); // must end in bot
    expect(validUsername('sh op_bot')).toBe(false);
    expect(validUsername('a'.repeat(30) + 'bot')).toBe(false); // too long
  });
});

describe('newBotLink', () => {
  it('asks the Botsmith bot to create the bot, with the name ready', () => {
    expect(newBotLink('BotsmithBot', 'shop_ab12_bot', 'Café & Co')).toBe('https://t.me/newbot/BotsmithBot/shop_ab12_bot?name=Caf%C3%A9%20%26%20Co');
  });
  it('shortens a very long name to what Telegram allows', () => {
    expect(decodeURIComponent(newBotLink('B', 'x_bot', 'x'.repeat(100)).split('?name=')[1]!).length).toBe(64);
  });
});

type Row = Partial<Bot> & { id: string };
const draft = (extra: Partial<Bot> & { telegramId?: string } = {}): Row & { user: { telegramId: string | null } } => ({
  id: 'd1',
  isDemo: true,
  pendingUsername: 'shop_ab12_bot',
  pendingUntil: new Date(2_000_000),
  pendingFresh: true,
  user: { telegramId: extra.telegramId ?? null },
  ...extra,
});

/** A bot table in memory that understands the few queries the code makes */
function fakeDb(rows: (Row & { user: { telegramId: string | null } })[]) {
  const match = (r: (typeof rows)[number], where: Record<string, unknown>) => {
    const w = where as { isDemo?: boolean; pendingUntil?: { gt: Date }; pendingUsername?: string | { not: null }; user?: { telegramId: string } };
    if (w.isDemo !== undefined && r.isDemo !== w.isDemo) return false;
    if (w.pendingUntil && !(r.pendingUntil && r.pendingUntil > w.pendingUntil.gt)) return false;
    if (typeof w.pendingUsername === 'string' && r.pendingUsername !== w.pendingUsername) return false;
    if (typeof w.pendingUsername === 'object' && r.pendingUsername == null) return false;
    if (w.user && r.user.telegramId !== w.user.telegramId) return false;
    return true;
  };
  return {
    rows,
    db: {
      bot: {
        findFirst: async ({ where }: { where: Record<string, unknown> }) => rows.find((r) => match(r, where)) ?? null,
        findMany: async ({ where, take }: { where: Record<string, unknown>; take?: number }) => rows.filter((r) => match(r, where)).slice(0, take),
        update: async ({ where, data }: { where: { id: string }; data: Partial<Bot> }) => {
          const row = rows.find((r) => r.id === where.id)!;
          Object.assign(row, data);
          return row;
        },
      },
    } as never,
  };
}
const now = 1_000_000;

describe('startPending', () => {
  it('remembers the username (lowercase) and the choice for a limited time', async () => {
    const { db, rows } = fakeDb([draft({ pendingUsername: null, pendingUntil: null, pendingFresh: true })]);
    await startPending(db, 'd1', 'Shop_AB12_Bot', false, now);
    expect(rows[0]).toMatchObject({ pendingUsername: 'shop_ab12_bot', pendingFresh: false });
    expect(rows[0]!.pendingUntil!.getTime()).toBe(now + PENDING_MINUTES * 60_000);
  });
});

describe('findPending', () => {
  it('finds the draft that waits for exactly that username, whatever the case', async () => {
    const { db } = fakeDb([draft()]);
    expect((await findPending(db, 'Shop_AB12_Bot', 1, now))?.id).toBe('d1');
  });

  it('ignores a draft whose wait is over, or that is already live', async () => {
    expect(await findPending(fakeDb([draft({ pendingUntil: new Date(500_000) })]).db, 'shop_ab12_bot', 1, now)).toBeNull();
    expect(await findPending(fakeDb([draft({ isDemo: false })]).db, 'shop_ab12_bot', 1, now)).toBeNull();
  });

  it('falls back to the creator\'s only waiting draft when they changed the username', async () => {
    const { db } = fakeDb([draft({ telegramId: '77' })]);
    expect((await findPending(db, 'something_else_bot', 77, now))?.id).toBe('d1');
    expect(await findPending(db, 'something_else_bot', 78, now)).toBeNull();
  });

  it('does not guess when the creator has two waiting drafts', async () => {
    const { db } = fakeDb([draft({ telegramId: '77' }), { ...draft({ telegramId: '77' }), id: 'd2', pendingUsername: 'other_bot' }]);
    expect(await findPending(db, 'changed_bot', 77, now)).toBeNull();
  });
});

describe('claimManagedBot', () => {
  const event = { creatorId: 77, botUser: { id: 555, username: 'shop_ab12_bot' } };

  it('fetches the token, puts the draft live and stops it waiting', async () => {
    const { db, rows } = fakeDb([draft()]);
    const goLive = vi.fn(async (d: Bot) => ({ ...d, isDemo: false }) as Bot);
    const result = await claimManagedBot(db, event, { getToken: async (id) => `token-${id}`, goLive }, now);
    expect(result.ok).toBe(true);
    expect(goLive).toHaveBeenCalledWith(expect.objectContaining({ id: 'd1' }), 'token-555', true);
    expect(rows[0]).toMatchObject({ pendingUsername: null, pendingUntil: null });
  });

  it('passes on the choice not to start fresh', async () => {
    const { db } = fakeDb([draft({ pendingFresh: false })]);
    const goLive = vi.fn(async (d: Bot) => d);
    await claimManagedBot(db, event, { getToken: async () => 't', goLive }, now);
    expect(goLive).toHaveBeenCalledWith(expect.anything(), 't', false);
  });

  it('does nothing for a bot nobody was waiting for', async () => {
    const { db } = fakeDb([draft({ pendingUsername: 'another_bot' })]);
    const getToken = vi.fn();
    expect(await claimManagedBot(db, event, { getToken, goLive: vi.fn() }, now)).toEqual({ ok: false, reason: 'no-draft' });
    expect(getToken).not.toHaveBeenCalled();
  });

  it('reports a failure and leaves the draft waiting, so the person can still paste a key', async () => {
    const { db, rows } = fakeDb([draft()]);
    const result = await claimManagedBot(db, event, { getToken: async () => 't', goLive: async () => Promise.reject(new Error('already connected')) }, now);
    expect(result).toEqual({ ok: false, reason: 'failed', message: 'already connected' });
    expect(rows[0]!.pendingUsername).toBe('shop_ab12_bot');
  });
});
