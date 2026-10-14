import awsLambdaFastify from '@fastify/aws-lambda';
import { buildServer } from '../../src/server';

// One function serves the whole API: /api/* and the Telegram /webhook/* routes
// are rewritten here by netlify.toml. The Fastify instance is reused while the
// function stays warm.
const proxy = buildServer().then((app) => awsLambdaFastify(app));

export const handler = async (event: unknown, context: unknown) => {
  const run = await proxy;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return run(event as any, context as any);
};
