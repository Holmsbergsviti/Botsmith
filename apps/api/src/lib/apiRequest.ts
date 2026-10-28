import { valueAtPath, type Action } from '@hob/flow';
import { isPublicHttpsUrl, resolvesToPublicAddress } from './netSafety.js';

// Makes an API request block's call (see requestNodeSchema in @hob/flow) and picks the saved values out of
// the answer. Only public https addresses, no redirects, a short timeout and a size cap, so a slow or huge
// answer can't hold up the bot's reply.

type RequestAction = Extract<Action, { type: 'request' }>;

export interface RequestResult {
  ok: boolean;
  /** HTTP status, or 0 when no answer came (refused address, timeout, network error) */
  status: number;
  values: Record<string, string>;
  /** For the editor's test chat and the logs: why it failed, or the start of the answer */
  note?: string;
}

const TIMEOUT_MS = 5_000;
const MAX_BYTES = 200_000;

export async function performRequest(action: Pick<RequestAction, 'method' | 'url' | 'headers' | 'body' | 'save'>, fetchImpl: typeof fetch = fetch): Promise<RequestResult> {
  const failed = (note: string, status = 0): RequestResult => ({ ok: false, status, values: {}, note });
  if (!isPublicHttpsUrl(action.url)) return failed('Only public https:// addresses can be called');
  if (!(await resolvesToPublicAddress(new URL(action.url).hostname))) return failed("That address couldn't be found, or it isn't public");

  let res: Response;
  try {
    const headers: Record<string, string> = { 'User-Agent': 'Botsmith-Request/1', Accept: 'application/json', ...action.headers };
    if (action.body && !Object.keys(headers).some((h) => h.toLowerCase() === 'content-type')) headers['Content-Type'] = 'application/json';
    res = await fetchImpl(action.url, {
      method: action.method,
      headers,
      body: action.method === 'POST' ? action.body : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return failed(timedOut ? 'The service took longer than 5 seconds to answer' : 'The service could not be reached');
  }

  const buffer = await res.arrayBuffer().catch(() => new ArrayBuffer(0));
  const text = new TextDecoder().decode(buffer.byteLength > MAX_BYTES ? buffer.slice(0, MAX_BYTES) : buffer);
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Not JSON: an empty path saves the text itself
  }
  const values = Object.fromEntries(action.save.map((s) => [s.variable, valueAtPath(data, s.path)]));
  return { ok: res.ok, status: res.status, values, note: text.slice(0, 500) };
}
