// Error reports to Sentry (or any Sentry-compatible service such as GlitchTip), without the SDK:
// the API and the dashboard each build one "envelope" per error and POST it. Pure functions here;
// the callers do the sending. Docs: https://develop.sentry.dev/sdk/data-model/envelopes/

export interface ParsedDsn {
  /** Where envelopes are posted, with the public key in the query so browsers can send without extra headers */
  url: string;
  publicKey: string;
}

/** https://<key>@<host>/<project> → the envelope URL, or null for a missing or malformed DSN. */
export function parseDsn(dsn: string | undefined | null): ParsedDsn | null {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const project = u.pathname.replace(/^\/+|\/+$/g, '');
    const parts = project.split('/');
    const projectId = parts.pop();
    if (!u.username || !projectId || !/^\d+$/.test(projectId)) return null;
    const prefix = parts.length ? `/${parts.join('/')}` : '';
    const url = `${u.protocol}//${u.host}${prefix}/api/${projectId}/envelope/?sentry_version=7&sentry_key=${encodeURIComponent(u.username)}&sentry_client=botsmith%2F1.0`;
    return { url, publicKey: u.username };
  } catch {
    return null;
  }
}

export interface StackFrame {
  filename?: string;
  function?: string;
  lineno?: number;
  colno?: number;
  in_app?: boolean;
}

const V8_FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/;
const FIREFOX_FRAME = /^\s*(.*?)@(.+?):(\d+):(\d+)\s*$/;

/** Stack frames oldest first, as Sentry wants them. Lines that aren't frames are skipped. */
export function parseStack(stack: string | undefined, maxFrames = 50): StackFrame[] {
  if (!stack) return [];
  const frames: StackFrame[] = [];
  for (const line of stack.split('\n')) {
    const m = V8_FRAME.exec(line) ?? FIREFOX_FRAME.exec(line);
    if (!m) continue;
    const filename = m[2]!;
    frames.push({
      function: m[1] || '?',
      filename,
      lineno: Number(m[3]),
      colno: Number(m[4]),
      in_app: !/node_modules|^node:|^internal\//.test(filename),
    });
    if (frames.length >= maxFrames) break;
  }
  return frames.reverse();
}

export interface ErrorReportInput {
  error?: unknown;
  /** What was happening, e.g. the log message "Webhook handler error" */
  message?: string;
  platform: 'node' | 'javascript';
  environment?: string;
  release?: string;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
  /** The page or request path, without query strings (they can hold codes and tokens) */
  url?: string;
}

/** The envelope body for one error. eventId is 32 hex characters; now is in milliseconds. */
export function buildEnvelope(dsn: string, input: ErrorReportInput, eventId: string, now: number): string {
  const err = input.error instanceof Error ? input.error : undefined;
  const value = err?.message ?? (input.error !== undefined ? String(input.error) : input.message ?? 'Unknown error');
  const event: Record<string, unknown> = {
    event_id: eventId,
    timestamp: now / 1000,
    platform: input.platform,
    level: 'error',
    environment: input.environment ?? 'production',
    release: input.release,
    tags: input.tags,
    extra: input.extra,
    message: input.message && input.message !== value ? { formatted: input.message } : undefined,
    exception: {
      values: [
        {
          type: err?.name ?? 'Error',
          value: value.slice(0, 2000),
          stacktrace: err?.stack ? { frames: parseStack(err.stack) } : undefined,
        },
      ],
    },
    request: input.url ? { url: input.url.split('?')[0] } : undefined,
  };
  const header = { event_id: eventId, sent_at: new Date(now).toISOString(), dsn };
  return `${JSON.stringify(header)}\n${JSON.stringify({ type: 'event' })}\n${JSON.stringify(event)}\n`;
}

/**
 * Keeps a burst of the same error from flooding the service: at most `perMinute` reports a minute,
 * and one per distinct message a minute.
 */
export function reportLimiter(perMinute = 20) {
  let windowStart = 0;
  let count = 0;
  const seen = new Set<string>();
  return (key: string, now: number): boolean => {
    if (now - windowStart >= 60_000) {
      windowStart = now;
      count = 0;
      seen.clear();
    }
    if (count >= perMinute || seen.has(key)) return false;
    count++;
    seen.add(key);
    return true;
  };
}
