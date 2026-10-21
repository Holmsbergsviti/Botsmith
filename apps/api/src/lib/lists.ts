import type { FastifyInstance } from 'fastify';
import type { Flow } from '@hob/flow';
import { editFlowMessage, sendFlowMessage, type OutgoingButton, type OutgoingMessage } from './telegram.js';

// Personal lists: what a person saves in a bot with a "Save to list" block (films to watch, wishes,
// notes) and manages from the "Show list" block: tick off, edit, move up, remove and add. One list
// is per person and per bot. Buttons carry the item's id, so the callback data stays short:
//   ls:t:<item>  tick / untick      ls:d:<item>  remove
//   ls:u:<item>  move up            ls:e:<item>  edit text (the next message is the new text)
//   ls:a:<block> add (the next message is the new item); <block> is the Show list block's id

export const MAX_ITEMS = 100;
export const MAX_TEXT = 500;
/** How many items one message shows; Telegram limits a message's buttons and length */
export const SHOWN = 10;

const DEFAULTS = {
  title: 'Your list',
  empty: 'Nothing here yet. Tap ➕ to add something.',
  add: 'What do you want to add? Send it as a message.',
  edit: 'Send the new text for this item.',
};

export interface Item {
  id: string;
  text: string;
  done: boolean;
}

interface ShowOptions {
  nodeId: string;
  title?: string;
  emptyText?: string;
}

/** The message that shows a list, with a row of buttons under it for each item and ➕ at the end. */
export function renderList(items: Item[], total: number, options: ShowOptions): OutgoingMessage {
  const lines = items.map((item, i) => `${i + 1}. ${item.done ? '✅' : '▫️'} ${item.text}`);
  const head = options.title?.trim() || DEFAULTS.title;
  const body = lines.length ? lines.join('\n') : options.emptyText?.trim() || DEFAULTS.empty;
  const more = total > items.length ? `\n\n… ${total - items.length}` : '';
  const buttons: OutgoingButton[] = items.flatMap((item, i) => {
    const n = i + 1;
    const row: OutgoingButton[] = [
      { label: `${item.done ? '↩️' : '✅'} ${n}`, data: `ls:t:${item.id}`, row: n },
      { label: `✏️ ${n}`, data: `ls:e:${item.id}`, row: n },
      { label: `🗑 ${n}`, data: `ls:d:${item.id}`, row: n },
    ];
    if (i > 0) row.push({ label: `⬆️ ${n}`, data: `ls:u:${item.id}`, row: n });
    return row;
  });
  buttons.push({ label: '➕', data: `ls:a:${options.nodeId}`, row: 0 });
  return { text: `${head}\n\n${body}${more}`, buttons, keyboard: 'inline' };
}

/** What the person was asked for: a new item (in which list) or new text for an item. Kept in the session, and forgotten after ten minutes. */
export type Prompt = { mode: 'add'; nodeId: string } | { mode: 'edit'; itemId: string };
const PROMPT_MS = 10 * 60_000;

export const encodePrompt = (p: Prompt, now = Date.now()) => `${p.mode}|${p.mode === 'add' ? p.nodeId : p.itemId}|${now}`;

export function decodePrompt(raw: string | undefined, now = Date.now()): Prompt | null {
  if (!raw) return null;
  const [mode, ref, at] = raw.split('|');
  if (!ref || now - Number(at) > PROMPT_MS) return null;
  if (mode === 'add') return { mode, nodeId: ref };
  if (mode === 'edit') return { mode, itemId: ref };
  return null;
}

export const cleanText = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);

interface Who {
  botId: string;
  botUserId: string;
}

export async function addItem(fastify: FastifyInstance, who: Who, list: string, text: string): Promise<boolean> {
  const clean = cleanText(text);
  if (!clean) return false;
  const where = { botUserId: who.botUserId, list };
  if ((await fastify.prisma.listItem.count({ where })) >= MAX_ITEMS) return false;
  const last = await fastify.prisma.listItem.aggregate({ where, _max: { position: true } });
  await fastify.prisma.listItem.create({ data: { ...who, list, text: clean, position: (last._max.position ?? 0) + 1 } });
  return true;
}

async function readList(fastify: FastifyInstance, botUserId: string, list: string) {
  const where = { botUserId, list };
  const [items, total] = await Promise.all([
    fastify.prisma.listItem.findMany({ where, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], take: SHOWN, select: { id: true, text: true, done: true } }),
    fastify.prisma.listItem.count({ where }),
  ]);
  return { items, total };
}

/** The "Show list" block that shows `list` (the first one, when there are several). */
const showBlock = (flow: Flow | null, list: string) => flow?.nodes.find((n) => n.type === 'listShow' && n.list === list);

export interface ListContext extends Who {
  fastify: FastifyInstance;
  token: string;
  chatId: number | string;
  flow: Flow | null;
}

/** Sends the person their list as a new message. */
export async function sendList(ctx: ListContext, nodeId: string, list: string, title?: string, emptyText?: string): Promise<void> {
  const { items, total } = await readList(ctx.fastify, ctx.botUserId, list);
  await sendFlowMessage(ctx.token, ctx.chatId, renderList(items, total, { nodeId, title, emptyText }));
}

