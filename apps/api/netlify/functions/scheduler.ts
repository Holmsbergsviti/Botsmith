import { buildServer } from '../../src/server';
import { runDueJobs } from '../../src/lib/scheduler';

// Netlify runs this every minute (see netlify.toml): follow-ups after Wait blocks,
// scheduled and repeating broadcasts. Scheduled functions may run up to 30 seconds.
const app = buildServer();

export const handler = async () => {
  const fastify = await app;
  await fastify.ready();
  const result = await runDueJobs(fastify, 20_000);
  fastify.log.info(result, 'Scheduler run');
  return { statusCode: 200, body: JSON.stringify(result) };
};
