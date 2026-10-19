import type { Prisma } from '@hob/db';

// Who can work on a bot: its owner, or an account that joined it by adding the same
// Telegram bot (BotMember). Every dashboard route finds bots through these filters.

export const accessibleBots = (userId: string): Prisma.BotWhereInput => ({
  OR: [{ userId }, { members: { some: { userId } } }],
});

export const accessibleBot = (botId: string, userId: string): Prisma.BotWhereInput => ({
  id: botId,
  ...accessibleBots(userId),
});
