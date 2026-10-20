// Addresses for Supabase Storage. The project address and bucket come from our own settings, never from
// a customer, but they are still checked so a typo in the settings can't send the service key elsewhere.

const BUCKET = /^[a-z0-9][a-z0-9_-]{0,62}$/;

/** The storage origin from SUPABASE_URL: https (plain http only for localhost), nothing but the host. Null when unusable. */
export function storageOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.username || url.password || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export const isBucketName = (name: string) => BUCKET.test(name);

/** `<origin>/storage/v1/<path>`, encoded segment by segment, staying on the same origin. */
export function storageUrl(origin: string, path: string): string {
  const url = new URL(`/storage/v1/${path.split('/').map(encodeURIComponent).join('/')}`, origin);
  if (url.origin !== origin) throw new Error('Invalid storage address');
  return url.toString();
}
