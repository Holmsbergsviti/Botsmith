import { FastifyPluginAsync } from 'fastify';
import { sendMessage, answerCallbackQuery } from '../lib/telegram.js';
import { decryptToken } from '../lib/crypto.js';

interface TelegramFrom {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramMessage {
  message_id: number;
  from?: TelegramFrom;
  chat: { id: number };
  text?: string;
}

interface TelegramCallbackQuery {
  id: string;
  from: TelegramFrom;
  message?: TelegramMessage;
  data?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

const POWERED_BY = '\n\n_Powered by [House of Bots](https://houseofbots.com)_';

const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/:botId', async (request, reply) => {
    // Always return 200 to Telegram
    reply.status(200).send({ ok: true });

    const { botId } = request.params as { botId: string };
    const update = request.body as TelegramUpdate;

    try {
      const bot = await fastify.prisma.bot.findUnique({
        where: { id: botId },
        include: { commands: true },
      });

      if (!bot || !bot.isActive) return;

      let rawToken: string;
      try {
        rawToken = decryptToken(bot.token);
      } catch {
        fastify.log.error(`Failed to decrypt token for bot ${botId}`);
        return;
      }

      // Handle regular messages
      if (update.message) {
        const msg = update.message;
        const chatId = msg.chat.id;
        const text = msg.text ?? '';
        const from = msg.from;

        if (!from) return;

        // Upsert bot user
        const botUser = await fastify.prisma.botUser.upsert({
          where: {
            botId_telegramUserId: {
              botId: bot.id,
              telegramUserId: String(from.id),
            },
          },
          update: {
            firstName: from.first_name,
            lastName: from.last_name,
            username: from.username,
          },
          create: {
            botId: bot.id,
            telegramUserId: String(from.id),
            firstName: from.first_name,
            lastName: from.last_name,
            username: from.username,
          },
        });

        // Log inbound message
        await fastify.prisma.message.create({
          data: {
            botId: bot.id,
            botUserId: botUser.id,
            direction: 'IN',
            text,
          },
        });

        // Find matching command
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const command = (bot.commands as any[]).find((cmd) => text.startsWith(cmd.trigger));

        let replyText: string | null = null;

        if (command) {
          replyText = command.responseText;
        } else if (text === '/start' || text.startsWith('/start ')) {
          replyText = bot.welcomeMessage;
        }

        if (replyText) {
          const outText = replyText + POWERED_BY;
          await sendMessage(rawToken, chatId, outText, command?.replyMarkup ?? undefined);

          await fastify.prisma.message.create({
            data: {
              botId: bot.id,
              botUserId: botUser.id,
              direction: 'OUT',
              text: outText,
            },
          });
        }
      }

      // Handle callback queries
      if (update.callback_query) {
        const cb = update.callback_query;
        const data = cb.data ?? '';
        const chatId = cb.message?.chat.id;
        const from = cb.from;

        // Always answer callback query to remove loading state
        await answerCallbackQuery(rawToken, cb.id);

        if (!chatId) return;

        // Upsert bot user
        const botUser = await fastify.prisma.botUser.upsert({
          where: {
            botId_telegramUserId: {
              botId: bot.id,
              telegramUserId: String(from.id),
            },
          },
          update: {
            firstName: from.first_name,
            lastName: from.last_name,
            username: from.username,
          },
          create: {
            botId: bot.id,
            telegramUserId: String(from.id),
            firstName: from.first_name,
            lastName: from.last_name,
            username: from.username,
          },
        });

        // Match callback data against command triggers
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const command = (bot.commands as any[]).find((cmd) => data === cmd.trigger);
        if (command) {
          const outText = command.responseText + POWERED_BY;
          await sendMessage(rawToken, chatId, outText, command.replyMarkup ?? undefined);

          await fastify.prisma.message.create({
            data: {
              botId: bot.id,
              botUserId: botUser.id,
              direction: 'OUT',
              text: outText,
            },
          });
        }
      }
    } catch (err) {
      fastify.log.error({ err }, 'Webhook handler error');
      // Do NOT re-throw — we already sent 200
    }
  });
};

export default webhookRoutes;
