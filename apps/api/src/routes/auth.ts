import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcrypt';
import { decryptToken } from '../lib/crypto.js';
import { deleteWebhook, getMe } from '../lib/telegram.js';
import { makeLinkCode, readLoginCode } from '../lib/loginCode.js';
import { unlinkTelegram } from '../lib/accountLink.js';
import { verifyInitData } from '../lib/webapp.js';
import { upsertTelegramUser } from '../lib/telegramAccounts.js';
import { z } from 'zod';
import { estimateBill } from '@hob/flow';
import { botLimit, monthlyPeople, planInfo, starsEarned } from '../lib/plans.js';
import { aiAnswersThisMonth } from '../lib/ai.js';
import { passwordProblem } from '../lib/passwordPolicy.js';
import { forgetSession, revokeSessions } from '../lib/sessions.js';
import { adoptGuest, createGuest } from '../lib/guests.js';
import { lastManagedEvents, managerDiagnosis, managerInfo, webhookState } from '../lib/managedBots.js';
import { LIMITS, blockedFor, clearAttempts, clientIp, recordAttempt, tooMany } from '../lib/throttle.js';

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: 'Please agree to the terms of service and privacy policy' }) }),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(1000),
});

const passwordSchema = z.object({
  // Accounts made in Telegram have no password yet, so there's nothing to confirm
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
  // Telegram accounts add an email together with their first password, to sign in on the website
  email: z.string().email().optional(),
});

// Password-protected accounts confirm with their password; Telegram-only ones type DELETE
const deleteSchema = z.object({ password: z.string().optional(), confirm: z.string().optional() });

const googleSchema = z.object({ credential: z.string().min(1) });
const adoptSchema = z.object({ guestToken: z.string().min(1).max(2000) });
const loginCodeSchema = z.object({ code: z.string().min(1).max(500) });

// The Botsmith bot's @username, for the website's "Continue with Telegram" button
let builderUsername: string | null | undefined;
/** The Botsmith bot's @username (null when it is not set up), asked of Telegram once */
async function botUsername(): Promise<string | null> {
  const token = process.env.BUILDER_BOT_TOKEN;
  if (!token) return null;
  if (builderUsername === undefined) {
    try {
      builderUsername = (await getMe(token)).username ?? null;
    } catch {
      return null;
    }
  }
  return builderUsername;
}

const telegramSchema = z.object({ initData: z.string().min(1) });

// Compared against when an email has no account, so the response takes as long as a real check
const DUMMY_HASH = bcrypt.hashSync(Math.random().toString(36), 12);

