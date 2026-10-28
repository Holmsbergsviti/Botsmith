import { describe, expect, it } from 'vitest';
import { buildEnvelope, parseDsn, parseStack, reportLimiter } from './errorReport';

describe('parseDsn', () => {
  it('turns a DSN into the envelope address', () => {
    expect(parseDsn('https://abc123@o1.ingest.sentry.io/4507')).toEqual({
      url: 'https://o1.ingest.sentry.io/api/4507/envelope/?sentry_version=7&sentry_key=abc123&sentry_client=botsmith%2F1.0',
      publicKey: 'abc123',
    });
  });

  it('keeps a path prefix (self-hosted services)', () => {
    expect(parseDsn('https://k@errors.example.com/glitchtip/12')?.url).toMatch(/^https:\/\/errors\.example\.com\/glitchtip\/api\/12\/envelope\//);
  });

  it('is off for missing or malformed DSNs', () => {
    expect(parseDsn(undefined)).toBeNull();
    expect(parseDsn('')).toBeNull();
    expect(parseDsn('not a url')).toBeNull();
    expect(parseDsn('https://o1.ingest.sentry.io/4507')).toBeNull();
    expect(parseDsn('https://k@o1.ingest.sentry.io/project')).toBeNull();
  });
});

describe('parseStack', () => {
  it('reads Node and Chrome frames, oldest first, and marks library code', () => {
    const stack = [
      'TypeError: boom',
      '    at handle (/var/task/apps/api/src/routes/webhook.ts:120:15)',
      '    at /var/task/node_modules/fastify/lib/route.js:44:9',
      '    at process.processTicksAndRejections (node:internal/process/task_queues:95:5)',
    ].join('\n');
    const frames = parseStack(stack);
    expect(frames.map((f) => f.function)).toEqual(['process.processTicksAndRejections', '?', 'handle']);
    expect(frames[2]).toEqual({ function: 'handle', filename: '/var/task/apps/api/src/routes/webhook.ts', lineno: 120, colno: 15, in_app: true });
    expect(frames[1]!.in_app).toBe(false);
    expect(frames[0]!.in_app).toBe(false);
  });

  it('reads Firefox and Safari frames', () => {
    expect(parseStack('save@https://site/assets/index.js:3:1200\n@https://site/assets/index.js:1:10')).toEqual([
      { function: '?', filename: 'https://site/assets/index.js', lineno: 1, colno: 10, in_app: true },
      { function: 'save', filename: 'https://site/assets/index.js', lineno: 3, colno: 1200, in_app: true },
    ]);
  });
});

describe('buildEnvelope', () => {
  const DSN = 'https://k@o1.ingest.sentry.io/1';

  it('holds a header, an item header and the event', () => {
    const err = new TypeError('Cannot read x');
    const lines = buildEnvelope(DSN, { error: err, message: 'Webhook handler error', platform: 'node', release: 'abc', url: '/webhook/b1?secret=1' }, 'e'.repeat(32), 1_800_000_000_000).trim().split('\n');
    expect(lines).toHaveLength(3);
    expect(JSON.parse(lines[0]!)).toEqual({ event_id: 'e'.repeat(32), sent_at: new Date(1_800_000_000_000).toISOString(), dsn: DSN });
    expect(JSON.parse(lines[1]!)).toEqual({ type: 'event' });
    const event = JSON.parse(lines[2]!);
    expect(event.exception.values[0]).toMatchObject({ type: 'TypeError', value: 'Cannot read x' });
    expect(event.message).toEqual({ formatted: 'Webhook handler error' });
    expect(event.request).toEqual({ url: '/webhook/b1' });
    expect(event).toMatchObject({ platform: 'node', level: 'error', release: 'abc', timestamp: 1_800_000_000 });
  });

  it('reports things that are not Error objects, or just a message', () => {
    const fromString = JSON.parse(buildEnvelope(DSN, { error: 'nope', platform: 'javascript' }, 'a'.repeat(32), 0).trim().split('\n')[2]!);
    expect(fromString.exception.values[0]).toMatchObject({ type: 'Error', value: 'nope' });
    const fromMessage = JSON.parse(buildEnvelope(DSN, { message: 'Scheduler run failed', platform: 'node' }, 'a'.repeat(32), 0).trim().split('\n')[2]!);
    expect(fromMessage.exception.values[0].value).toBe('Scheduler run failed');
    expect(fromMessage.message).toBeUndefined();
  });
});

describe('reportLimiter', () => {
  it('sends each distinct error once a minute, up to a cap', () => {
    const allow = reportLimiter(2);
    expect(allow('a', 0)).toBe(true);
    expect(allow('a', 1000)).toBe(false);
    expect(allow('b', 2000)).toBe(true);
    expect(allow('c', 3000)).toBe(false);
    expect(allow('a', 61_000)).toBe(true);
  });
});
