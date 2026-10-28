import { buildServer } from '../../src/server';
import { runDueJobs } from '../../src/lib/scheduler';
import { flushReports } from '../../src/lib/errorReports';

// Netlify runs this every minute (see netlify.toml): follow-ups after Wait blocks,
// scheduled and repeating broadcasts. Scheduled functions may run up to 30 seconds.
const app = buildServer();

export const handler = async () => {
  const fastify = await app;
  await fastify.ready();
  try {
    const result = await runDueJobs(fastify, 20_000);
    fastify.log.info(result, 'Scheduler run');
    return { statusCode: 200, body: JSON.stringify(result) };
  } catch (err) {
    fastify.log.error({ err }, 'Scheduler run failed');
    throw err;
  } finally {
    await flushReports();
  }
};
