import crypto from 'crypto';
import { buildEnvelope, parseDsn, reportLimiter, type ErrorReportInput } from '@hob/flow';

// Sends errors to Sentry (or GlitchTip) when SENTRY_DSN is set, so a broken bot is noticed before a
// customer writes in. Every log line at "error" level is reported (see the logger hook in server.ts),
// which covers failed requests, webhook handler errors and scheduler failures. Off without a DSN.

const pending = new Set<Promise<void>>();
const allow = reportLimiter(30);

export const errorReportsEnabled = () => !!parseDsn(process.env.SENTRY_DSN);

export function reportError(input: Omit<ErrorReportInput, 'platform' | 'environment' | 'release'>): void {
  const dsn = process.env.SENTRY_DSN;
  const target = parseDsn(dsn);
  if (!dsn || !target) return;
  const key = `${input.message ?? ''}|${input.error instanceof Error ? input.error.message : String(input.error ?? '')}`;
  if (!allow(key, Date.now())) return;
  const body = buildEnvelope(
    dsn,
    {
      ...input,
      platform: 'node',
      environment: process.env.CONTEXT ?? process.env.NODE_ENV ?? 'production',
      // Netlify sets COMMIT_REF during builds and in functions
      release: process.env.COMMIT_REF,
    },
    crypto.randomBytes(16).toString('hex'),
    Date.now(),
  );
  const send = fetch(target.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-sentry-envelope' },
    body,
    signal: AbortSignal.timeout(3_000),
  })
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => pending.delete(send));
  pending.add(send);
}

/** Waits for reports still being sent. Serverless handlers call it before returning, or the function may freeze mid-send. */
export async function flushReports(): Promise<void> {
  if (pending.size) await Promise.all([...pending]);
}

/** Turns the arguments of a pino log call into a report: pino accepts (obj, msg), (err, msg) or (msg). */
export function reportFromLog(args: unknown[]): Omit<ErrorReportInput, 'platform'> {
  const [first, second] = args;
  const message = typeof first === 'string' ? first : typeof second === 'string' ? second : undefined;
  let error: unknown;
  let url: string | undefined;
  if (first instanceof Error) error = first;
  else if (first && typeof first === 'object') {
    const obj = first as { err?: unknown; error?: unknown; req?: { url?: string } };
    error = obj.err ?? obj.error;
    url = obj.req?.url;
  }
  return { error, message, url };
}
