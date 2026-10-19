import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { encryptToken } from '../lib/crypto.js';
import { aiAnswer, aiDailyLimit, aiUsedToday } from '../lib/ai.js';

// AI answer settings and a "try it" box. Mounted under /api/bots/:id

const settingsBody = z.object({
  enabled: z.boolean(),
  instructions: z.string().max(20_000),
  // undefined keeps the saved key, null removes it
  apiKey: z.string().trim().regex(/^sk-ant-[A-Za-z0-9_-]{20,}$/, "That doesn't look like an Anthropic API key (it starts with sk-ant-)").nullable().optional(),
});

const aiRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: { id, userId: request.user.userId } });
  };

  const view = async (bot: { id: string; userId: string; aiEnabled: boolean; aiInstructions: string; aiApiKey: string | null }) => ({
    enabled: bot.aiEnabled,
    instructions: bot.aiInstructions,
    // The key itself never leaves the server
    hasOwnKey: !!bot.aiApiKey,
    platformKey: !!process.env.ANTHROPIC_API_KEY,
    dailyLimit: await aiDailyLimit(fastify, bot.userId),
    usedToday: await aiUsedToday(fastify, bot.id),
  });

  fastify.get('/ai', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    return reply.send({ ai: await view(bot) });
  });

  fastify.put('/ai', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const body = settingsBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.issues[0]?.message ?? 'Invalid settings' });
    const updated = await fastify.prisma.bot.update({
      where: { id: bot.id },
      data: {
        aiEnabled: body.data.enabled,
        aiInstructions: body.data.instructions,
        ...(body.data.apiKey !== undefined ? { aiApiKey: body.data.apiKey ? encryptToken(body.data.apiKey) : null } : {}),
      },
    });
    return reply.send({ ai: await view(updated) });
  });

  // Ask a question the way a customer would, without Telegram
  fastify.post('/ai/try', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const body = z.object({ question: z.string().trim().min(1).max(2000), instructions: z.string().max(20_000).optional() }).safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Type a question' });
    const result = await aiAnswer(fastify, { ...bot, aiInstructions: body.data.instructions ?? bot.aiInstructions }, body.data.question);
    if (!result.ok) return reply.status(400).send({ error: result.message });
    // Counts toward the daily limit like a real answer
    if (!bot.aiApiKey) await fastify.prisma.message.create({ data: { botId: bot.id, direction: 'OUT', text: result.text, ai: true } });
    return reply.send({ answer: result.text });
  });
};

export default aiRoutes;