/** Refreshes a list message in place after a change (or sends it again when that isn't possible). */
async function refresh(ctx: ListContext, list: string, messageId?: number): Promise<void> {
  const node = showBlock(ctx.flow, list);
  const options = { nodeId: node?.id ?? '', title: node?.type === 'listShow' ? node.title : undefined, emptyText: node?.type === 'listShow' ? node.emptyText : undefined };
  const { items, total } = await readList(ctx.fastify, ctx.botUserId, list);
  const message = renderList(items, total, options);
  if (messageId !== undefined) {
    const result = await editFlowMessage(ctx.token, ctx.chatId, messageId, message);
    if (result.ok || result.errorCode === 400) return; // 400 includes "message is not modified"
  }
  await sendFlowMessage(ctx.token, ctx.chatId, message);
}

const PROMPT_KEY = '__list';

async function setPrompt(fastify: FastifyInstance, who: Who, prompt: Prompt | null): Promise<void> {
  const row = await fastify.prisma.session.findUnique({ where: { botUserId: who.botUserId } });
  const vars = { ...((row?.vars as Record<string, string> | undefined) ?? {}) };
  if (prompt) vars[PROMPT_KEY] = encodePrompt(prompt);
  else delete vars[PROMPT_KEY];
  await fastify.prisma.session.upsert({
    where: { botUserId: who.botUserId },
    create: { botId: who.botId, botUserId: who.botUserId, vars },
    update: { vars },
  });
}

/**
 * A button under a list was pressed. Returns a short notice for Telegram's pop-up, if any.
 * Only the person's own items can be changed.
 */
export async function handleListCallback(ctx: ListContext, data: string, messageId?: number): Promise<string | undefined> {
  const [, action, ref] = data.split(':');
  const { fastify } = ctx;
  if (action === 'a') {
    const node = ctx.flow?.nodes.find((n) => n.id === ref);
    if (node?.type !== 'listShow') return;
    await setPrompt(fastify, ctx, { mode: 'add', nodeId: node.id });
    await sendFlowMessage(ctx.token, ctx.chatId, { text: node.addPrompt?.trim() || DEFAULTS.add });
    return;
  }
  const item = ref ? await fastify.prisma.listItem.findFirst({ where: { id: ref, botId: ctx.botId, botUserId: ctx.botUserId } }) : null;
  if (!item) return;
  if (action === 't') {
    await fastify.prisma.listItem.update({ where: { id: item.id }, data: { done: !item.done } });
  } else if (action === 'd') {
    await fastify.prisma.listItem.delete({ where: { id: item.id } });
  } else if (action === 'u') {
    const before = await fastify.prisma.listItem.findFirst({
      where: { botUserId: ctx.botUserId, list: item.list, OR: [{ position: { lt: item.position } }, { position: item.position, createdAt: { lt: item.createdAt } }] },
      orderBy: [{ position: 'desc' }, { createdAt: 'desc' }],
    });
    if (before) {
      await fastify.prisma.$transaction([
        fastify.prisma.listItem.update({ where: { id: item.id }, data: { position: before.position } }),
        fastify.prisma.listItem.update({ where: { id: before.id }, data: { position: item.position } }),
      ]);
      // Equal positions would not move: make sure the order really changed
      if (before.position === item.position) {
        await fastify.prisma.listItem.update({ where: { id: item.id }, data: { position: item.position - 1 } });
      }
    }
  } else if (action === 'e') {
    await setPrompt(fastify, ctx, { mode: 'edit', itemId: item.id });
    const node = showBlock(ctx.flow, item.list);
    const ask = (node?.type === 'listShow' && node.editPrompt?.trim()) || DEFAULTS.edit;
    await sendFlowMessage(ctx.token, ctx.chatId, { text: `${ask}\n\n${item.text}` });
    return;
  } else {
    return;
  }
  await refresh(ctx, item.list, messageId);
  return;
}

/**
 * The person sent a message while a list asked for one (a new item, or new text for an item).
 * Returns true when the message was used, so the flow doesn't also answer it. Commands cancel the question.
 */
export async function handleListReply(ctx: ListContext, text: string): Promise<boolean> {
  const { fastify } = ctx;
  const row = await fastify.prisma.session.findUnique({ where: { botUserId: ctx.botUserId } });
  const prompt = decodePrompt((row?.vars as Record<string, string> | undefined)?.[PROMPT_KEY]);
  if (!prompt) return false;
  await setPrompt(fastify, ctx, null);
  if (text.startsWith('/')) return false;

  if (prompt.mode === 'add') {
    const node = ctx.flow?.nodes.find((n) => n.id === prompt.nodeId);
    if (node?.type !== 'listShow') return false;
    await addItem(fastify, ctx, node.list, text);
    await sendList(ctx, node.id, node.list, node.title, node.emptyText);
    return true;
  }
  const item = await fastify.prisma.listItem.findFirst({ where: { id: prompt.itemId, botId: ctx.botId, botUserId: ctx.botUserId } });
  if (!item) return false;
  const clean = cleanText(text);
  if (clean) await fastify.prisma.listItem.update({ where: { id: item.id }, data: { text: clean } });
  await refresh(ctx, item.list);
  return true;
}
