import type { FastifyInstance } from 'fastify';
import { Prisma } from '@hob/db';
import { flowSchema, newSession, step, type Flow, type FlowEvent, type Session } from '@hob/flow';
import { sendInvoice, sendText } from './telegram.js';

interface RunContext {
  botId: string;
  token: string;
  chatId: number;
  botUserId: string;
  /** Profile fields exposed to messages as {{first_name}} etc. */
  profile: Record<string, string>;
}

const flowCache = new Map<string, { publishedAt: number; flow: Flow }>();

/** Returns the bot's published flow, or null when it has none. */
export async function loadPublishedFlow(fastify: FastifyInstance, botId: string): Promise<Flow | null> {
  const row = await fastify.prisma.flow.findUnique({
    where: { botId },
    select: { published: true, publishedAt: true },
  });
  if (!row?.published || !row.publishedAt) return null;

  const cached = flowCache.get(botId);
  if (cached && cached.publishedAt === row.publishedAt.getTime()) return cached.flow;

  const parsed = flowSchema.safeParse(row.published);
  if (!parsed.success) {
    fastify.log.error({ botId, issues: parsed.error.issues }, 'Published flow is invalid');
    return null;
  }
  flowCache.set(botId, { publishedAt: row.publishedAt.getTime(), flow: parsed.data });
  return parsed.data;
}

/**
 * Feeds one event through the bot's flow and performs the resulting actions.
 * Returns false when the flow didn't handle the event.
 */
export async function runFlow(
  fastify: FastifyInstance,
  flow: Flow,
  ctx: RunContext,
  event: FlowEvent,
): Promise<boolean> {
  const row = await fastify.prisma.session.findUnique({ where: { botUserId: ctx.botUserId } });
  const session: Session = row
    ? { nodeId: row.nodeId, vars: { ...(row.vars as Record<string, string>), ...ctx.profile } }
    : newSession(ctx.profile);

  const result = step(flow, session, event);
  if (!result.handled) return false;

  for (const action of result.actions) {
    switch (action.type) {
      case 'send':
        await sendText(ctx.token, ctx.chatId, action.text, action.buttons);
        await fastify.prisma.message.create({
          data: { botId: ctx.botId, botUserId: ctx.botUserId, direction: 'OUT', text: action.text },
        });
        break;
      case 'invoice':
        await sendInvoice(ctx.token, ctx.chatId, action);
        break;
      case 'submit':
        await fastify.prisma.submission.create({
          data: { botId: ctx.botId, botUserId: ctx.botUserId, formName: action.formName, data: action.data },
        });
        break;
    }
  }

  const vars = result.session.vars as Prisma.InputJsonObject;
  await fastify.prisma.session.upsert({
    where: { botUserId: ctx.botUserId },
    create: { botId: ctx.botId, botUserId: ctx.botUserId, nodeId: result.session.nodeId, vars },
    update: { nodeId: result.session.nodeId, vars },
  });
  return true;
}
