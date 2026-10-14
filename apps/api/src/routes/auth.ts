import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcrypt';
import { decryptToken } from '../lib/crypto.js';
import { deleteWebhook } from '../lib/telegram.js';
import { z } from 'zod';
import { PLANS, botLimit } from '../lib/plans.js';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const deleteSchema = z.object({ password: z.string().min(1) });

const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/register', async (request, reply) => {
    const result = registerSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }
    const { email, password } = result.data;

    const existing = await fastify.prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.status(409).send({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await fastify.prisma.user.create({
      data: { email, passwordHash },
    });

    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return reply.status(201).send({ token, user: { id: user.id, email: user.email, createdAt: user.createdAt } });
  });

  fastify.post('/login', async (request, reply) => {
    const result = loginSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }
    const { email, password } = result.data;

    const user = await fastify.prisma.user.findUnique({ where: { email } });
    if (!user) {
      return reply.status(401).send({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return reply.status(401).send({ error: 'Invalid email or password' });
    }

    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return reply.send({ token, user: { id: user.id, email: user.email, createdAt: user.createdAt } });
  });

  fastify.get('/me', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const user = await fastify.prisma.user.findUnique({
      where: { id: request.user.userId },
      select: { id: true, email: true, plan: true, createdAt: true, updatedAt: true, _count: { select: { bots: true } } },
    });
    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }
    const { _count, ...rest } = user;
    return reply.send({
      user: { ...rest, planName: PLANS[user.plan].name, botCount: _count.bots, botLimit: botLimit(user.plan) },
    });
  });

  fastify.post('/password', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const result = passwordSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }
    const user = await fastify.prisma.user.findUnique({ where: { id: request.user.userId } });
    if (!user || !(await bcrypt.compare(result.data.currentPassword, user.passwordHash))) {
      return reply.status(400).send({ error: 'Your current password is not right' });
    }
    await fastify.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(result.data.newPassword, 12) },
    });
    return reply.send({ ok: true });
  });

  // Deletes the account and all its bots (bots are paused in Telegram first)
  fastify.delete('/account', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const result = deleteSchema.safeParse(request.body);
    if (!result.success) return reply.status(400).send({ error: 'Enter your password to confirm' });
    const user = await fastify.prisma.user.findUnique({ where: { id: request.user.userId }, include: { bots: true } });
    if (!user || !(await bcrypt.compare(result.data.password, user.passwordHash))) {
      return reply.status(400).send({ error: 'Your password is not right' });
    }
    for (const bot of user.bots.filter((b) => b.isActive)) {
      try {
        await deleteWebhook(decryptToken(bot.token));
      } catch (err) {
        fastify.log.warn({ err }, 'Failed to remove webhook while deleting account');
      }
    }
    await fastify.prisma.user.delete({ where: { id: user.id } });
    return reply.status(204).send();
  });
};

export default authRoutes;
