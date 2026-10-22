import type { FastifyInstance } from 'fastify';
import type { User } from '@hob/db';

export interface TelegramIdentity {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

export const displayName = (t: TelegramIdentity) =>
  [t.first_name, t.last_name].filter(Boolean).join(' ') || (t.username ? `@${t.username}` : `Telegram user ${t.id}`);

/** Finds or creates the Botsmith account that belongs to a Telegram user. */
export async function upsertTelegramUser(fastify: FastifyInstance, t: TelegramIdentity): Promise<User> {
  return fastify.prisma.user.upsert({
    where: { telegramId: String(t.id) },
    update: { telegramName: displayName(t) },
    create: { telegramId: String(t.id), telegramName: displayName(t) },
  });
}
