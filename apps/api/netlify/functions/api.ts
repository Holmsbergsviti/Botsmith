import awsLambdaFastify from '@fastify/aws-lambda';
import { buildServer } from '../../src/server';
import { flushReports } from '../../src/lib/errorReports';

// One function serves the whole API: /api/* and the Telegram /webhook/* routes
// are rewritten here by netlify.toml. The Fastify instance is reused while the
// function stays warm.
const proxy = buildServer().then((app) => awsLambdaFastify(app));

export const handler = async (event: unknown, context: unknown) => {
  const run = await proxy;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return await run(event as any, context as any);
  } finally {
    // Error reports still on their way, before the function is frozen
    await flushReports();
  }
};
