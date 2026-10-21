import type { FastifyInstance } from 'fastify';
import { USAGE_WARNINGS, estimateBill, formatPeople, formatUsd } from '@hob/flow';
import { decryptToken } from './crypto.js';
import { monthlyPeople, planInfo } from './plans.js';
import { notifyOwner } from './runtime.js';
import { addNotice } from './notices.js';

// Tells Free owners in Telegram when their bots reach 80% and 100% of the plan's
// monthly people, once per level per month. Grow has no limit, so no warnings.

const accountUrl = () => {
  const base = process.env.WEB_URL ?? process.env.API_URL;
  return base ? `${base.replace(/\/$/, '')}/account#plan` : '';
};

export async function checkUsageWarnings(fastify: FastifyInstance, now = new Date()): Promise<number> {
  const month = now.toISOString().slice(0, 7);
  const owners = await fastify.prisma.user.findMany({
    where: { plan: 'FREE', bots: { some: { isActive: true } } },
    select: {
      id: true,
      plan: true,
      telegramId: true,
      usageWarning: true,
      bots: { where: { isActive: true }, take: 1, select: { token: true, adminChatId: true } },
    },
  });
  let sent = 0;
  for (const owner of owners) {
    const limit = planInfo(owner.plan).peopleLimit;
    if (limit === null) continue;
    const people = await monthlyPeople(fastify, owner.id);
    const level = [...USAGE_WARNINGS].reverse().find((share) => people >= limit * share);
    if (!level) continue;
    const percent = Math.round(level * 100);
    // Already told about this level (or a higher one) this month
    const [warnedMonth, warnedPercent] = (owner.usageWarning ?? '').split(':');
    if (warnedMonth === month && Number(warnedPercent) >= percent) continue;

    // Also in the account inbox. It only tells: Botsmith never changes the plan by itself
    await addNotice(fastify, owner.id, {
      kind: level >= 1 ? 'usage_limit' : 'usage_warning',
      data: { percent, people, limit },
      link: '/account#plan',
      dedupeKey: `usage:${month}:${percent}`,
    });

    const bot = owner.bots[0];
    if (!bot) continue;
    const grow = estimateBill('GROW', Math.max(people, limit + 1));
    const text =
      level >= 1
        ? `Your bots reached ${formatPeople(limit)} people this month, the limit of the Free plan.`
        : `Your bots have reached ${formatPeople(people)} of the ${formatPeople(limit)} people in the Free plan this month.`;
    await notifyOwner(
      { token: decryptToken(bot.token), adminChatId: bot.adminChatId, ownerTelegramId: owner.telegramId },
      `${text} Grow has no limit and would cost about ${formatUsd(grow.usage)} a month for your audience.\n${accountUrl()}`.trim(),
    ).catch((err) => fastify.log.warn({ err, userId: owner.id }, 'Usage warning failed'));
    await fastify.prisma.user.update({ where: { id: owner.id }, data: { usageWarning: `${month}:${percent}` } });
    sent++;
  }
  return sent;
}
