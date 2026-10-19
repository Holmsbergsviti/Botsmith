import type { FastifyInstance } from 'fastify';
import { USAGE_WARNINGS, formatPeople, planForPeople } from '@hob/flow';
import { decryptToken } from './crypto.js';
import { monthlyPeople, planInfo } from './plans.js';
import { notifyOwner } from './runtime.js';

// Tells owners in Telegram when their bots reach 80% and 100% of the plan's
// monthly people, once per level per month.

const accountUrl = () => {
  const base = process.env.WEB_URL ?? process.env.API_URL;
  return base ? `${base.replace(/\/$/, '')}/account#plan` : '';
};

export async function checkUsageWarnings(fastify: FastifyInstance, now = new Date()): Promise<number> {
  const month = now.toISOString().slice(0, 7);
  const owners = await fastify.prisma.user.findMany({
    where: { bots: { some: { isActive: true } } },
    select: {
      id: true,
      plan: true,
      telegramId: true,
      usageWarning: true,
      bots: { where: { isActive: true }, take: 1, select: { token: true, name: true, adminChatId: true } },
    },
  });
  let sent = 0;
  for (const owner of owners) {
    const plan = planInfo(owner.plan);
    const people = await monthlyPeople(fastify, owner.id);
    const level = [...USAGE_WARNINGS].reverse().find((share) => people >= plan.people * share);
    if (!level) continue;
    const percent = Math.round(level * 100);
    // Already told about this level (or a higher one) this month
    const [warnedMonth, warnedPercent] = (owner.usageWarning ?? '').split(':');
    if (warnedMonth === month && Number(warnedPercent) >= percent) continue;
    const key = `${month}:${percent}`;

    const bot = owner.bots[0];
    if (!bot) continue;
    const next = planForPeople(people + 1);
    const text =
      level >= 1
        ? `Your bots reached ${formatPeople(plan.people)} people this month, the limit of the ${plan.name} plan.`
        : `Your bots have reached ${formatPeople(people)} of the ${formatPeople(plan.people)} people in the ${plan.name} plan this month.`;
    const suggestion = next && next.id !== plan.id ? ` ${next.name} covers up to ${formatPeople(next.people)} for $${next.price} a month.` : '';
    await notifyOwner(
      { token: decryptToken(bot.token), adminChatId: bot.adminChatId, ownerTelegramId: owner.telegramId },
      `${text}${suggestion}\n${accountUrl()}`.trim(),
    ).catch((err) => fastify.log.warn({ err, userId: owner.id }, 'Usage warning failed'));
    await fastify.prisma.user.update({ where: { id: owner.id }, data: { usageWarning: key } });
    sent++;
  }
  return sent;
}
