import { buildServer } from './server.js';
import { runDueJobs } from './lib/scheduler.js';

const SCHEDULER_INTERVAL_MS = Number(process.env.SCHEDULER_INTERVAL_MS ?? 60_000);

const PORT = parseInt(process.env.PORT ?? '3001', 10);
const HOST = '0.0.0.0';

async function main() {
  const server = await buildServer();
  // Errors nothing caught still get logged, and so reported when SENTRY_DSN is set
  process.on('unhandledRejection', (reason) => server.log.error({ err: reason }, 'Unhandled rejection'));

  try {
    await server.listen({ port: PORT, host: HOST });
    console.log(`🚀 API server running on http://${HOST}:${PORT}`);

    // Self-hosted: run scheduled work every minute (on Netlify a scheduled function does this)
    setInterval(() => {
      runDueJobs(server).catch((err) => server.log.error({ err }, 'Scheduler run failed'));
    }, SCHEDULER_INTERVAL_MS);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

main();
