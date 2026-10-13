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
import statsRoutes from './routes/stats.js';
import templateRoutes from './routes/templates.js';
import webhookRoutes from './routes/webhook.js';

export async function buildServer() {
  const fastify = Fastify({
    logger: {
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    },
  });

  // Plugins
  await fastify.register(cors, {
    origin: true,
    credentials: true,
  });

  await fastify.register(jwt, {
    secret: process.env.JWT_SECRET ?? 'dev_secret_change_me',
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
      await api.register(templateRoutes, { prefix: '/templates' });
      // Also expose apply-template under bots
      await api.register(
        async (botsApi) => {
          await botsApi.register(templateRoutes, { prefix: '' });
        },
        { prefix: '/bots' },
      );
    },
    { prefix: '/api' },
  );

  // Webhook route (no /api prefix — Telegram calls this directly)
  await fastify.register(webhookRoutes, { prefix: '/webhook' });

  // Health check
  fastify.get('/health', async () => ({ status: 'ok' }));

  return fastify;
}
