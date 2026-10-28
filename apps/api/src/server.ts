import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';

import dbPlugin from './plugins/db.js';
import authPlugin from './plugins/auth.js';

import authRoutes from './routes/auth.js';
import botRoutes from './routes/bots.js';
import commandRoutes from './routes/commands.js';
import flowRoutes from './routes/flows.js';
import { appRoutes, publicAppRoutes } from './routes/apps.js';
import inboxRoutes from './routes/inbox.js';
import waitlistRoutes from './routes/waitlist.js';
import channelRoutes, { clickRoutes } from './routes/channels.js';
import groupRoutes from './routes/groups.js';
import growthRoutes from './routes/growth.js';
import aiRoutes from './routes/ai.js';
import membershipRoutes from './routes/memberships.js';
import analyticsRoutes from './routes/analytics.js';
import inlineRoutes from './routes/inline.js';
import billingRoutes from './routes/billing.js';
import notificationRoutes from './routes/notifications.js';
import broadcastRoutes from './routes/broadcasts.js';
import statsRoutes from './routes/stats.js';
import templateRoutes, { applyTemplateRoutes } from './routes/templates.js';
import webhookRoutes from './routes/webhook.js';
import uploadRoutes from './routes/uploads.js';
import builderBotRoutes, { setupBuilderBot } from './routes/builderBot.js';
import { backfillTelegramBotIds } from './lib/botService.js';
import { isAllowedOrigin } from './lib/cors.js';
import { reportError, reportFromLog } from './lib/errorReports.js';

// Anyone who knows the signing secret can log in as any user, so never fall
// back to a guessable one outside local development.
function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    return 'dev_secret_change_me';
  }
  throw new Error('JWT_SECRET environment variable is not set');
}

export async function buildServer() {
  const secret = jwtSecret();
  const fastify = Fastify({
    // On Netlify the function may see its own path (/.netlify/functions/api/...)
    rewriteUrl: (req) => (req.url ?? '/').replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '') || '/',
    logger: {
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
      // Never write credentials into the logs
      redact: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-telegram-bot-api-secret-token"]'],
      // Every error-level line also goes to Sentry when SENTRY_DSN is set (lib/errorReports.ts)
      hooks: {
        logMethod(args, method, level) {
          if (level >= 50) reportError(reportFromLog(args));
          return method.apply(this, args);
        },
      },
    },
  });

  // Browsers must not guess content types or keep signed-in API answers; Referer would leak our URLs
  fastify.addHook('onSend', async (request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'no-referrer');
    if (request.url.startsWith('/api/') && !request.url.startsWith('/api/public/')) reply.header('Cache-Control', 'no-store');
  });

  const encryptionKey = process.env.ENCRYPTION_KEY ?? '';
  if (encryptionKey.length < 32) fastify.log.warn('ENCRYPTION_KEY is shorter than 32 characters; use a long random value (openssl rand -hex 32)');

  // Plugins
  await fastify.register(cors, {
    // Only our own site (and its previews) may call the API from a browser
    origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
    credentials: true,
    // @fastify/cors 10+ only allows GET, HEAD and POST unless told otherwise
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  await fastify.register(jwt, {
    secret,
    // Sign-ins last 30 days, so a leaked token doesn't work forever
    sign: { expiresIn: '30d' },
  });

  await fastify.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  });

  await fastify.register(dbPlugin);
  await fastify.register(authPlugin);

  // API routes (under /api prefix)
  await fastify.register(
    async (api) => {
      await api.register(authRoutes, { prefix: '/auth' });
      await api.register(botRoutes, { prefix: '/bots' });
      await api.register(commandRoutes, { prefix: '/bots/:id/commands' });
      await api.register(statsRoutes, { prefix: '/bots' });
      await api.register(flowRoutes, { prefix: '/bots/:id' });
      await api.register(appRoutes, { prefix: '/bots/:id' });
      await api.register(inboxRoutes, { prefix: '/bots/:id' });
      await api.register(waitlistRoutes, { prefix: '/waitlist' });
      await api.register(channelRoutes, { prefix: '/bots/:id' });
      await api.register(groupRoutes, { prefix: '/bots/:id' });
      await api.register(growthRoutes, { prefix: '/bots/:id' });
      await api.register(aiRoutes, { prefix: '/bots/:id' });
      await api.register(membershipRoutes, { prefix: '/bots/:id' });
      await api.register(analyticsRoutes, { prefix: '/bots/:id' });
      await api.register(inlineRoutes, { prefix: '/bots/:id' });
      await api.register(billingRoutes, { prefix: '/billing' });
      await api.register(notificationRoutes, { prefix: '/notifications' });
      await api.register(broadcastRoutes, { prefix: '/bots/:id' });
      await api.register(publicAppRoutes, { prefix: '/public/apps/:botId' });
      await api.register(uploadRoutes, { prefix: '/uploads' });
      await api.register(templateRoutes, { prefix: '/templates' });
      await api.register(applyTemplateRoutes, { prefix: '/bots' });
    },
    { prefix: '/api' },
  );

  // Webhook route (no /api prefix — Telegram calls this directly)
  // Link-button clicks on channel posts (counted, then redirected)
  await fastify.register(clickRoutes, { prefix: '/r' });

  // The Botsmith bot's own webhook (static path, so it wins over /webhook/:botId)
  await fastify.register(builderBotRoutes, { prefix: '/webhook/builder' });
  await fastify.register(webhookRoutes, { prefix: '/webhook' });

  // Keep the Botsmith bot's webhook, commands and menu button in place (no-op without BUILDER_BOT_TOKEN)
  fastify.addHook('onReady', async () => {
    void setupBuilderBot(fastify);
    // Bots added before bots were shared get their Telegram id (cheap once done)
    void backfillTelegramBotIds(fastify).catch((err) => fastify.log.warn({ err }, 'Bot id backfill failed'));
  });

  // Health check
  fastify.get('/health', async () => ({ status: 'ok' }));

  return fastify;
}