const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/register', async (request, reply) => {
    const result = registerSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }
    const { email, password } = result.data;
    const weak = passwordProblem(password, email);
    if (weak) return reply.status(400).send({ error: weak });

    // A handful of sign-ups per address per hour stops scripted mass registration
    const limits = [LIMITS.registerIp(clientIp(request))];
    const wait = await blockedFor(fastify, limits);
    if (wait) return reply.status(429).send({ error: tooMany(wait) });
    await recordAttempt(fastify, limits);

    const existing = await fastify.prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    if (existing) {
      return reply.status(409).send({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await fastify.prisma.user.create({
      data: { email, passwordHash, termsAcceptedAt: new Date() },
    });

    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return reply.status(201).send({ token, user: { id: user.id, email: user.email, createdAt: user.createdAt } });
  });

  // Start building before signing up: a guest account with its own sign-in token
  fastify.post('/guest', async (request, reply) => {
    const limits = [LIMITS.guestIp(clientIp(request))];
    const wait = await blockedFor(fastify, limits);
    if (wait) return reply.status(429).send({ error: tooMany(wait) });
    await recordAttempt(fastify, limits);

    const user = await createGuest(fastify.prisma);
    const token = fastify.jwt.sign({ userId: user.id });
    return reply.status(201).send({ token, user: { id: user.id, email: null, isGuest: true, createdAt: user.createdAt } });
  });

  // After signing up or in: bring over what was built as a guest in this browser
  fastify.post('/adopt', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const body = adoptSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Validation error' });
    let guestId: string;
    try {
      guestId = fastify.jwt.verify<{ userId: string }>(body.data.guestToken).userId;
    } catch {
      return reply.status(400).send({ error: 'That draft is no longer available' });
    }
    const result = await adoptGuest(fastify.prisma, guestId, request.user.userId);
    if (!result.ok) {
      if (result.reason === 'limit') {
        return reply.status(409).send({ error: 'Your draft could not be added: your plan has no room for another bot. Delete one, or upgrade on your Account page, then sign in again.' });
      }
      return reply.status(404).send({ error: 'That draft is no longer available' });
    }
    forgetSession(guestId);
    return reply.send({ moved: result.moved });
  });

  fastify.post('/login', async (request, reply) => {
    const result = loginSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }
    const { email, password } = result.data;

    // Limit wrong passwords per email (guessing one account) and per address (trying many)
    const limits = [LIMITS.loginEmail(email), LIMITS.loginIp(clientIp(request))];
    const wait = await blockedFor(fastify, limits);
    if (wait) return reply.status(429).send({ error: tooMany(wait) });

    const user = await fastify.prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
    // Compare against a dummy hash when there's no account, so timing doesn't reveal which emails exist
    const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user?.passwordHash || !valid) {
      await recordAttempt(fastify, limits);
      return reply.status(401).send({ error: 'Invalid email or password' });
    }
    await clearAttempts(fastify, [limits[0]!]);

    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return reply.send({ token, user: { id: user.id, email: user.email, createdAt: user.createdAt } });
  });

  fastify.get('/me', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const user = await fastify.prisma.user.findUnique({
      where: { id: request.user.userId },
      select: {
        id: true,
        email: true,
        plan: true,
        telegramName: true,
        telegramId: true,
        passwordHash: true,
        isGuest: true,
        usageWarning: false,
        createdAt: true,
        updatedAt: true,
        _count: { select: { bots: true } },
      },
    });
    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }
    const { _count, passwordHash, telegramId, ...rest } = user;
    const [peopleCount, stars, aiAnswers] = await Promise.all([
      monthlyPeople(fastify, user.id),
      starsEarned(fastify, user.id),
      aiAnswersThisMonth(fastify, user.id),
    ]);
    return reply.send({
      user: {
        ...rest,
        hasPassword: !!passwordHash,
        viaTelegram: !!telegramId,
        planName: planInfo(user.plan).name,
        botCount: _count.bots,
        botLimit: botLimit(user.plan),
        // People who used any of your bots and Stars they earned in the last 30 days
        peopleCount,
        peopleLimit: planInfo(user.plan).peopleLimit,
        starsEarned: stars,
        // What the last 30 days would cost on your plan, and on Grow
        aiAnswers,
        bill: estimateBill(user.plan, peopleCount, stars, aiAnswers),
        growBill: estimateBill('GROW', peopleCount, stars, aiAnswers),
      },
    });
  });

  // Sign in from the Botsmith Mini App: Telegram signs the user's details, no password needed
  fastify.post('/telegram', async (request, reply) => {
    const body = telegramSchema.safeParse(request.body);
    const builderToken = process.env.BUILDER_BOT_TOKEN;
    if (!body.success || !builderToken) return reply.status(400).send({ error: 'Open Botsmith from Telegram to sign in' });
    const tgUser = verifyInitData(body.data.initData, builderToken);
    if (!tgUser) return reply.status(401).send({ error: 'Telegram sign-in expired. Close and reopen the app.' });

    const user = await upsertTelegramUser(fastify, tgUser);
    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return reply.send({ token, user: { id: user.id, email: user.email, createdAt: user.createdAt } });
  });

  // The website's "Continue with Telegram": the person taps the bot's link, the bot replies with a
  // link holding a short-lived code, and the website swaps that code for a sign-in
  fastify.get('/telegram/bot', async (_request, reply) => {
    // managed: the bot may create bots for people (Publish then offers "Create my bot in Telegram")
    const { managed } = await managerInfo();
    // ?why=1 also says what Telegram answered (field names only), for finding out why it is off
    const why = (_request.query as { why?: string }).why ? { why: { getMe: managerDiagnosis(), webhook: await webhookState(), lastManagedEvents: await lastManagedEvents(fastify.prisma).catch(() => null) } } : {};
    return reply.send({ username: await botUsername(), managed, ...why });
  });

  // "Connect Telegram" on the account page: a link into the Botsmith bot that carries a short-lived code for this
  // account. The bot asks the person to confirm before it attaches their Telegram.
  fastify.post('/telegram/link', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const user = await fastify.prisma.user.findUnique({ where: { id: request.user.userId }, select: { id: true, telegramId: true } });
    if (!user) return reply.status(404).send({ error: 'User not found' });
    if (user.telegramId) return reply.status(409).send({ error: 'A Telegram account is already connected' });
    const username = await botUsername();
    if (!username) return reply.status(503).send({ error: 'Connecting Telegram is not set up yet' });
    return reply.send({ url: `https://t.me/${username}?start=link_${makeLinkCode(user.id)}` });
  });

  // Take Telegram off the account again (not when Telegram is the only way in)
  fastify.delete('/telegram/link', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const result = await unlinkTelegram(fastify, request.user.userId);
    if (result.ok) return reply.send({ ok: true });
    const problem = {
      'not-found': [404, 'User not found'],
      'not-linked': [409, 'No Telegram account is connected'],
      'only-sign-in': [400, 'Telegram is the only way you sign in. Add an email and password first, or you could not get back in.'],
    } as const;
    const [status, error] = problem[result.reason];
    return reply.status(status).send({ error });
  });

  fastify.post('/telegram/code', async (request, reply) => {
    const body = loginCodeSchema.safeParse(request.body);
    const userId = body.success ? readLoginCode(body.data.code) : null;
    const user = userId ? await fastify.prisma.user.findUnique({ where: { id: userId } }) : null;
    if (!user) return reply.status(401).send({ error: 'This sign-in link has expired. Tap Continue with Telegram again.' });
    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return reply.send({ token, user: { id: user.id, email: user.email, createdAt: user.createdAt }, isNew: false });
  });

  // "Continue with Google": the browser sends Google's signed ID token and we ask Google to confirm it
  fastify.post('/google', async (request, reply) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const body = googleSchema.safeParse(request.body);
    if (!clientId) return reply.status(503).send({ error: 'Google sign-in is not set up yet' });
    if (!body.success) return reply.status(400).send({ error: 'Google sign-in failed. Please try again.' });

    const limits = [LIMITS.registerIp(clientIp(request))];
    const wait = await blockedFor(fastify, limits);
    if (wait) return reply.status(429).send({ error: tooMany(wait) });
    await recordAttempt(fastify, limits);

    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.data.credential)}`);
    const info = res.ok ? ((await res.json()) as { aud?: string; sub?: string; email?: string; email_verified?: string | boolean }) : null;
    if (!info || info.aud !== clientId || !info.sub || !info.email || String(info.email_verified) !== 'true') {
      return reply.status(401).send({ error: 'Google sign-in failed. Please try again.' });
    }
    const email = info.email.toLowerCase();

    let isNew = false;
    let user = await fastify.prisma.user.findUnique({ where: { googleId: info.sub } });
    if (!user) {
      // Same verified email as an existing account: link it instead of making a second one
      const sameEmail = await fastify.prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
      if (sameEmail) {
        user = await fastify.prisma.user.update({ where: { id: sameEmail.id }, data: { googleId: info.sub } });
      } else {
        user = await fastify.prisma.user.create({ data: { email, googleId: info.sub, termsAcceptedAt: new Date() } });
        isNew = true;
      }
    }
    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return reply.send({ token, isNew, user: { id: user.id, email: user.email, createdAt: user.createdAt } });
  });

  fastify.post('/password', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const result = passwordSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }
    const user = await fastify.prisma.user.findUnique({ where: { id: request.user.userId } });
    if (!user) return reply.status(404).send({ error: 'User not found' });
    const weak = passwordProblem(result.data.newPassword, result.data.email ?? user.email);
    if (weak) return reply.status(400).send({ error: weak });
    const limits = [LIMITS.password(user.id)];
    const wait = await blockedFor(fastify, limits);
    if (wait) return reply.status(429).send({ error: tooMany(wait) });
    if (user.passwordHash && !(await bcrypt.compare(result.data.currentPassword ?? '', user.passwordHash))) {
      await recordAttempt(fastify, limits);
      return reply.status(400).send({ error: 'Your current password is not right' });
    }
    const email = result.data.email?.toLowerCase();
    if (!user.email && !email) {
      return reply.status(400).send({ error: 'Add an email so you can sign in on the website' });
    }
    if (email && !user.email && (await fastify.prisma.user.findUnique({ where: { email } }))) {
      return reply.status(409).send({ error: 'That email already has a Botsmith account' });
    }
    await fastify.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await bcrypt.hash(result.data.newPassword, 12),
        ...(email && !user.email ? { email } : {}),
      },
    });
    // A changed password ends every other sign-in; this one carries on with a fresh token
    await revokeSessions(fastify, user.id);
    const token = fastify.jwt.sign({ userId: user.id, email: email && !user.email ? email : user.email });
    return reply.send({ ok: true, token });
  });

  // "Sign out everywhere": ends all sign-ins, including stolen ones, and keeps this device signed in
  fastify.post('/logout-all', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    await revokeSessions(fastify, request.user.userId);
    return reply.send({ ok: true, token: fastify.jwt.sign({ userId: request.user.userId, email: request.user.email }) });
  });

  // Deletes the account and all its bots (bots are paused in Telegram first)
  fastify.delete('/account', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const result = deleteSchema.safeParse(request.body);
    if (!result.success) return reply.status(400).send({ error: 'Enter your password to confirm' });
    const user = await fastify.prisma.user.findUnique({ where: { id: request.user.userId }, include: { bots: true } });
    if (!user) return reply.status(404).send({ error: 'User not found' });
    if (user.passwordHash) {
      const limits = [LIMITS.password(user.id)];
      const wait = await blockedFor(fastify, limits);
      if (wait) return reply.status(429).send({ error: tooMany(wait) });
      if (!(await bcrypt.compare(result.data.password ?? '', user.passwordHash))) {
        await recordAttempt(fastify, limits);
        return reply.status(400).send({ error: 'Your password is not right' });
      }
    } else if (result.data.confirm !== 'DELETE') {
      return reply.status(400).send({ error: 'Type DELETE to confirm' });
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
