import { describe, expect, it } from 'vitest';
import { commandMenu, flowSchema, type Flow } from './schema';
import { newSession, step, callbackData, isOneTap, paymentPayload, type Action, type Session } from './engine';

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
      rich: true,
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

  it('runs tag, notify, webhook and random blocks, and answers keywords', () => {
    const f = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 's', type: 'start', trigger: '/start', next: 'ask' },
        { id: 'faq', type: 'start', trigger: '/prices', keywords: ['price', 'how much'], next: 'p' },
        { id: 'p', type: 'message', text: 'Coffee is 3€' },
        { id: 'ask', type: 'question', text: 'Name?', variable: 'name', next: 'tag' },
        { id: 'tag', type: 'tag', add: ['lead'], remove: ['cold'], next: 'n' },
        { id: 'n', type: 'notify', text: 'New lead: {{name}}', next: 'w' },
        { id: 'w', type: 'webhook', url: 'https://hooks.example.com/x', fields: ['name'], next: 'r' },
        {
          id: 'r',
          type: 'random',
          branches: [
            { id: 'a', label: 'A', weight: 1, next: 'ma' },
            { id: 'b', label: 'B', weight: 3, next: 'mb' },
          ],
        },
        { id: 'ma', type: 'message', text: 'Variant A' },
        { id: 'mb', type: 'message', text: 'Variant B' },
      ],
    });
    const asked = step(f, newSession(), { kind: 'text', text: '/start' }).session;
    const r = step(f, asked, { kind: 'text', text: 'Ann' }, { random: () => 0.1 });
    expect(r.actions).toEqual([
      { type: 'tag', add: ['lead'], remove: ['cold'] },
      { type: 'notify', text: 'New lead: Ann' },
      { type: 'webhook', url: 'https://hooks.example.com/x', data: { name: 'Ann' } },
      { type: 'send', text: 'Variant A', rich: true, imageUrl: undefined, buttons: undefined, keyboard: undefined },
    ]);
    expect(texts(step(f, asked, { kind: 'text', text: 'Ann' }, { random: () => 0.9 }))).toEqual(['Variant B']);

    // Keywords match whole words, case-insensitively, but not while a question is open
    expect(texts(step(f, newSession(), { kind: 'text', text: 'What is the PRICE?' }))).toEqual(['Coffee is 3€']);
    expect(texts(step(f, newSession(), { kind: 'text', text: 'how much is it' }))).toEqual(['Coffee is 3€']);
    expect(step(f, newSession(), { kind: 'text', text: 'priceless' }).handled).toBe(false);
    expect(step(f, asked, { kind: 'text', text: 'price' }).session.vars.name).toBe('price');
  });

  it('stays quiet while a human handles the chat, until a command', () => {
    const f = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 's', type: 'start', trigger: '/start', next: 'h' },
        { id: 'h', type: 'human', text: 'Connecting you to our team…' },
      ],
    });
    const r = step(f, newSession(), { kind: 'text', text: '/start' });
    expect(r.actions).toEqual([{ type: 'handoff', text: 'Connecting you to our team…' }]);
    const quiet = step(f, r.session, { kind: 'text', text: 'hello?' });
    expect(quiet).toEqual({ handled: true, actions: [], session: r.session });
    expect(step(f, r.session, { kind: 'text', text: '/start' }).actions).toHaveLength(1);
  });

  it('waits, then continues only if the person is still waiting', () => {
    const f = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 's', type: 'start', trigger: '/start', next: 'hi' },
        { id: 'menu', type: 'start', trigger: '/menu', next: 'm' },
        { id: 'hi', type: 'message', text: 'Welcome!', next: 'w' },
        { id: 'w', type: 'wait', amount: 1, unit: 'days', next: 'follow' },
        { id: 'follow', type: 'message', text: 'Still interested?' },
        { id: 'm', type: 'message', text: 'Menu' },
      ],
    });
    const r = step(f, newSession(), { kind: 'text', text: '/start' });
    expect(r.actions).toContainEqual({ type: 'wait', nodeId: 'w', delayMs: 86_400_000 });
    expect(r.session.nodeId).toBe('w');
    expect(texts(step(f, r.session, { kind: 'resume', nodeId: 'w' }))).toEqual(['Still interested?']);
    // They moved on with /menu, so the follow-up is skipped
    const moved = step(f, r.session, { kind: 'text', text: '/menu' }).session;
    expect(step(f, moved, { kind: 'resume', nodeId: 'w' }).handled).toBe(false);
  });

  it('rejects flows with dangling links', () => {
    const result = flowSchema.safeParse({ version: 1, nodes: [{ id: 's', type: 'start', trigger: '/start', next: 'nope' }] });
    expect(result.success).toBe(false);
  });
});

