import { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@hob/db';
import { allBlocks, appInvoicePayload, appSchema, emptyApp, resolveBooking } from '@hob/flow';
import { decryptToken } from '../lib/crypto.js';
import { appStats, loadPublishedApp, miniAppUrl } from '../lib/app.js';
import { createInvoiceLink, setMenuButtonWebApp } from '../lib/telegram.js';
import { NO_CARD_WARNING, PAYMENTS_OFF_TEXT, noteBlockedSale, ownerCanSell } from '../lib/billing.js';
import { verifyInitData, type WebAppUser } from '../lib/webapp.js';
import { notifyOwner } from '../lib/runtime.js';
import { appListOp } from '../lib/lists.js';
import { accessibleBot } from '../lib/access.js';
import { bookSlot, cancelMyBooking, freeTimes, moveMyBooking, moveTimes, myBookings } from '../lib/booking.js';

// Owner routes, mounted under /api/bots/:id

export const appRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

  fastify.get('/app', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const page = await fastify.prisma.miniAppPage.findUnique({ where: { botId: bot.id } });
    return reply.send({
      draft: page?.draft ?? emptyApp,
      publishedAt: page?.publishedAt ?? null,
      // The saved draft differs from what people see in Telegram
      hasUnpublishedChanges: !!page && (!page.published || JSON.stringify(page.draft) !== JSON.stringify(page.published)),
      url: miniAppUrl(bot.id),
    });
  });

  fastify.put('/app', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const result = appSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.issues[0]?.message ?? 'Invalid app' });
    }
    const draft = result.data as unknown as Prisma.InputJsonObject;
    await fastify.prisma.miniAppPage.upsert({
      where: { botId: bot.id },
      create: { botId: bot.id, draft },
      update: { draft },
    });
    return reply.send({ ok: true });
  });

  fastify.post('/app/publish', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const page = await fastify.prisma.miniAppPage.findUnique({ where: { botId: bot.id } });
    if (!page) return reply.status(400).send({ error: 'Save the app before publishing' });
    const result = appSchema.safeParse(page.draft);
    if (!result.success) return reply.status(400).send({ error: result.error.issues[0]?.message ?? 'Invalid app' });

    const updated = await fastify.prisma.miniAppPage.update({
      where: { botId: bot.id },
      data: { published: page.draft as Prisma.InputJsonObject, publishedAt: new Date() },
    });

    // Put an "Open app" button next to the bot's message box. Telegram only
    // accepts https addresses, so this is skipped (with a notice) in local dev.
    let warning: string | undefined;
    const url = miniAppUrl(bot.id);
    if (bot.isDemo) {
      return reply.send({ publishedAt: updated.publishedAt, url, warning: 'Published. It opens in Telegram once you connect your bot on the bot page.' });
    }
    try {
      if (!url?.startsWith('https://')) throw new Error('Mini Apps need an https address');
      await setMenuButtonWebApp(decryptToken(bot.token), result.data.buttonText, url);
    } catch (err) {
      fastify.log.warn({ err }, 'setChatMenuButton failed');
      warning = "Published! The bot's menu button couldn't be set in Telegram, but the app is live at its link.";
    }
    if (allBlocks(result.data).some((b) => b.type === 'product') && !(await ownerCanSell(fastify, bot.userId))) {
      warning = `Published. ${NO_CARD_WARNING}`;
    }
    return reply.send({ publishedAt: updated.publishedAt, url, warning });
  });
};

// Public routes used by the Mini App itself, mounted under /api/public/apps/:botId

