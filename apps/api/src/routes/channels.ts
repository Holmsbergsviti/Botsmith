import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@hob/db';
import { decryptToken } from '../lib/crypto.js';
import { botApi } from '../lib/telegram.js';
import { publishPost } from '../lib/channels.js';
import { activateBot, CONNECT_FIRST } from '../lib/botService.js';
import { accessibleBot } from '../lib/access.js';

// Channels and groups the bot posts to, and its posts. Mounted under /api/bots/:id

const connectBody = z.object({ username: z.string().trim().min(2).max(64) });
const postBody = z.object({
  chatId: z.string(),
  text: z.string().trim().min(1).max(4096),
  imageUrl: z.string().url().optional(),
  buttons: z.array(z.object({ label: z.string().min(1).max(64), url: z.string().url() })).max(6).optional(),
  reactions: z.array(z.string().min(1).max(8)).max(6).optional(),
  sendAt: z.string().datetime().optional(),
  repeat: z.enum(['DAILY', 'WEEKLY']).optional(),
});

interface TgChat {
  id: number;
  type: string;
  title?: string;
  username?: string;
}

const channelRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

  fastify.get('/channels', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const [chats, posts] = await Promise.all([
      fastify.prisma.telegramChat.findMany({ where: { botId: bot.id }, orderBy: { addedAt: 'asc' } }),
      fastify.prisma.channelPost.findMany({
        where: { botId: bot.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { chat: { select: { title: true } } },
      }),
    ]);
    return reply.send({ chats, posts });
  });

  // Connect by @username: the bot must already be an admin there
  fastify.post('/channels/connect', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    if (bot.isDemo) return reply.status(400).send({ error: CONNECT_FIRST });
    const body = connectBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Enter the channel @username' });

    const token = decryptToken(bot.token);
    const handle = body.data.username.replace(/^https?:\/\/t\.me\//, '').replace(/^@?/, '@');
    let chat: TgChat;
    try {
      chat = await botApi<TgChat>(token, 'getChat', { chat_id: handle });
    } catch {
      return reply.status(400).send({ error: `Telegram can't find ${handle}. Check the username and that it's public.` });
    }
    const me = await botApi<{ id: number }>(token, 'getMe');
    const member = await botApi<{ status: string; can_post_messages?: boolean }>(token, 'getChatMember', {
      chat_id: chat.id,
      user_id: me.id,
    }).catch(() => null);
    if (member?.status !== 'administrator') {
      return reply.status(400).send({ error: `Add @${bot.username ?? 'your bot'} as an admin of ${handle} first, then try again.` });
    }

    const saved = await fastify.prisma.telegramChat.upsert({
      where: { botId_chatId: { botId: bot.id, chatId: String(chat.id) } },
      update: { title: chat.title ?? handle, username: chat.username, type: chat.type, isAdmin: true },
      create: { botId: bot.id, chatId: String(chat.id), title: chat.title ?? handle, username: chat.username, type: chat.type },
    });
    // Re-register the webhook so the bot hears about being added to or removed from chats
    if (bot.isActive) await activateBot(fastify, bot).catch(() => undefined);
    return reply.send({ chat: saved });
  });

  fastify.delete('/channels/:chatId', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { chatId } = request.params as { chatId: string };
    await fastify.prisma.telegramChat.deleteMany({ where: { id: chatId, botId: bot.id } });
    return reply.status(204).send();
  });

  fastify.post('/posts', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    if (bot.isDemo) return reply.status(400).send({ error: CONNECT_FIRST });
    const body = postBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.issues[0]?.message ?? 'Invalid post' });
    const chat = await fastify.prisma.telegramChat.findFirst({ where: { id: body.data.chatId, botId: bot.id } });
    if (!chat) return reply.status(404).send({ error: 'Channel not found' });

    const sendAt = body.data.sendAt ? new Date(body.data.sendAt) : null;
    const later = !!sendAt && sendAt.getTime() > Date.now() + 30_000;
    if (body.data.repeat && !later) return reply.status(400).send({ error: 'Pick when the first post should go out.' });

    const buttons = body.data.buttons ?? [];
    const reactions = body.data.reactions ?? [];
    let post = await fastify.prisma.channelPost.create({
      data: {
        botId: bot.id,
        chatId: chat.id,
        text: body.data.text,
        imageUrl: body.data.imageUrl,
        buttons: buttons.length ? buttons : Prisma.JsonNull,
        reactions,
        votes: reactions.map(() => 0),
        clicks: buttons.map(() => 0),
        sendAt: later ? sendAt : null,
        repeat: later ? (body.data.repeat ?? null) : null,
      },
    });
    if (!later) post = await publishPost(fastify, post);
    if (post.status === 'FAILED') return reply.status(400).send({ error: `Telegram refused the post: ${post.error}`, post });
    return reply.status(201).send({ post });
  });

  fastify.post('/posts/:pid/cancel', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { pid } = request.params as { pid: string };
    const result = await fastify.prisma.channelPost.updateMany({
      where: { id: pid, botId: bot.id, status: 'SCHEDULED' },
      data: { status: 'CANCELED' },
    });
    if (!result.count) return reply.status(400).send({ error: 'This post was already sent.' });
    return reply.send({ ok: true });
  });
};

/** Public: counts a click on a post's link button, then sends the person on. Mounted at /r */
export const clickRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/:postId/:index', async (request, reply) => {
    const { postId, index } = request.params as { postId: string; index: string };
    const i = Number(index);
    const post = await fastify.prisma.channelPost.findUnique({ where: { id: postId }, select: { buttons: true } });
    const target = Number.isInteger(i) ? ((post?.buttons as { url: string }[] | null) ?? [])[i]?.url : undefined;
    if (!target) return reply.status(404).send('Link not found');
    // Postgres arrays are 1-based
    await fastify.prisma.$executeRaw`UPDATE "ChannelPost" SET clicks[${i + 1}] = COALESCE(clicks[${i + 1}], 0) + 1 WHERE id = ${postId}`;
    return reply.redirect(target);
  });
};

export default channelRoutes;
