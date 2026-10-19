import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { PLANS } from '@hob/flow';
import {
  BillingError,
  applySubscriptionEvent,
  billingEnabled,
  canSell,
  createCheckout,
  periodBill,
  portalUrl,
  verifyWebhook,
  type SubscriptionEvent,
} from '../lib/billing.js';

// The owner's card, plan and this period's bill. Mounted at /api/billing

const planBody = z.object({ plan: z.enum(['FREE', 'GROW']) });

const billingRoutes: FastifyPluginAsync = async (fastify) => {
  const load = (userId: string) =>
    fastify.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, plan: true, billing: true } });

  fastify.get('/', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const user = await load(request.user.userId);
    if (!user) return reply.status(404).send({ error: 'User not found' });
    const b = user.billing;
    return reply.send({
      enabled: billingEnabled(),
      plan: user.plan,
      canSell: canSell(b),
      card: b ? { status: b.status, brand: b.cardBrand, lastFour: b.cardLastFour, renewsAt: b.renewsAt, endsAt: b.endsAt } : null,
      periodStart: b?.periodStart ?? null,
      // What's been used so far this billing period
      bill: b ? await periodBill(fastify, user.id, user.plan, b.periodStart) : null,
    });
  });

  // Save a card (and choose a plan) on Lemon Squeezy's checkout page
  fastify.post('/checkout', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    if (!billingEnabled()) return reply.status(400).send({ error: 'Payments are not set up yet.' });
    const body = planBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Pick a plan' });
    const user = await load(request.user.userId);
    if (!user) return reply.status(404).send({ error: 'User not found' });
    if (canSell(user.billing)) return reply.status(400).send({ error: 'You already have a card on file. Switch plans instead.' });
    try {
      return reply.send({ url: await createCheckout(user, body.data.plan) });
    } catch (err) {
      fastify.log.error({ err }, 'Lemon Squeezy checkout failed');
      return reply.status(502).send({ error: err instanceof BillingError ? 'The payment page could not be opened. Try again.' : 'Something went wrong' });
    }
  });

  // Switch between Free and Grow once a card is on file (Grow needs one)
  fastify.post('/plan', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const body = planBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Pick a plan' });
    const user = await load(request.user.userId);
    if (!user) return reply.status(404).send({ error: 'User not found' });
    if (body.data.plan === 'GROW' && billingEnabled() && !canSell(user.billing)) {
      return reply.status(400).send({ error: 'Add a card first.' });
    }
    if (body.data.plan === 'FREE') {
      const bots = await fastify.prisma.bot.count({ where: { userId: user.id } });
      const limit = PLANS.FREE.bots ?? Infinity;
      if (bots > limit) return reply.status(400).send({ error: `Free allows ${limit} bot. Delete the others first.` });
    }
    await fastify.prisma.user.update({ where: { id: user.id }, data: { plan: body.data.plan } });
    return reply.send({ plan: body.data.plan });
  });

  // Lemon Squeezy's customer portal: change card, see invoices, cancel
  fastify.get('/portal', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const user = await load(request.user.userId);
    if (!user?.billing || !billingEnabled()) return reply.status(404).send({ error: 'No card on file' });
    try {
      const url = await portalUrl(user.billing.subscriptionId);
      if (!url) return reply.status(404).send({ error: 'No billing page for this account' });
      return reply.send({ url });
    } catch {
      return reply.status(502).send({ error: 'The billing page could not be opened. Try again.' });
    }
  });

  // Lemon Squeezy webhooks. The signature covers the raw body, so read it unparsed.
  fastify.register(async (hooks) => {
    hooks.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
    hooks.post('/webhook', async (request, reply) => {
      const raw = request.body as Buffer;
      if (!verifyWebhook(raw, request.headers['x-signature'])) return reply.status(401).send({ ok: false });
      let event: SubscriptionEvent;
      try {
        event = JSON.parse(raw.toString('utf8')) as SubscriptionEvent;
      } catch {
        return reply.status(400).send({ ok: false });
      }
      const result = await applySubscriptionEvent(fastify, event);
      request.log.info({ event: event.meta?.event_name, result }, 'Lemon Squeezy webhook');
      return reply.send({ ok: true });
    });
  });
};

export default billingRoutes;