describe('must-join block', () => {
  const flow: Flow = {
    version: 1,
    nodes: [
      { id: 's', type: 'start', trigger: '/start', next: 'sub' },
      { id: 'sub', type: 'subscribe', channel: '@news', text: 'Join @news first', next: 'ok' },
      { id: 'ok', type: 'message', text: 'Welcome in' },
    ],
  };

  it('asks the caller to check, then lets members through', () => {
    const first = step(flow, newSession(), { kind: 'text', text: '/start' });
    expect(first.actions).toEqual([{ type: 'checkJoin', nodeId: 'sub', channel: '@news' }]);
    expect(first.session.nodeId).toBe('sub');
    const member = step(flow, first.session, { kind: 'joined', nodeId: 'sub', member: true });
    expect(member.actions).toEqual([{ type: 'send', text: 'Welcome in', rich: true, imageUrl: undefined, buttons: undefined, keyboard: undefined }]);
  });

  it('shows a join button to non-members and checks again on "I have joined"', () => {
    const first = step(flow, newSession(), { kind: 'text', text: '/start' });
    const not = step(flow, first.session, { kind: 'joined', nodeId: 'sub', member: false });
    expect(not.session.nodeId).toBe('sub');
    const send = not.actions[0] as Extract<Action, { type: 'send' }>;
    expect(send.buttons?.map((b) => b.url ?? b.data)).toEqual(['https://t.me/news', 'j:sub']);
    const again = step(flow, not.session, { kind: 'callback', data: 'j:sub' });
    expect(again.actions).toEqual([{ type: 'checkJoin', nodeId: 'sub', channel: '@news' }]);
  });

  it('ignores a stale check after the person moved on', () => {
    expect(step(flow, newSession(), { kind: 'joined', nodeId: 'sub', member: true }).handled).toBe(false);
  });
});

describe('quiz block', () => {
  const flow: Flow = flowSchema.parse({
    version: 1,
    nodes: [
      { id: 's', type: 'start', trigger: '/start', next: 'q1' },
      {
        id: 'q1',
        type: 'quiz',
        text: 'Capital of France?',
        resetScore: true,
        options: [
          { id: 'a', label: 'Paris' },
          { id: 'b', label: 'Rome' },
        ],
        correct: 'a',
        next: 'q2',
      },
      {
        id: 'q2',
        type: 'quiz',
        text: '2 + 2?',
        options: [
          { id: 'a', label: '3' },
          { id: 'b', label: '4' },
        ],
        correct: 'b',
        explanation: 'Basic maths',
        next: 'done',
      },
      { id: 'done', type: 'message', text: 'You scored {{score}} of {{quiz_total}}' },
    ],
  });

  it('scores answers and shows the result', () => {
    let s = step(flow, newSession({ score: '7' }), { kind: 'text', text: '/start' });
    const ask = s.actions[0] as Extract<Action, { type: 'send' }>;
    expect(ask.buttons?.map((b) => b.data)).toEqual(['q:q1:a', 'q:q1:b']);
    s = step(flow, s.session, { kind: 'callback', data: 'q:q1:a' });
    expect((s.actions[0] as Extract<Action, { type: 'send' }>).text).toBe('✅ Correct!');
    s = step(flow, s.session, { kind: 'callback', data: 'q:q2:a' });
    expect((s.actions[0] as Extract<Action, { type: 'send' }>).text).toBe('❌ Not quite. The answer is: 4\n\nBasic maths');
    expect((s.actions[1] as Extract<Action, { type: 'send' }>).text).toBe('You scored 1 of 2');
  });

  it('ignores a second answer to the same question', () => {
    let s = step(flow, newSession(), { kind: 'text', text: '/start' });
    s = step(flow, s.session, { kind: 'callback', data: 'q:q1:a' });
    const again = step(flow, s.session, { kind: 'callback', data: 'q:q1:b' });
    expect(again.actions).toEqual([]);
    expect(again.session.vars.score).toBe('1');
  });

  it('requires a right answer that exists', () => {
    const bad = flowSchema.safeParse({
      version: 1,
      nodes: [{ id: 'q', type: 'quiz', text: 'x', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], correct: 'z' }],
    });
    expect(bad.success).toBe(false);
  });
});

