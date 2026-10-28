import { buildEnvelope, parseDsn, reportLimiter } from '@hob/flow';

// Sends dashboard and Mini App crashes to Sentry (or GlitchTip) when VITE_SENTRY_DSN is set at build
// time, so a page that breaks for people is noticed. Off without it. The API reports its own errors.

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;
const target = parseDsn(DSN);
const allow = reportLimiter(10);

function eventId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function reportError(error: unknown, message?: string, extra?: Record<string, unknown>): void {
  if (!DSN || !target) return;
  const key = `${message ?? ''}|${error instanceof Error ? error.message : String(error)}`;
  if (!allow(key, Date.now())) return;
  const body = buildEnvelope(
    DSN,
    {
      error,
      message,
      extra,
      platform: 'javascript',
      environment: import.meta.env.MODE,
      // The page address without its query (reset and sign-in codes travel there)
      url: window.location.origin + window.location.pathname,
      tags: { lang: document.documentElement.lang || 'en' },
    },
    eventId(),
    Date.now(),
  );
  // keepalive: the report still goes out if the page is closing
  fetch(target.url, { method: 'POST', body, keepalive: true }).catch(() => undefined);
}

/** Reports errors nothing caught. Called once at start-up. */
export function watchForErrors(): void {
  if (!target) return;
  window.addEventListener('error', (e) => reportError(e.error ?? e.message, 'Uncaught error'));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'Unhandled promise rejection'));
}
