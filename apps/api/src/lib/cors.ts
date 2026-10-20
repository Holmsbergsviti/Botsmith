// Which websites may call the API from a browser. In production the dashboard and the API share one
// address (Netlify routes /api to the function), so nothing else needs access.

const originOf = (url: string | undefined): string | null => {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

/**
 * Whether a request from `origin` is allowed. No Origin header (same-origin, curl, Telegram's servers) is
 * always fine. With neither WEB_URL nor API_URL set there is nothing to compare to, so everything is allowed
 * (local development, a fresh setup); once either is set, only these are: those addresses, CORS_ORIGINS
 * (comma separated), this site's Netlify deploy previews, and localhost outside production.
 */
export function isAllowedOrigin(origin: string | undefined, env: NodeJS.ProcessEnv = process.env): boolean {
  if (!origin) return true;
  const own = [originOf(env.WEB_URL), originOf(env.API_URL)].filter((o): o is string => !!o);
  if (!own.length) return true;
  const extra = (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => originOf(o.trim()))
    .filter((o): o is string => !!o);
  if ([...own, ...extra].includes(origin)) return true;

  // https://deploy-preview-12--mysite.netlify.app for https://mysite.netlify.app
  for (const o of own) {
    const site = /^https:\/\/([a-z0-9-]+)\.netlify\.app$/.exec(o)?.[1];
    if (site && new RegExp(`^https://[a-z0-9-]+--${site}\\.netlify\\.app$`).test(origin)) return true;
  }

  if (env.NODE_ENV !== 'production') {
    try {
      const host = new URL(origin).hostname;
      if (host === 'localhost' || host === '127.0.0.1') return true;
    } catch {
      /* not a URL */
    }
  }
  return false;
}