const submitBody = z.object({
  initData: z.string().min(1),
  blockId: z.string(),
  values: z.record(z.string().max(2000)),
});
const listBody = z.object({
  initData: z.string().min(1),
  blockId: z.string(),
  op: z.enum(['list', 'add', 'toggle', 'remove']),
  text: z.string().max(2000).optional(),
  itemId: z.string().max(60).optional(),
});
const invoiceBody = z.object({ initData: z.string().min(1), productId: z.string() });
const dateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const slotsQuery = z.object({ date: dateText, service: z.coerce.number().int().min(0).max(11) });
const bookBody = z.object({
  initData: z.string().min(1),
  blockId: z.string(),
  service: z.number().int().min(0).max(11),
  date: dateText,
  time: z.string().regex(/^\d{2}:\d{2}$/),
  name: z.string().max(80),
  phone: z.string().max(40).optional(),
});
const mineBody = z.object({ initData: z.string().min(1), blockId: z.string() });
const cancelBody = mineBody.extend({ id: z.string().max(60), reason: z.string().max(500).optional() });
const moveSlotsBody = mineBody.extend({ id: z.string().max(60), date: dateText });
const moveBody = moveSlotsBody.extend({ time: z.string().regex(/^\d{2}:\d{2}$/) });

export const publicAppRoutes: FastifyPluginAsync = async (fastify) => {
  const load = async (request: FastifyRequest) => {
    const { botId } = request.params as { botId: string };
    const bot = await fastify.prisma.bot.findUnique({ where: { id: botId }, include: { user: { select: { telegramId: true } } } });
    if (!bot) return null;
    const app = await loadPublishedApp(fastify, bot.id);
    return app ? { bot, app } : null;
  };

  const botUserFor = (botId: string, user: WebAppUser) =>
    fastify.prisma.botUser.upsert({
      where: { botId_telegramUserId: { botId, telegramUserId: String(user.id) } },
      update: { firstName: user.first_name, lastName: user.last_name, username: user.username },
      create: {
        botId,
        telegramUserId: String(user.id),
        firstName: user.first_name,
        lastName: user.last_name,
        username: user.username,
      },
    });

  fastify.get('/', async (request, reply) => {
    const found = await load(request);
    if (!found) return reply.status(404).send({ error: 'This app is not published yet' });
    const stats = await appStats(fastify, found.bot.id, found.app);
    return reply.send({ app: found.app, stats, botName: found.bot.name, botUsername: found.bot.username });
  });

  fastify.post('/submit', async (request, reply) => {
    const found = await load(request);
    if (!found) return reply.status(404).send({ error: 'This app is not published yet' });
    const body = submitBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });

    // Only accept submissions signed by Telegram for this bot
    const user = verifyInitData(body.data.initData, decryptToken(found.bot.token));
    if (!user) return reply.status(401).send({ error: 'Open this app from Telegram to submit' });

    const block = allBlocks(found.app).find((b) => b.id === body.data.blockId);
    if (block?.type !== 'form') return reply.status(400).send({ error: 'Form not found' });

    const data: Record<string, string> = {};
    for (const field of block.fields) {
      const value = (body.data.values[field.name] ?? '').trim();
      if (field.required && !value) return reply.status(400).send({ error: `Please fill in "${field.label}"` });
      data[field.name] = value;
    }

    const botUser = await botUserFor(found.bot.id, user);
    await fastify.prisma.submission.create({
      data: { botId: found.bot.id, botUserId: botUser.id, formName: block.formName, data },
    });
    const who = [user.first_name, user.username ? `(@${user.username})` : ''].filter(Boolean).join(' ');
    const summary = block.fields.map((f) => `${f.label}: ${data[f.name] || '-'}`).join('\n');
    await notifyOwner(
      {
        token: decryptToken(found.bot.token),
        adminChatId: found.bot.adminChatId,
        ownerTelegramId: found.bot.user.telegramId,
        botName: found.bot.name,
      },
      `New "${block.formName}" from ${who}\n${summary}`);
    return reply.send({ ok: true });
  });

  // The visitor's own list: which list is decided by the block in the published app, never by the visitor
  fastify.post('/list', async (request, reply) => {
    const found = await load(request);
    if (!found) return reply.status(404).send({ error: 'This app is not published yet' });
    const body = listBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });

    const user = verifyInitData(body.data.initData, decryptToken(found.bot.token));
    if (!user) return reply.status(401).send({ error: 'Open this app from Telegram to use your list' });

    const block = allBlocks(found.app).find((b) => b.id === body.data.blockId);
    if (block?.type !== 'mylist') return reply.status(400).send({ error: 'List not found' });

    const botUser = await botUserFor(found.bot.id, user);
    const who = { botId: found.bot.id, botUserId: botUser.id };
    const { op, text = '', itemId = '' } = body.data;
    const items = await appListOp(fastify, who, block.list, op === 'add' ? { op, text } : op === 'list' ? { op } : { op, itemId });
    return reply.send({ items });
  });

  // Free times for a service on a day. Nothing private in it, so no sign-in is needed to look.
  fastify.get('/booking/:blockId/slots', async (request, reply) => {
    const found = await load(request);
    if (!found) return reply.status(404).send({ error: 'This app is not published yet' });
    const query = slotsQuery.safeParse(request.query);
    if (!query.success) return reply.status(400).send({ error: 'Invalid request' });
    const { blockId } = request.params as { blockId: string };
    const source = allBlocks(found.app).find((b) => b.id === blockId);
    if (source?.type !== 'booking') return reply.status(404).send({ error: 'Booking not found' });
    // The services may come from a Price list or Feature list of the app, so work them out the way the app shows them
    const block = resolveBooking(source, allBlocks(found.app));
    return reply.send({ times: await freeTimes(fastify.prisma, found.bot.id, block, query.data.service, query.data.date) });
  });

  fastify.post('/book', async (request, reply) => {
    const found = await load(request);
    if (!found) return reply.status(404).send({ error: 'This app is not published yet' });
    const body = bookBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });

    const user = verifyInitData(body.data.initData, decryptToken(found.bot.token));
    if (!user) return reply.status(401).send({ error: 'Open this app from Telegram to book' });

    const source = allBlocks(found.app).find((b) => b.id === body.data.blockId);
    if (source?.type !== 'booking') return reply.status(400).send({ error: 'Booking not found' });
    const block = resolveBooking(source, allBlocks(found.app));
    if (!block.services[body.data.service]) return reply.status(400).send({ error: 'Pick a service' });
    const name = body.data.name.trim();
    const phone = (body.data.phone ?? '').trim();
    if (!name) return reply.status(400).send({ error: 'Please enter your name' });
    if (block.askPhone && !phone) return reply.status(400).send({ error: 'Please enter your phone number' });

    const botUser = await botUserFor(found.bot.id, user);
    const result = await bookSlot(fastify.prisma, block, { botId: found.bot.id, botUserId: botUser.id, service: body.data.service, date: body.data.date, time: body.data.time, name, phone });
    if (!result.ok) return reply.status(409).send({ error: 'Sorry, that time is no longer free. Please pick another.' });

    const who = [user.first_name, user.username ? `(@${user.username})` : ''].filter(Boolean).join(' ');
    await notifyOwner(
      {
        token: decryptToken(found.bot.token),
        adminChatId: found.bot.adminChatId,
        ownerTelegramId: found.bot.user.telegramId,
        botName: found.bot.name,
      },
      `New booking from ${who}\n${result.data.service} on ${result.data.date} at ${result.data.time} (${result.data.minutes} min)\nName: ${name}${phone ? `\nPhone: ${phone}` : ''}`,
    );
    return reply.send({ ok: true });
  });

  // The customer's own bookings. Who they are comes only from Telegram's signed data, so nobody can touch another's booking.
  const mine = async (request: FastifyRequest, reply: FastifyReply, body: { initData: string; blockId: string }) => {
    const found = await load(request);
    if (!found) return void reply.status(404).send({ error: 'This app is not published yet' });
    const user = verifyInitData(body.initData, decryptToken(found.bot.token));
    if (!user) return void reply.status(401).send({ error: 'Open this app from Telegram to see your bookings' });
    const source = allBlocks(found.app).find((b) => b.id === body.blockId);
    if (source?.type !== 'booking') return void reply.status(400).send({ error: 'Booking not found' });
    const botUser = await botUserFor(found.bot.id, user);
    return { found, user, botUserId: botUser.id, block: resolveBooking(source, allBlocks(found.app)) };
  };
  const tellOwner = (found: NonNullable<Awaited<ReturnType<typeof load>>>, text: string) =>
    notifyOwner(
      { token: decryptToken(found.bot.token), adminChatId: found.bot.adminChatId, ownerTelegramId: found.bot.user.telegramId, botName: found.bot.name },
      text,
    );
  const whoIs = (user: WebAppUser) => [user.first_name, user.username ? `(@${user.username})` : ''].filter(Boolean).join(' ');
  const gone = 'That booking is no longer there. It may already be over or cancelled.';

  fastify.post('/booking/mine', async (request, reply) => {
    const body = mineBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });
    const ctx = await mine(request, reply, body.data);
    if (!ctx) return;
    return reply.send({ bookings: await myBookings(fastify.prisma, ctx.found.bot.id, ctx.botUserId, ctx.block) });
  });

  fastify.post('/booking/cancel', async (request, reply) => {
    const body = cancelBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });
    const ctx = await mine(request, reply, body.data);
    if (!ctx) return;
    const cancelled = await cancelMyBooking(fastify.prisma, ctx.found.bot.id, ctx.botUserId, ctx.block, body.data.id);
    if (!cancelled) return reply.status(404).send({ error: gone });
    const reason = body.data.reason?.trim();
    await tellOwner(ctx.found, `Booking cancelled by ${whoIs(ctx.user)}\n${cancelled.service} on ${cancelled.date} at ${cancelled.time}${reason ? `\nReason: ${reason}` : ''}`);
    return reply.send({ ok: true });
  });

  fastify.post('/booking/move/slots', async (request, reply) => {
    const body = moveSlotsBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });
    const ctx = await mine(request, reply, body.data);
    if (!ctx) return;
    const times = await moveTimes(fastify.prisma, ctx.found.bot.id, ctx.botUserId, ctx.block, body.data.id, body.data.date);
    if (!times) return reply.status(404).send({ error: gone });
    return reply.send({ times });
  });

  fastify.post('/booking/move', async (request, reply) => {
    const body = moveBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });
    const ctx = await mine(request, reply, body.data);
    if (!ctx) return;
    const moved = await moveMyBooking(fastify.prisma, ctx.found.bot.id, ctx.botUserId, ctx.block, body.data.id, { date: body.data.date, time: body.data.time });
    if (!moved.ok) return reply.status(moved.reason === 'gone' ? 404 : 409).send({ error: moved.reason === 'gone' ? gone : 'Sorry, that time is no longer free. Please pick another.' });
    await tellOwner(ctx.found, `Booking moved by ${whoIs(ctx.user)}\n${moved.from.service}: ${moved.from.date} at ${moved.from.time} → ${moved.to.date} at ${moved.to.time}`);
    return reply.send({ ok: true });
  });

  fastify.post('/invoice', async (request, reply) => {
    const found = await load(request);
    if (!found) return reply.status(404).send({ error: 'This app is not published yet' });
    const body = invoiceBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });

    const token = decryptToken(found.bot.token);
    const user = verifyInitData(body.data.initData, token);
    if (!user) return reply.status(401).send({ error: 'Open this app from Telegram to pay' });

    const product = allBlocks(found.app).find((b) => b.id === body.data.productId);
    if (product?.type !== 'product') return reply.status(400).send({ error: 'Product not found' });

    // Selling needs a card on file (Botsmith charges a share of sales)
    if (!(await ownerCanSell(fastify, found.bot.userId))) {
      await noteBlockedSale(fastify, found.bot.userId, (text) =>
        notifyOwner({ token, adminChatId: found.bot.adminChatId, ownerTelegramId: found.bot.user.telegramId, botName: found.bot.name }, text),
      );
      return reply.status(403).send({ error: PAYMENTS_OFF_TEXT });
    }

    // Make sure the buyer exists so the payment can be credited to them on the leaderboard
    await botUserFor(found.bot.id, user);
    try {
      const link = await createInvoiceLink(token, {
        title: product.title,
        description: product.description || product.title,
        payload: appInvoicePayload(product.id),
        amount: product.price,
        photoUrl: product.imageUrl,
      });
      return reply.send({ link });
    } catch (err) {
      fastify.log.error({ err }, 'createInvoiceLink failed');
      return reply.status(502).send({ error: "Telegram couldn't create the payment. Try again in a moment." });
    }
  });
};
