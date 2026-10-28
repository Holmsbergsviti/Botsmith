import type { FastifyInstance } from 'fastify';
import { decryptToken } from './crypto.js';
import { loadPublishedFlow, referralVars, runFlow } from './runtime.js';
import { sendBroadcastBatch, startDueBroadcasts } from './broadcasting.js';
import { publishDuePosts } from './channels.js';
import { captchaTimeout } from './groups.js';
import { endDueGiveaways } from './giveaways.js';
import { expireMemberships } from './memberships.js';
import { checkUsageWarnings } from './usage.js';
import { reportUsage } from './billing.js';
import { pruneAttempts } from './throttle.js';
import { pruneUpdates } from './updates.js';
import { pauseIdleBots } from './idle.js';
import { checkBotKeys } from './notices.js';
import { deleteStaleGuests } from './guests.js';
import { pruneManagedEvents } from './managedBots.js';
import { setupBuilderBot } from '../routes/builderBot.js';

// Runs work that is due: conversations continuing after a Wait block, scheduled
// channel posts, giveaway draws, ended memberships, scheduled and repeating broadcasts, and broadcasts nobody is
// sending from the dashboard.
// Called every minute (Netlify scheduled function, or a timer when self-hosted).

const MAX_ATTEMPTS = 3;
// A dashboard tab sending a broadcast touches it every few seconds; leave those alone
const DASHBOARD_GRACE_MS = 30_000;

export async function runDueJobs(fastify: FastifyInstance, budgetMs = 20_000): Promise<{ resumed: number; posted: number; batches: number }> {
  const deadline = Date.now() + budgetMs;
  const now = new Date();
  let resumed = 0;
  let batches = 0;

  // 1. Due jobs: conversations waiting on a Wait block, group captchas that timed out
  const jobs = await fastify.prisma.scheduledJob.findMany({
    where: { status: 'PENDING', runAt: { lte: now } },
    orderBy: { runAt: 'asc' },
    take: 100,
  });
  for (const job of jobs) {
    if (Date.now() > deadline) break;
    // Claim the job so a parallel run doesn't do it twice
    const claimed = await fastify.prisma.scheduledJob.updateMany({
      where: { id: job.id, status: 'PENDING' },
      data: { status: 'RUNNING', attempts: { increment: 1 } },
    });
    if (!claimed.count) continue;
    try {
      if (job.kind === 'CAPTCHA_TIMEOUT') {
        const bot = await fastify.prisma.bot.findUnique({ where: { id: job.botId } });
        if (bot) await captchaTimeout(fastify, bot.id, decryptToken(bot.token), job.payload as { chatId: string; userId: number; messageId: number });
      } else {
        await resumeConversation(fastify, job.botId, job.botUserId!, job.nodeId!);
      }
      await fastify.prisma.scheduledJob.update({ where: { id: job.id }, data: { status: 'DONE' } });
      resumed++;
    } catch (err) {
      fastify.log.error({ err, jobId: job.id }, 'Scheduled job failed');
      const failedForGood = job.attempts + 1 >= MAX_ATTEMPTS;
      await fastify.prisma.scheduledJob.update({
        where: { id: job.id },
        data: {
          status: failedForGood ? 'FAILED' : 'PENDING',
          lastError: err instanceof Error ? err.message.slice(0, 500) : 'Unknown error',
          // Try again in a few minutes
          runAt: new Date(Date.now() + 5 * 60_000),
        },
      });
    }
  }

  // 2. Scheduled channel posts and giveaways that have ended
  const posted = await publishDuePosts(fastify, now, deadline);
  await endDueGiveaways(fastify, now, deadline);
  await expireMemberships(fastify, now, deadline);
  // Once an hour: warn owners nearing their plan's monthly people
  if (now.getUTCMinutes() === 0) await pruneAttempts(fastify).catch(() => undefined);
  if (now.getUTCMinutes() === 0) await pruneUpdates(fastify.prisma, now.getTime()).catch(() => undefined);
  if (now.getUTCMinutes() === 0) await checkUsageWarnings(fastify, now).catch((err) => fastify.log.warn({ err }, 'Usage check failed'));
  // Once an hour: report each billed owner's period-to-date amount to Lemon Squeezy
  // The Botsmith bot's webhook (and the updates it asks for) set again every ten minutes, and waited for: on a
  // serverless function the setup at start-up can be cut short when the function is put to sleep
  if (now.getUTCMinutes() % 10 === 0) await setupBuilderBot(fastify).catch((err) => fastify.log.warn({ err }, 'Builder bot setup failed'));
  if (now.getUTCMinutes() === 5) await pruneManagedEvents(fastify.prisma, now.getTime()).catch(() => undefined);
  if (now.getUTCMinutes() === 5) await deleteStaleGuests(fastify.prisma, now.getTime()).catch((err) => fastify.log.warn({ err }, 'Guest cleanup failed'));
  if (now.getUTCMinutes() === 15) await pauseIdleBots(fastify, now).catch((err) => fastify.log.warn({ err }, 'Idle check failed'));
  if (now.getUTCMinutes() === 45) await checkBotKeys(fastify).catch((err) => fastify.log.warn({ err }, 'Key check failed'));
  if (now.getUTCMinutes() === 30) await reportUsage(fastify).catch((err) => fastify.log.warn({ err }, 'Usage report failed'));

  // 3. Broadcasts: start scheduled ones, then keep sending batches while time allows
  await startDueBroadcasts(fastify, now);
  while (Date.now() < deadline) {
    const next = await fastify.prisma.broadcast.findFirst({
      where: { status: 'SENDING', updatedAt: { lt: new Date(Date.now() - DASHBOARD_GRACE_MS) } },
      orderBy: { updatedAt: 'asc' },
    });
    if (!next) break;
    await sendBroadcastBatch(fastify, next);
    batches++;
  }

  return { resumed, posted, batches };
}

async function resumeConversation(fastify: FastifyInstance, botId: string, botUserId: string, nodeId: string) {
  const bot = await fastify.prisma.bot.findUnique({ where: { id: botId }, include: { user: { select: { telegramId: true } } } });
  if (!bot?.isActive) return;
  const flow = await loadPublishedFlow(fastify, bot.id);
  const botUser = await fastify.prisma.botUser.findUnique({ where: { id: botUserId } });
  if (!flow || !botUser || botUser.blocked) return;

  await runFlow(
    fastify,
    flow,
    {
      botId: bot.id,
      botName: bot.name,
      token: decryptToken(bot.token),
      // Private chats share the person's Telegram id
      chatId: Number(botUser.telegramUserId),
      botUserId: botUser.id,
      adminChatId: bot.adminChatId,
      ownerTelegramId: bot.user.telegramId,
      tags: botUser.tags,
      profile: {
        first_name: botUser.firstName ?? '',
        last_name: botUser.lastName ?? '',
        username: botUser.username ?? '',
        tags: botUser.tags.join(','),
        ...(await referralVars(fastify, bot.username, botUser)),
      },
    },
    { kind: 'resume', nodeId },
  );
}
