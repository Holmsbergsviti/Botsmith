import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@hob/db';
import { commandMenu, emptyFlow, flowSchema, requestMethods } from '@hob/flow';
import { NO_CARD_WARNING, ownerCanSell } from '../lib/billing.js';
import { decryptToken } from '../lib/crypto.js';
import { sendFlowMessage, setMyCommands } from '../lib/telegram.js';
import { accessibleBot } from '../lib/access.js';
import { cancelSubmissions, removeSubmission } from '../lib/submissions.js';
import { performRequest } from '../lib/apiRequest.js';
import { LIMITS, blockedFor, recordAttempt, tooMany } from '../lib/throttle.js';

const cancelBody = z.object({
  ids: z.array(z.string().min(1).max(40)).min(1).max(100),
  message: z.string().trim().max(500).optional(),
  notify: z.boolean().default(true),
});

// An API request block's call, made for the editor's test chat (the browser can't call most services itself)
const testRequestBody = z.object({
  method: z.enum(requestMethods),
  url: z.string().min(1).max(2000),
  headers: z.record(z.string().max(1000)).default({}),
  body: z.string().max(8000).optional(),
  save: z.array(z.object({ path: z.string().max(200), variable: z.string().max(32) })).max(20).default([]),
});

/** Published versions kept per bot, newest first; older ones are deleted on publish */
export const FLOW_VERSIONS_KEPT = 20;

// Mounted under /api/bots/:id

const flowRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

  // Current draft, plus whether it differs from what's live
  fastify.get('/flow', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });

    const flow = await fastify.prisma.flow.findUnique({ where: { botId: bot.id } });
    return reply.send({
      draft: flow?.draft ?? emptyFlow,
      publishedAt: flow?.publishedAt ?? null,
      hasUnpublishedChanges: !flow?.published || JSON.stringify(flow.draft) !== JSON.stringify(flow.published),
    });
  });

  // Save draft (validated, but not live until published)
  fastify.put('/flow', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });

    const result = flowSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.issues[0]?.message ?? 'Invalid flow', issues: result.error.issues });
    }
    const draft = result.data as Prisma.InputJsonObject;
    const flow = await fastify.prisma.flow.upsert({
      where: { botId: bot.id },
      create: { botId: bot.id, draft },
      update: { draft },
    });
    return reply.send({ draft: flow.draft, publishedAt: flow.publishedAt });
  });

  // Make the saved draft live
  fastify.post('/flow/publish', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });

    const flow = await fastify.prisma.flow.findUnique({ where: { botId: bot.id } });
    if (!flow) return reply.status(400).send({ error: 'Save the flow before publishing' });

    const result = flowSchema.safeParse(flow.draft);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.issues[0]?.message ?? 'Invalid flow' });
    }
    if (!result.data.nodes.some((n) => n.type === 'start')) {
      return reply.status(400).send({ error: 'Add a Start block so users can enter the flow' });
    }

    const updated = await fastify.prisma.flow.update({
      where: { botId: bot.id },
      data: { published: flow.draft as Prisma.InputJsonObject, publishedAt: new Date() },
    });
    // Keep what went live, so a bad publish can be rolled back from the editor's History
    await fastify.prisma.flowVersion.create({ data: { botId: bot.id, flow: flow.draft as Prisma.InputJsonObject, createdAt: updated.publishedAt! } });
    const old = await fastify.prisma.flowVersion.findMany({
      where: { botId: bot.id },
      orderBy: { createdAt: 'desc' },
      skip: FLOW_VERSIONS_KEPT,
      select: { id: true },
    });
    if (old.length) await fastify.prisma.flowVersion.deleteMany({ where: { id: { in: old.map((v) => v.id) } } });
    // Keep Telegram's "/" menu in sync with the flow's commands. Not fatal: the
    // flow is live either way, so report it as a warning for the editor to show.
    let warning: string | undefined;
    // Practice bots aren't in Telegram yet; the flow goes live once a token is connected
    if (bot.isDemo) {
      return reply.send({ publishedAt: updated.publishedAt, warning: 'Published. It goes live in Telegram once you connect your bot on the bot page.' });
    }
    try {
      await setMyCommands(decryptToken(bot.token), commandMenu(result.data));
    } catch (err) {
      fastify.log.warn({ err }, 'setMyCommands failed');
      warning = "Published! The bot's / command menu couldn't be updated in Telegram, but your flow is live.";
    }
    if (result.data.nodes.some((n) => n.type === 'payment' || n.type === 'membership') && !(await ownerCanSell(fastify, bot.userId))) {
      warning = `Published. ${NO_CARD_WARNING}`;
    }
    return reply.send({ publishedAt: updated.publishedAt, warning });
  });

  // Test chat: make an API request block's call for real and say what came back
  fastify.post('/flow/test-request', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const body = testRequestBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Validation error' });
    const limits = [LIMITS.testRequestUser(request.user.userId)];
    const wait = await blockedFor(fastify, limits);
    if (wait) return reply.status(429).send({ error: tooMany(wait) });
    await recordAttempt(fastify, limits);
    return reply.send(await performRequest(body.data));
  });

  // Published versions, newest first: when each went live and how many blocks it had
  fastify.get('/flow/versions', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const versions = await fastify.prisma.flowVersion.findMany({
      where: { botId: bot.id },
      orderBy: { createdAt: 'desc' },
      take: FLOW_VERSIONS_KEPT,
    });
    return reply.send({
      versions: versions.map((v, i) => ({
        id: v.id,
        publishedAt: v.createdAt,
        blocks: ((v.flow as { nodes?: unknown[] }).nodes ?? []).length,
        live: i === 0,
      })),
    });
  });

  // One published version, for the editor to load as the draft (it goes live again only when published)
  fastify.get('/flow/versions/:versionId', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { versionId } = request.params as { versionId: string };
    const version = await fastify.prisma.flowVersion.findFirst({ where: { id: versionId, botId: bot.id } });
    if (!version) return reply.status(404).send({ error: 'That version is no longer kept' });
    return reply.send({ flow: version.flow, publishedAt: version.createdAt });
  });

  // Form submissions, newest first; ?form=Name filters, ?format=csv exports
  fastify.get('/submissions', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });

    const { form, format } = request.query as { form?: string; format?: string };
    const submissions = await fastify.prisma.submission.findMany({
      where: { botId: bot.id, ...(form ? { formName: form } : {}) },
      include: { botUser: { select: { firstName: true, lastName: true, username: true, telegramUserId: true } } },
      orderBy: { createdAt: 'desc' },
      take: format === 'csv' ? 10000 : 500,
    });

    if (format !== 'csv') {
      const forms = await fastify.prisma.submission.groupBy({
        by: ['formName'],
        where: { botId: bot.id },
        _count: true,
      });
      return reply.send({ submissions, forms: forms.map((f) => ({ name: f.formName, count: f._count })) });
    }

    const fields = [...new Set(submissions.flatMap((s) => Object.keys(s.data as object)))];
    const header = ['submitted_at', 'form', 'telegram_user', ...fields];
    const rows = submissions.map((s) => {
      const data = s.data as Record<string, string>;
      return [
        s.createdAt.toISOString(),
        s.formName,
        s.botUser?.username ? `@${s.botUser.username}` : (s.botUser?.telegramUserId ?? ''),
        ...fields.map((f) => data[f] ?? ''),
      ];
    });
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="submissions-${bot.id}.csv"`)
      .send(csv);
  });

  // Remove one answer or booking (a booking's time becomes free again). Anyone who works on the bot can, so staff can cancel.
  fastify.delete('/submissions/:submissionId', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { submissionId } = request.params as { submissionId: string };
    if (!(await removeSubmission(fastify.prisma, bot.id, submissionId))) return reply.status(404).send({ error: 'Submission not found' });
    return reply.send({ ok: true });
  });

  // Cancel bookings (or remove answers) in bulk. Customers with a booking are told, with the owner's message if there is one.
  fastify.post('/submissions/delete', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const body = cancelBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Choose what to delete' });
    const token = decryptToken(bot.token);
    const result = await cancelSubmissions(fastify.prisma, bot.id, body.data.ids, {
      botName: bot.name,
      message: body.data.message,
      notify: body.data.notify,
      send: async (telegramUserId, text) => (await sendFlowMessage(token, telegramUserId, { text })).ok,
    });
    if (!result.removed) return reply.status(404).send({ error: 'Nothing to delete' });
    return reply.send(result);
  });

  fastify.get('/payments', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });

    const payments = await fastify.prisma.payment.findMany({
      where: { botId: bot.id },
      include: { botUser: { select: { firstName: true, username: true } } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return reply.send({ payments });
  });
};

function csvCell(value: string): string {
  // Quote everything and neutralise spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default flowRoutes;
