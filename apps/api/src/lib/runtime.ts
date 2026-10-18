import type { FastifyInstance } from 'fastify';
import { Prisma } from '@hob/db';
import { flowSchema, newSession, step, type Flow, type FlowEvent, type Session } from '@hob/flow';
import { sendFlowMessage, sendInvoice } from './telegram.js';

interface RunContext {
  botId: string;
  botName: string;
  token: string;
  chatId: number;
  botUserId: string;
  /** Owner's linked Telegram chat for "Notify me" alerts */
  adminChatId: string | null;
  /** Owner's Telegram id, when they use the Botsmith builder bot */
  ownerTelegramId?: string | null;
  /** Labels on this person, kept up to date by Tag blocks */
  tags: string[];
  /** Profile fields exposed to messages as {{first_name}} etc. */
  profile: Record<string, string>;
}

/** Sends the bot owner an alert in Telegram, if they linked their chat. */
export interface OwnerContact {
  /** The bot's own token, used when the owner linked a chat with /admin */
  token: string;
  adminChatId: string | null;
  /** Owner's Telegram id when they use the Botsmith builder bot */
  ownerTelegramId?: string | null;
  botName?: string;
}

/**
 * Sends the bot owner an alert in Telegram. Owners who use the Botsmith bot get it
 * there (they've already started that chat); otherwise it goes to the chat they
 * linked with /admin in their own bot.
 */
export async function notifyOwner(owner: OwnerContact, text: string): Promise<void> {
  const builderToken = process.env.BUILDER_BOT_TOKEN;
  if (builderToken && owner.ownerTelegramId) {
    const prefix = owner.botName ? `🔔 ${owner.botName}: ` : '🔔 ';
    await sendFlowMessage(builderToken, owner.ownerTelegramId, { text: `${prefix}${text}` });
    return;
  }
  if (!owner.adminChatId) return;
  await sendFlowMessage(owner.token, owner.adminChatId, { text: `🔔 ${text}` });
}

export const inboxUrl = (botId: string) => {
  const base = process.env.WEB_URL ?? process.env.API_URL;
  return base ? `${base.replace(/\/$/, '')}/bots/${botId}/inbox` : '';
};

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

  const owner: OwnerContact = {
    token: ctx.token,
    adminChatId: ctx.adminChatId,
    ownerTelegramId: ctx.ownerTelegramId,
    botName: ctx.botName,
  };

  const who = () => {
    const name = [ctx.profile.first_name, ctx.profile.last_name].filter(Boolean).join(' ') || 'Someone';
    return ctx.profile.username ? `${name} (@${ctx.profile.username})` : name;
  };

  for (const action of result.actions) {
    switch (action.type) {
      case 'send':
        await sendFlowMessage(ctx.token, ctx.chatId, action);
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
      case 'tag': {
        const tags = new Set(ctx.tags);
        action.add.forEach((t) => tags.add(t));
        action.remove.forEach((t) => tags.delete(t));
        ctx.tags = [...tags];
        await fastify.prisma.botUser.update({ where: { id: ctx.botUserId }, data: { tags: ctx.tags } });
        result.session.vars.tags = ctx.tags.join(',');
        break;
      }
      case 'notify':
        await notifyOwner(owner, `${action.text}\n\nFrom: ${who()}`);
        break;
      case 'webhook':
        await postWebhook(fastify, action.url, {
          event: 'flow',
          bot: { id: ctx.botId, name: ctx.botName },
          user: {
            telegram_id: ctx.chatId,
            first_name: ctx.profile.first_name,
            last_name: ctx.profile.last_name,
            username: ctx.profile.username,
            tags: ctx.tags,
          },
          data: action.data,
          sent_at: new Date().toISOString(),
        });
        break;
      case 'wait':
        // One pending follow-up per person: a newer Wait replaces an older one
        await fastify.prisma.scheduledJob.updateMany({
          where: { botUserId: ctx.botUserId, kind: 'FLOW_RESUME', status: 'PENDING' },
          data: { status: 'CANCELED' },
        });
        await fastify.prisma.scheduledJob.create({
          data: {
            botId: ctx.botId,
            kind: 'FLOW_RESUME',
            botUserId: ctx.botUserId,
            nodeId: action.nodeId,
            runAt: new Date(Date.now() + action.delayMs),
          },
        });
        break;
      case 'handoff':
        if (action.text) {
          await sendFlowMessage(ctx.token, ctx.chatId, { text: action.text });
          await fastify.prisma.message.create({
            data: { botId: ctx.botId, botUserId: ctx.botUserId, direction: 'OUT', text: action.text },
          });
        }
        await notifyOwner(
          owner,
          `${who()} wants to talk to a person.\nReply from your inbox: ${inboxUrl(ctx.botId)}`,
        );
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

/** POSTs JSON to an owner-configured URL. Failures are logged and never break the conversation. */
async function postWebhook(fastify: FastifyInstance, url: string, body: unknown): Promise<void> {
  if (!isPublicHttpsUrl(url)) {
    fastify.log.warn({ url }, 'Webhook block URL refused: must be a public https address');
    return;
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Botsmith-Webhook/1' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
    if (!res.ok) fastify.log.warn({ url, status: res.status }, 'Webhook block got an error response');
  } catch (err) {
    fastify.log.warn({ err, url }, 'Webhook block request failed');
  }
}

/** Rejects non-https URLs and obvious private/loopback hosts so a flow can't probe internal services. */
export function isPublicHttpsUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) return false;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return false;
  // IPv6 literals: loopback, unique-local and link-local
  if (host.includes(':') && (host === '::1' || /^(fc|fd|fe80)/.test(host))) return false;
  return true;
}
