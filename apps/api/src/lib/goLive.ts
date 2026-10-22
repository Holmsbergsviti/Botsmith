import type { FastifyInstance } from 'fastify';
import type { Bot } from '@hob/db';
import { commandMenu } from '@hob/flow';
import { activateBot, connectToken } from './botService.js';
import { loadPublishedFlow } from './runtime.js';
import { loadPublishedApp, miniAppUrl } from './app.js';
import { RESET_PARTS, resetData } from './resetData.js';
import { setMenuButtonWebApp, setMyCommands } from './telegram.js';
import { syncProfile } from './botProfile.js';

/**
 * Turns a practice bot into a live one: connects the Telegram bot token, optionally drops what testing collected,
 * switches the bot on, and puts what was published while practising into Telegram (the "/" menu and the Mini App button).
 * Shared by pasting a token and by a bot created through Managed Bots.
 */
export async function goLive(fastify: FastifyInstance, bot: Bot, token: string, startFresh: boolean): Promise<Bot> {
  let connected = await connectToken(fastify, bot, token);
  // Going live for real: drop what the practice run collected, if the owner chose to
  if (startFresh) await resetData(fastify, bot.id, [...RESET_PARTS]);
  connected = await activateBot(fastify, connected);
  const flow = await loadPublishedFlow(fastify, connected.id);
  if (flow) await setMyCommands(token, commandMenu(flow)).catch((err) => fastify.log.warn({ err }, 'setMyCommands failed'));
  const app = await loadPublishedApp(fastify, connected.id);
  const url = miniAppUrl(connected.id);
  if (app && url?.startsWith('https://')) {
    await setMenuButtonWebApp(token, app.buttonText, url).catch((err) => fastify.log.warn({ err }, 'setChatMenuButton failed'));
  }
  // The start screen, profile texts and picture chosen while it was a draft
  const problems = await syncProfile(token, {
    ...(connected.description ? { description: connected.description } : null),
    ...(connected.shortDescription ? { shortDescription: connected.shortDescription } : null),
    ...(connected.avatarUrl ? { photoUrl: connected.avatarUrl } : null),
  });
  if (problems.length) fastify.log.warn({ problems }, 'Bot profile texts were not set');
  return connected;
}