describe('membership block', () => {
  const flow: Flow = flowSchema.parse({
    version: 1,
    nodes: [
      { id: 's', type: 'start', trigger: '/join', next: 'm' },
      { id: 'm', type: 'membership', title: 'VIP club', description: 'Daily tips', amount: 250, chatId: 'chat1', next: 'ok' },
      { id: 'ok', type: 'message', text: 'Welcome to the club' },
    ],
  });

  it('offers a subscription and continues once paid', () => {
    const offer = step(flow, newSession(), { kind: 'text', text: '/join' });
    expect(offer.actions).toEqual([
      { type: 'membershipInvoice', nodeId: 'm', title: 'VIP club', description: 'Daily tips', amount: 250, payload: 'm:m' },
    ]);
    const paid = step(flow, offer.session, { kind: 'payment', payload: 'm:m' });
    expect(paid.session.vars.member).toBe('true');
    expect((paid.actions[0] as Extract<Action, { type: 'send' }>).text).toBe('Welcome to the club');
  });

  it("doesn't confuse membership and one-off payments", () => {
    expect(step(flow, newSession(), { kind: 'payment', payload: 'p:m' }).handled).toBe(false);
  });
});

describe('languages', () => {
  const flow: Flow = flowSchema.parse({
    version: 1,
    nodes: [
      { id: 's', type: 'start', trigger: '/start', next: 'hi' },
      {
        id: 'hi',
        type: 'message',
        text: 'Hello {{first_name}}',
        translations: { ru: 'Привет {{first_name}}', de: '' },
        buttonStyle: 'keyboard',
        buttons: [{ id: 'm', label: 'Menu', translations: { ru: 'Меню' }, next: 'menu' }],
      },
      { id: 'menu', type: 'message', text: 'This is the menu', translations: { ru: 'Это меню' } },
      { id: 'lang', type: 'start', trigger: '/language', next: 'pick' },
      {
        id: 'pick',
        type: 'language',
        text: 'Choose a language',
        languages: [
          { code: 'en', label: 'English' },
          { code: 'ru', label: 'Русский' },
          { code: 'de', label: 'Deutsch' },
        ],
        next: 'hi',
      },
    ],
  });
  const texts = (r: { actions: Action[] }) => r.actions.map((a) => (a.type === 'send' ? a.text : a.type));

  it('speaks the main language by default and the app language when it has it', () => {
    expect(texts(step(flow, newSession({ first_name: 'Ann' }), { kind: 'text', text: '/start' }))).toEqual(['Hello Ann']);
    expect(texts(step(flow, newSession({ first_name: 'Ivan', language_code: 'ru' }), { kind: 'text', text: '/start' }))).toEqual([
      'Привет Ivan',
    ]);
    expect(texts(step(flow, newSession({ first_name: 'Li', language_code: 'zh-hans' }), { kind: 'text', text: '/start' }))).toEqual([
      'Hello Li',
    ]);
  });

  it('switches language from a Choose-language block and falls back when a translation is empty', () => {
    let s = step(flow, newSession({ first_name: 'Ann' }), { kind: 'text', text: '/language' });
    expect((s.actions[0] as Extract<Action, { type: 'send' }>).buttons?.map((b) => b.data)).toEqual(['l:pick:en', 'l:pick:ru', 'l:pick:de']);
    s = step(flow, s.session, { kind: 'callback', data: 'l:pick:ru' });
    expect(s.session.vars.lang).toBe('ru');
    const sent = s.actions[0] as Extract<Action, { type: 'send' }>;
    expect([sent.text, sent.buttons?.[0]?.label]).toEqual(['Привет Ann', 'Меню']);
    // The translated keyboard label still works
    expect(texts(step(flow, s.session, { kind: 'text', text: 'Меню' }))).toEqual(['Это меню']);
    s = step(flow, s.session, { kind: 'callback', data: 'l:pick:de' });
    expect(texts(s)).toEqual(['Hello Ann']);
  });
});

