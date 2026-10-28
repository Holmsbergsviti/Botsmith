import { describe, expect, it } from 'vitest';
import { performRequest } from './apiRequest';

const base = { method: 'GET' as const, headers: {}, save: [{ path: 'order.status', variable: 'status' }, { path: '', variable: 'raw' }] };
const answer = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch;

describe('performRequest', () => {
  it('refuses private and non-https addresses without calling them', async () => {
    let called = false;
    const spy = (async () => {
      called = true;
      return new Response('{}');
    }) as unknown as typeof fetch;
    for (const url of ['http://example.com', 'https://127.0.0.1/x', 'https://169.254.169.254/latest', 'https://localhost/x']) {
      expect(await performRequest({ ...base, url }, spy)).toMatchObject({ ok: false, status: 0 });
    }
    expect(called).toBe(false);
  });

  it('saves values from a JSON answer', async () => {
    const result = await performRequest({ ...base, url: 'https://1.1.1.1/orders/5' }, answer('{"order":{"status":"shipped"}}'));
    expect(result).toMatchObject({ ok: true, status: 200, values: { status: 'shipped', raw: '{"order":{"status":"shipped"}}' } });
  });

  it('reports error statuses as failed, still with what could be read', async () => {
    const result = await performRequest({ ...base, url: 'https://1.1.1.1/orders/5' }, answer('{"order":{"status":"unknown"}}', 404));
    expect(result).toMatchObject({ ok: false, status: 404, values: { status: 'unknown' } });
  });

  it('keeps plain-text answers', async () => {
    const result = await performRequest({ ...base, url: 'https://1.1.1.1/t' }, answer('sunny'));
    expect(result.values).toEqual({ status: '', raw: 'sunny' });
  });

  it('sends POST bodies as JSON and passes the headers', async () => {
    let seen: RequestInit | undefined;
    const spy = (async (_url: string, init: RequestInit) => {
      seen = init;
      return new Response('{}');
    }) as unknown as typeof fetch;
    await performRequest({ ...base, method: 'POST', url: 'https://1.1.1.1/x', body: '{"a":1}', headers: { Authorization: 'Bearer k' } }, spy);
    expect(seen?.method).toBe('POST');
    expect(seen?.body).toBe('{"a":1}');
    expect(seen?.headers).toMatchObject({ Authorization: 'Bearer k', 'Content-Type': 'application/json' });
    expect(seen?.redirect).toBe('error');
  });

  it('turns a network failure into a failed answer', async () => {
    const broken = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await performRequest({ ...base, url: 'https://1.1.1.1/x' }, broken)).toMatchObject({ ok: false, status: 0, values: {} });
  });
});
