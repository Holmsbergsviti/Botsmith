import type { FastifyInstance } from 'fastify';
import { isPublicHttpsUrl, resolvesToPublicAddress } from './netSafety.js';
import { flowSchema, newSession, step, stripRich, type Action, type Flow, type FlowEvent, type Session } from '@hob/flow';
import { botApi, sendFlowMessage, sendInvoice } from './telegram.js';
import { sendMembershipOffer } from './memberships.js';
import { loadPublishedApp, miniAppUrl } from './app.js';
import { resolveOwnApp } from './ownApp.js';
import { addItem, sendList } from './lists.js';
import { PAYMENTS_OFF_TEXT, noteBlockedSale, ownerCanSell } from './billing.js';
import { performRequest } from './apiRequest.js';
import { claimStep, saveClaimed } from './sessionClaim.js';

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

/** {{ref_link}} (the person's own invite link) and {{referrals}} (how many people joined with it). */
export async function referralVars(
  fastify: FastifyInstance,
  botUsername: string | null,
  botUser: { id: string; telegramUserId: string },
): Promise<Record<string, string>> {
  const referrals = await fastify.prisma.botUser.count({ where: { referredById: botUser.id } });
  return {
    ref_link: botUsername ? `https://t.me/${botUsername}?start=r${botUser.telegramUserId}` : '',
    referrals: String(referrals),
  };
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
  const claimed = await claimStep(fastify.prisma.session, { botId: ctx.botId, botUserId: ctx.botUserId }, (saved) => {
    const session: Session = saved ? { nodeId: saved.nodeId, vars: { ...saved.vars, ...ctx.profile } } : newSession(ctx.profile);
    const stepped = step(flow, session, event);
    return stepped.handled ? stepped : null;
  });
  if (!claimed) return false;
  let result = claimed.result;
  const claimedSession = JSON.stringify(result.session);
  const visited = new Set(result.visited ?? []);

  const owner: OwnerContact = {
    token: ctx.token,
    adminChatId: ctx.adminChatId,
    ownerTelegramId: ctx.ownerTelegramId,
    botName: ctx.botName,
  };

  let ownerId: string | null | undefined;
  const sellingAllowed = async () => {
    if (ownerId === undefined) ownerId = (await fastify.prisma.bot.findUnique({ where: { id: ctx.botId }, select: { userId: true } }))?.userId ?? null;
    if (!ownerId || (await ownerCanSell(fastify, ownerId))) return true;
    await noteBlockedSale(fastify, ownerId, (text) => notifyOwner(owner, text));
    return false;
  };

  const who = () => {
    const name = [ctx.profile.first_name, ctx.profile.last_name].filter(Boolean).join(' ') || 'Someone';
    return ctx.profile.username ? `${name} (@${ctx.profile.username})` : name;
  };

  // A Must-join check or an API request feeds its answer back into the flow, which may then continue
  for (let round = 0; round < 5; round++) {
    let check: { nodeId: string; channel: string } | null = null;
    let call: Extract<Action, { type: 'request' }> | null = null;
    for (const action of result.actions) {
      switch (action.type) {
        case 'checkJoin':
          check = action;
          break;
        case 'request':
          call = action;
          break;
        case 'send': {
          const wantsApp = action.buttons?.some((b) => b.ownApp);
          const appUrl = wantsApp && (await loadPublishedApp(fastify, ctx.botId)) ? miniAppUrl(ctx.botId) : null;
          const buttons = resolveOwnApp(action.buttons, appUrl);
          await sendFlowMessage(ctx.token, ctx.chatId, { ...action, buttons, keyboard: buttons ? action.keyboard : undefined });
          await fastify.prisma.message.create({
            data: { botId: ctx.botId, botUserId: ctx.botUserId, direction: 'OUT', text: action.rich ? stripRich(action.text) : action.text },
          });
          break;
        }
        case 'listAdd':
          await addItem(fastify, ctx, action.list, action.text);
          break;
        case 'listShow':
          await sendList({ ...ctx, fastify, flow }, action.nodeId, action.list, action.title, action.emptyText);
          break;
        case 'invoice':
        case 'membershipInvoice':
          // Selling needs a card on file (Botsmith charges a share of sales)
          if (!(await sellingAllowed())) {
            await sendFlowMessage(ctx.token, ctx.chatId, { text: PAYMENTS_OFF_TEXT });
            break;
          }
          if (action.type === 'invoice') await sendInvoice(ctx.token, ctx.chatId, action);
          else await sendMembershipOffer(ctx.token, ctx.chatId, action);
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
    let event: FlowEvent;
    if (call) {
      const answer = await performRequest(call);
      if (!answer.ok) fastify.log.warn({ botId: ctx.botId, nodeId: call.nodeId, status: answer.status, note: answer.note?.slice(0, 200) }, 'API request block failed');
      event = { kind: 'response', nodeId: call.nodeId, ok: answer.ok, status: answer.status, values: answer.values };
    } else if (check) {
      event = { kind: 'joined', nodeId: check.nodeId, member: await isChatMember(ctx.token, check.channel, ctx.chatId) };
    } else break;
    const next = step(flow, result.session, event);
    if (!next.handled) break;
    next.visited?.forEach((id) => visited.add(id));
    result = next;
  }

  await recordVisits(fastify, ctx.botId, [...visited]);

  // A tag, an API answer or a Must-join check changed the session after the claim
  if (JSON.stringify(result.session) !== claimedSession) await saveClaimed(fastify.prisma.session, ctx.botUserId, claimed.stamp, result.session);
  return true;
}

/** Adds one visit per block for today (UTC). Analytics never breaks a conversation. */
async function recordVisits(fastify: FastifyInstance, botId: string, nodeIds: string[]) {
  if (!nodeIds.length) return;
  try {
    await fastify.prisma.$executeRaw`
      INSERT INTO "BlockStat" ("botId", "nodeId", "day", "visits")
      SELECT ${botId}, id, (now() AT TIME ZONE 'utc')::date, 1 FROM unnest(${nodeIds}::text[]) AS id
      ON CONFLICT ("botId", "nodeId", "day") DO UPDATE SET "visits" = "BlockStat"."visits" + 1`;
  } catch (err) {
    fastify.log.warn({ err, botId }, 'Recording block visits failed');
  }
}

/** Whether a person is in a channel or group. The bot must be an admin there to see its members. */
export async function isChatMember(token: string, chat: string, userId: number | string): Promise<boolean> {
  try {
    const member = await botApi<{ status: string; is_member?: boolean }>(token, 'getChatMember', { chat_id: chat, user_id: userId });
    return ['creator', 'administrator', 'member'].includes(member.status) || (member.status === 'restricted' && !!member.is_member);
  } catch {
    return false;
  }
}

/** POSTs JSON to an owner-configured URL. Failures are logged and never break the conversation. */
async function postWebhook(fastify: FastifyInstance, url: string, body: unknown): Promise<void> {
  if (!isPublicHttpsUrl(url) || !(await resolvesToPublicAddress(new URL(url).hostname))) {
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

export { isPublicHttpsUrl };