describe('analytics', () => {
  it('reports the blocks an event ran through', () => {
    const flow: Flow = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 's', type: 'start', trigger: '/start', next: 'a' },
        { id: 'a', type: 'message', text: 'Hi', next: 'q' },
        { id: 'q', type: 'question', text: 'Name?', variable: 'name', next: 'b' },
        { id: 'b', type: 'message', text: 'Thanks' },
      ],
    });
    const first = step(flow, newSession(), { kind: 'text', text: '/start' });
    expect(first.visited).toEqual(['s', 'a', 'q']);
    expect(step(flow, first.session, { kind: 'text', text: 'Ann' }).visited).toEqual(['b']);
  });

  it('shows an "open my app" button without waiting for a click', () => {
    const withApp = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 'start', type: 'start', trigger: '/start', next: 'hi' },
        { id: 'hi', type: 'message', text: 'Welcome', buttons: [{ id: 'app', label: 'Open the app', openOwnApp: true }], next: 'more' },
        { id: 'more', type: 'message', text: 'Anything else?' },
      ],
    });
    const r = step(withApp, newSession(), { kind: 'text', text: '/start' });
    expect(texts(r)).toEqual(['Welcome', 'Anything else?']);
    const first = r.actions[0];
    expect(first.type === 'send' && first.buttons).toEqual([{ label: 'Open the app', ownApp: true }]);
  });

  it('saves to a personal list and shows it', () => {
    const lists = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 'start', type: 'start', trigger: '/start', next: 'ask' },
        { id: 'ask', type: 'question', text: 'Which film?', variable: 'film', next: 'save' },
        { id: 'save', type: 'listAdd', list: 'Films', text: '{{film}} (to watch)', successText: 'Saved {{film}}!', next: 'show' },
        { id: 'show', type: 'listShow', list: 'Films', title: 'Your films', emptyText: 'Nothing yet' },
      ],
    });
    const first = step(lists, newSession(), { kind: 'text', text: '/start' });
    const done = step(lists, first.session, { kind: 'text', text: 'Alien' });
    expect(done.actions).toEqual([
      { type: 'listAdd', list: 'Films', text: 'Alien (to watch)' },
      { type: 'send', text: 'Saved Alien!' },
      { type: 'listShow', nodeId: 'show', list: 'Films', title: 'Your films', emptyText: 'Nothing yet' },
    ]);
  });

  describe('dice and numbers (for games)', () => {
    const game = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 'start', type: 'start', trigger: '/start', next: 'hp' },
        { id: 'hp', type: 'setvar', variable: 'hp', mode: 'set', value: '10', next: 'roll' },
        { id: 'roll', type: 'dice', count: 2, sides: 6, bonus: 3, variable: 'roll', text: '🎲 You rolled {{roll}} ({{roll_detail}})', next: 'hit' },
        { id: 'hit', type: 'setvar', variable: 'hp', mode: 'subtract', value: '{{roll}}', min: 0, text: '💔 {{hp}} hit points left' },
      ],
    });

    it('rolls each die, keeps the total and the dice, and lets later blocks use them', () => {
      // 0.5 → 4 on a d6, 0.99 → 6
      const rolls = [0.5, 0.99];
      const result = step(game, newSession(), { kind: 'text', text: '/start' }, { random: () => rolls.shift() ?? 0 });
      // Answers and results are escaped, so a "+" can never turn into formatting (the sender removes the backslashes)
      expect(texts(result)).toEqual(['🎲 You rolled 13 (4 \\+ 6 \\+ 3)', '💔 0 hit points left']);
      expect(result.session.vars).toMatchObject({ roll: '13', roll_detail: '4 + 6 + 3', hp: '0' });
    });

    it('rolls between 1 and the number of sides', () => {
      const d20 = flowSchema.parse({ version: 1, nodes: [{ id: 'start', type: 'start', trigger: '/start', next: 'd' }, { id: 'd', type: 'dice', count: 1, sides: 20, variable: 'r', text: '{{r}}' }] });
      expect(step(d20, newSession(), { kind: 'text', text: '/start' }, { random: () => 0 }).session.vars.r).toBe('1');
      expect(step(d20, newSession(), { kind: 'text', text: '/start' }, { random: () => 0.999999 }).session.vars.r).toBe('20');
    });

    it('adds, subtracts and sets, within the range it is given', () => {
      const run = (node: Record<string, unknown>, vars: Record<string, string> = {}) =>
        step(flowSchema.parse({ version: 1, nodes: [{ id: 'start', type: 'start', trigger: '/start', next: 'n' }, { id: 'n', type: 'setvar', variable: 'gold', ...node }] }), newSession(vars), { kind: 'text', text: '/start' });
      expect(run({ mode: 'add', value: '5' }, { gold: '10' }).session.vars.gold).toBe('15');
      expect(run({ mode: 'add', value: '5' }).session.vars.gold).toBe('5');
      expect(run({ mode: 'subtract', value: '30', min: 0 }, { gold: '10' }).session.vars.gold).toBe('0');
      expect(run({ mode: 'add', value: '30', max: 20 }, { gold: '10' }).session.vars.gold).toBe('20');
      expect(run({ mode: 'add', value: '0.1' }, { gold: '0.2' }).session.vars.gold).toBe('0.3');
      expect(run({ mode: 'set', value: 'Elves' }).session.vars.gold).toBe('Elves');
      // Not a number: nothing changes
      expect(run({ mode: 'add', value: 'lots' }, { gold: '10' }).session.vars.gold).toBe('10');
    });

    it('keeps a value within limits that are saved values too, and compares saved values', () => {
      const heal = flowSchema.parse({
        version: 1,
        nodes: [
          { id: 'start', type: 'start', trigger: '/start', next: 'heal' },
          { id: 'heal', type: 'setvar', variable: 'hp', mode: 'add', value: '12', max: '{{maxhp}}', next: 'weaker' },
          { id: 'weaker', type: 'condition', variable: 'hp', operator: 'gt', value: '{{ehp}}', next: 'yes', elseNext: 'no' },
          { id: 'yes', type: 'message', text: 'You are ahead' },
          { id: 'no', type: 'message', text: 'It is ahead' },
        ],
      });
      const ahead = step(heal, newSession({ hp: '20', maxhp: '25', ehp: '10' }), { kind: 'text', text: '/start' });
      expect(ahead.session.vars.hp).toBe('25');
      expect(texts(ahead)).toEqual(['You are ahead']);
      expect(texts(step(heal, newSession({ hp: '1', maxhp: '30', ehp: '99' }), { kind: 'text', text: '/start' }))).toEqual(['It is ahead']);
    });

    it('rolls silently when the dice have no message', () => {
      const silent = flowSchema.parse({ version: 1, nodes: [{ id: 'start', type: 'start', trigger: '/start', next: 'd' }, { id: 'd', type: 'dice', count: 1, sides: 6, variable: 'r' }] });
      const result = step(silent, newSession(), { kind: 'text', text: '/start' }, { random: () => 0.5 });
      expect(texts(result)).toEqual([]);
      expect(result.session.vars.r).toBe('4');
    });

    it('keeps the numbers between messages, so a character sheet lasts', () => {
      const sheet = flowSchema.parse({
        version: 1,
        nodes: [
          { id: 'start', type: 'start', trigger: '/start', next: 'ask' },
          { id: 'ask', type: 'message', text: 'HP {{hp}}', buttons: [{ id: 'h', label: 'Hit me', next: 'dmg' }] },
          { id: 'dmg', type: 'setvar', variable: 'hp', mode: 'subtract', value: '2', next: 'ask' },
        ],
      });
      const first = step(sheet, newSession({ hp: '10' }), { kind: 'text', text: '/start' });
      const second = step(sheet, first.session, { kind: 'callback', data: callbackData('ask', 'h') });
      expect(texts(second)).toEqual(['HP 8']);
      expect(second.session.vars.hp).toBe('8');
    });
  });

  describe('one-tap buttons', () => {
    const game = flowSchema.parse({
      version: 1,
      nodes: [
        { id: 'start', type: 'start', trigger: '/start', next: 'fight' },
        { id: 'fight', type: 'message', text: 'Goblin!', oneTap: true, buttons: [{ id: 'hit', label: 'Attack', next: 'win' }, { id: 'tips', label: 'Tips', url: 'https://example.com' }] },
        { id: 'win', type: 'message', text: 'You win' },
        { id: 'menu', type: 'message', text: 'Menu', buttons: [{ id: 'a', label: 'A', next: 'win' }] },
        { id: 'keys', type: 'message', text: 'Keys', oneTap: true, buttonStyle: 'keyboard', buttons: [{ id: 'k', label: 'K', next: 'win' }] },
      ],
    });

    it('are marked on the message they are sent with', () => {
      const send = step(game, newSession(), { kind: 'text', text: '/start' }).actions[0];
      expect(send?.type === 'send' && send.oneTap).toBe(true);
    });

    it('are told apart from buttons that keep working', () => {
      expect(isOneTap(game, callbackData('fight', 'hit'))).toBe(true);
      expect(isOneTap(game, callbackData('fight', 'nope'))).toBe(false);
      expect(isOneTap(game, callbackData('menu', 'a'))).toBe(false);
      // Keyboard buttons send text and stay on the phone, so they can't be one-tap
      expect(isOneTap(game, callbackData('keys', 'k'))).toBe(false);
      expect(isOneTap(game, 'q:fight:hit')).toBe(false);
    });
  });
});
