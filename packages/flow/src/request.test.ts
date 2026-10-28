import { describe, expect, it } from 'vitest';
import { flowSchema, type Flow } from './schema';
import { newSession, step, valueAtPath, type Action } from './engine';

const flow: Flow = flowSchema.parse({
  version: 1,
  nodes: [
    { id: 'start', type: 'start', trigger: '/order', next: 'ask' },
    { id: 'ask', type: 'question', text: 'Order number?', variable: 'order', next: 'look' },
    {
      id: 'look',
      type: 'request',
      method: 'POST',
      url: 'https://shop.example.com/api/orders/{{order}}?lang={{lang}}',
      headers: [{ name: 'Authorization', value: 'Bearer {{key}}' }],
      body: '{"order": "{{order}}", "note": "{{note}}"}',
      save: [
        { path: 'status', variable: 'status' },
        { path: 'items.0.name', variable: 'first_item' },
      ],
      next: 'found',
      elseNext: 'missing',
    },
    { id: 'found', type: 'message', text: 'Order {{order}} is {{status}} ({{first_item}})' },
    { id: 'missing', type: 'message', text: 'No order {{order}} ({{response_status}})' },
  ],
});

const request = (actions: Action[]) => actions.find((a): a is Extract<Action, { type: 'request' }> => a.type === 'request');
const texts = (actions: Action[]) => actions.flatMap((a) => (a.type === 'send' ? [a.text] : []));

describe('API request block', () => {
  const asked = step(flow, newSession({ key: 'k1', note: 'say "hi"', lang: 'en' }), { kind: 'text', text: '/order' });
  const calling = step(flow, asked.session, { kind: 'text', text: 'A/1 2' });

  it('asks the caller to make the call, with values safely filled in, and waits on the block', () => {
    expect(calling.session.nodeId).toBe('look');
    expect(request(calling.actions)).toEqual({
      type: 'request',
      nodeId: 'look',
      method: 'POST',
      url: 'https://shop.example.com/api/orders/A%2F1%202?lang=en',
      headers: { Authorization: 'Bearer k1' },
      body: '{"order": "A/1 2", "note": "say \\"hi\\""}',
      save: [
        { path: 'status', variable: 'status' },
        { path: 'items.0.name', variable: 'first_item' },
      ],
    });
    expect(JSON.parse(request(calling.actions)!.body!)).toEqual({ order: 'A/1 2', note: 'say "hi"' });
  });

  it('continues on "worked" with the saved values', () => {
    const done = step(flow, calling.session, { kind: 'response', nodeId: 'look', ok: true, status: 200, values: { status: 'shipped', first_item: 'Mug' } });
    expect(texts(done.actions)).toEqual(['Order A/1 2 is shipped (Mug)']);
    expect(done.session.vars.response_status).toBe('200');
  });

  it('continues on "failed" otherwise', () => {
    const done = step(flow, calling.session, { kind: 'response', nodeId: 'look', ok: false, status: 404, values: {} });
    expect(texts(done.actions)).toEqual(['No order A/1 2 (404)']);
  });

  it('ignores an answer for a block the person has moved on from', () => {
    const elsewhere = { ...calling.session, nodeId: 'ask' };
    expect(step(flow, elsewhere, { kind: 'response', nodeId: 'look', ok: true, status: 200, values: {} }).handled).toBe(false);
  });

  it('sends no body with GET', () => {
    const get = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 's', type: 'start', trigger: '/w', next: 'r' },
        { id: 'r', type: 'request', method: 'GET', url: 'https://api.example.com/w', body: '{"x":1}' },
      ],
    });
    expect(request(step(get, newSession(), { kind: 'text', text: '/w' }).actions)?.body).toBeUndefined();
  });

  it('only accepts https addresses', () => {
    const bad = flowSchema.safeParse({ version: 1, nodes: [{ id: 'r', type: 'request', method: 'GET', url: 'http://example.com' }] });
    expect(bad.success).toBe(false);
  });
});

describe('valueAtPath', () => {
  const data = { status: 'paid', total: 12.5, ok: true, items: [{ name: 'Mug' }], customer: { name: 'Ann' }, none: null };
  it('reads nested values and list items', () => {
    expect(valueAtPath(data, 'status')).toBe('paid');
    expect(valueAtPath(data, 'total')).toBe('12.5');
    expect(valueAtPath(data, 'ok')).toBe('true');
    expect(valueAtPath(data, 'items.0.name')).toBe('Mug');
    expect(valueAtPath(data, ' customer . name ')).toBe('Ann');
  });
  it('gives JSON for objects, "" for missing paths, and the whole answer for an empty path', () => {
    expect(valueAtPath(data, 'customer')).toBe('{"name":"Ann"}');
    expect(valueAtPath(data, 'nope.deeper')).toBe('');
    expect(valueAtPath(data, 'none')).toBe('');
    expect(valueAtPath('plain text', '')).toBe('plain text');
    expect(valueAtPath('x'.repeat(2000), '')).toHaveLength(1000);
  });
});
