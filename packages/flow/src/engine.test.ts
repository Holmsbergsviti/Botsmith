import { describe, expect, it } from 'vitest';
import { commandMenu, flowSchema, type Flow } from './schema';
import { newSession, step, callbackData, paymentPayload, type Session } from './engine';

const flow: Flow = flowSchema.parse({
  version: 1,
  nodes: [
    { id: 'start', type: 'start', trigger: '/start', next: 'menu' },
    {
      id: 'menu',
      type: 'message',
      text: 'Hi {{first_name}}, what do you need?',
      buttons: [
        { id: 'book', label: 'Book a table', next: 'ask_name' },
        { id: 'buy', label: 'Buy a gift card', next: 'pay' },
        { id: 'site', label: 'Website', url: 'https://example.com' },
      ],
    },
    { id: 'ask_name', type: 'question', text: 'Your name?', variable: 'name', next: 'ask_guests' },
    { id: 'ask_guests', type: 'question', text: 'How many guests?', variable: 'guests', inputType: 'number', next: 'big' },
    { id: 'big', type: 'condition', variable: 'guests', operator: 'gt', value: '6', next: 'call_us', elseNext: 'save' },
    { id: 'call_us', type: 'message', text: 'For groups over 6 please call us.' },
    { id: 'save', type: 'form', formName: 'Bookings', fields: ['name', 'guests'], successText: 'Thanks {{name}}, booked for {{guests}}!', next: 'done' },
    { id: 'done', type: 'end' },
    { id: 'pay', type: 'payment', title: 'Gift card', description: 'A 50 star gift card', amount: 50, next: 'paid' },
    { id: 'paid', type: 'message', text: 'Payment received, thank you!' },
  ],
});

const texts = (r: ReturnType<typeof step>) => r.actions.flatMap((a) => (a.type === 'send' ? [a.text] : []));

describe('flow engine', () => {
  it('enters through a start trigger and parks on a menu', () => {
    const r = step(flow, newSession({ first_name: 'Ann' }), { kind: 'text', text: '/start' });
    expect(r.handled).toBe(true);
    expect(texts(r)).toEqual(['Hi Ann, what do you need?']);
    expect(r.session.nodeId).toBe('menu');
    const send = r.actions[0];
    expect(send.type === 'send' && send.buttons?.map((b) => b.data ?? b.url)).toEqual([
      callbackData('menu', 'book'),
      callbackData('menu', 'buy'),
      'https://example.com',
    ]);
  });

  it('collects answers, validates input, branches and submits a form', () => {
    let s: Session = step(flow, newSession(), { kind: 'callback', data: callbackData('menu', 'book') }).session;
    expect(s.nodeId).toBe('ask_name');

    s = step(flow, s, { kind: 'text', text: 'Ann' }).session;
    expect(s.nodeId).toBe('ask_guests');

    const bad = step(flow, s, { kind: 'text', text: 'four' });
    expect(texts(bad)).toEqual(['Please send a number.']);
    expect(bad.session.nodeId).toBe('ask_guests');

    const ok = step(flow, s, { kind: 'text', text: '4' });
    expect(ok.actions).toContainEqual({ type: 'submit', formName: 'Bookings', data: { name: 'Ann', guests: '4' } });
    expect(texts(ok)).toEqual(['Thanks Ann, booked for 4!']);
    expect(ok.session.nodeId).toBeNull();

    const big = step(flow, s, { kind: 'text', text: '10' });
    expect(texts(big)).toEqual(['For groups over 6 please call us.']);
  });

  it('sends an invoice and continues after payment', () => {
    const r = step(flow, newSession(), { kind: 'callback', data: callbackData('menu', 'buy') });
    expect(r.actions).toEqual([
      { type: 'invoice', title: 'Gift card', description: 'A 50 star gift card', amount: 50, currency: 'XTR', payload: paymentPayload('pay') },
    ]);
    const paid = step(flow, r.session, { kind: 'payment', payload: paymentPayload('pay') });
    expect(texts(paid)).toEqual(['Payment received, thank you!']);
  });

  it('leaves unrelated text unhandled so the caller can fall back', () => {
    const r = step(flow, newSession(), { kind: 'text', text: 'hello' });
    expect(r.handled).toBe(false);
    expect(step(flow, newSession(), { kind: 'text', text: '/unknown' }).handled).toBe(false);
  });

  it('accepts /start deep-link params and bot mentions', () => {
    const r = step(flow, newSession(), { kind: 'text', text: '/start@my_bot promo42' });
    expect(r.session.vars.start_param).toBe('promo42');
  });

  it('stops on loops instead of hanging', () => {
    const loop = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 's', type: 'start', trigger: '/start', next: 'a' },
        { id: 'a', type: 'condition', variable: 'x', operator: 'exists', next: 'a', elseNext: 'a' },
      ],
    });
    expect(step(loop, newSession(), { kind: 'text', text: '/start' }).session.nodeId).toBeNull();
  });

  it('routes keyboard buttons by their label, even mid-question', () => {
    const kb = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 's', type: 'start', trigger: '/Start', description: 'Main menu', next: 'home' },
        {
          id: 'home',
          type: 'message',
          text: 'Pick one',
          imageUrl: 'https://example.com/cover.png',
          buttonStyle: 'keyboard',
          buttons: [
            { id: 'a', label: '📦 Order', next: 'q' },
            { id: 'b', label: 'Open shop', url: 'https://example.com/app', openAsApp: true },
          ],
        },
        { id: 'q', type: 'question', text: 'Address?', variable: 'address', next: 'done' },
        { id: 'done', type: 'message', text: 'Got {{address}}' },
      ],
    });
    const r = step(kb, newSession(), { kind: 'text', text: '/start' });
    expect(r.actions[0]).toEqual({
      type: 'send',
      text: 'Pick one',
      imageUrl: 'https://example.com/cover.png',
      keyboard: 'reply',
      buttons: [{ label: '📦 Order' }, { label: 'Open shop', url: 'https://example.com/app', app: true }],
    });
    const asked = step(kb, r.session, { kind: 'text', text: '📦 order' });
    expect(asked.session.nodeId).toBe('q');
    // Pressing the keyboard again while a question is open restarts that branch
    expect(step(kb, asked.session, { kind: 'text', text: '📦 Order' }).session.nodeId).toBe('q');
    expect(texts(step(kb, asked.session, { kind: 'text', text: 'Main st 1' }))).toEqual(['Got Main st 1']);
  });

  it('builds the command menu', () => {
    const menu = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 's', type: 'start', trigger: '/start', description: 'Main menu' },
        { id: 'h', type: 'start', trigger: '/Help' },
      ],
    });
    expect(commandMenu(menu)).toEqual([
      { command: 'start', description: 'Main menu' },
      { command: 'help', description: '/Help' },
    ]);
  });

  it('rejects flows with dangling links', () => {
    const result = flowSchema.safeParse({ version: 1, nodes: [{ id: 's', type: 'start', trigger: '/start', next: 'nope' }] });
    expect(result.success).toBe(false);
  });
});
