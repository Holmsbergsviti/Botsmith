import { escapeRich } from './richText';
import { flowLanguages, waitMs, type Flow, type FlowNode, type InputType } from './schema';

// The engine is pure: given a flow, a user's session and one incoming event it
// returns what to send and the next session. All Telegram and database I/O
// lives in the API, which keeps the conversation logic easy to test.

export interface Session {
  /** Node the user is parked on (a question, a menu, an unpaid invoice), or null. */
  nodeId: string | null;
  vars: Record<string, string>;
}

export type FlowEvent =
  | { kind: 'text'; text: string }
  | { kind: 'callback'; data: string }
  | { kind: 'payment'; payload: string }
  /** Time is up for a Wait block the person is parked on */
  | { kind: 'resume'; nodeId: string }
  /** The caller checked whether the person is in a Must-join block's channel */
  | { kind: 'joined'; nodeId: string; member: boolean }
  /** The caller made an API request block's call: whether it worked and the values it saved */
  | { kind: 'response'; nodeId: string; ok: boolean; status: number; values: Record<string, string> };

export interface OutButton {
  label: string;
  /** Callback data for inline buttons (keyboard buttons just send their label) */
  data?: string;
  url?: string;
  /** Open `url` as a Telegram Mini App */
  app?: boolean;
  /** Open this bot's own Mini App; the sender swaps in its address (or drops the button if it has no app) */
  ownApp?: boolean;
}

export type Action =
  | {
      type: 'send';
      text: string;
      /** The text has bold, italic and the like in it (see richText.ts): read it before sending or showing it */
      rich?: boolean;
      imageUrl?: string;
      buttons?: OutButton[];
      /** How to show `buttons`: under the message, or as the phone keyboard */
      keyboard?: 'inline' | 'reply';
      /** The buttons work once: after a tap they turn into "✓ <choice>" */
      oneTap?: boolean;
    }
  | { type: 'invoice'; title: string; description: string; amount: number; currency: string; payload: string }
  | { type: 'submit'; formName: string; data: Record<string, string> }
  | { type: 'tag'; add: string[]; remove: string[] }
  | { type: 'notify'; text: string }
  /** Save `text` to the person's list `list` */
  | { type: 'listAdd'; list: string; text: string }
  /** Show the person their list (the caller reads it from the database and adds the buttons) */
  | { type: 'listShow'; nodeId: string; list: string; title?: string; emptyText?: string }
  | { type: 'webhook'; url: string; data: Record<string, string> }
  /** The conversation is handed to a person; the bot stays quiet until a command or "resume" */
  | { type: 'handoff'; text?: string }
  /** Continue from the Wait block `nodeId` after `delayMs` (the caller schedules a resume event) */
  | { type: 'wait'; nodeId: string; delayMs: number }
  /** Offer a monthly Stars subscription (the caller makes a subscription invoice link) */
  | { type: 'membershipInvoice'; nodeId: string; title: string; description: string; amount: number; payload: string }
  /** Check whether the person is in `channel`, then feed back a `joined` event */
  | { type: 'checkJoin'; nodeId: string; channel: string }
  /** Make this call, then feed back a `response` event (see requestNodeSchema) */
  | {
      type: 'request';
      nodeId: string;
      method: 'GET' | 'POST';
      url: string;
      headers: Record<string, string>;
      body?: string;
      save: { path: string; variable: string }[];
    };

export interface StepOptions {
  /** Random number in [0, 1) for Random split blocks; injectable for tests */
  random?: () => number;
}

export interface StepResult {
  /** False when the flow has nothing to say about this event (caller may fall back). */
  handled: boolean;
  actions: Action[];
  session: Session;
  /** Blocks this event ran through, in order (for analytics) */
  visited?: string[];
}

const MAX_STEPS = 50;

export const callbackData = (nodeId: string, buttonId: string) => `b:${nodeId}:${buttonId}`;
export const paymentPayload = (nodeId: string) => `p:${nodeId}`;
export const membershipPayload = (nodeId: string) => `m:${nodeId}`;
export const joinedData = (nodeId: string) => `j:${nodeId}`;
export const quizData = (nodeId: string, optionId: string) => `q:${nodeId}:${optionId}`;
export const languageData = (nodeId: string, code: string) => `l:${nodeId}:${code}`;

/** Data of the stand-in button a one-tap message is left with after its tap: it does nothing */
export const TAPPED_DATA = 'x';

/** Whether `data` is a button of a one-tap message (see messageNodeSchema), whose buttons work once */
export function isOneTap(flow: Flow, data: string): boolean {
  const [tag, nodeId, buttonId] = data.split(':');
  if (tag !== 'b' || !nodeId) return false;
  const node = flow.nodes.find((n) => n.id === nodeId);
  return node?.type === 'message' && !!node.oneTap && node.buttonStyle !== 'keyboard' && !!node.buttons?.some((b) => b.id === buttonId);
}

type Translate = (text: string, translations?: Record<string, string>) => string;

/**
 * The language to talk in: the one the person picked, else their Telegram app's
 * language if the bot speaks it, else the bot's main language.
 */
export function currentLanguage(languages: string[], vars: Record<string, string>): string | undefined {
  if (vars.lang && languages.includes(vars.lang)) return vars.lang;
  const app = vars.language_code?.slice(0, 2).toLowerCase();
  if (app && languages.includes(app)) return app;
  return languages[0];
}

export function newSession(vars: Record<string, string> = {}): Session {
  return { nodeId: null, vars };
}

export function step(flow: Flow, session: Session, event: FlowEvent, options: StepOptions = {}): StepResult {
  const nodes = new Map(flow.nodes.map((n) => [n.id, n]));
  const vars = { ...session.vars };
  const actions: Action[] = [];
  const unhandled: StepResult = { handled: false, actions: [], session };
  const random = options.random ?? Math.random;
  const languages = flowLanguages(flow);
  // Main-language text unless a translation exists for the person's language
  const tr: Translate = (text, translations) => {
    const lang = currentLanguage(languages, vars);
    return (lang && lang !== languages[0] && translations?.[lang]?.trim()) || text;
  };

  const visited: string[] = [];
  const run = (startId: string | undefined): StepResult => {
    const parkedOn = advance(nodes, startId, vars, actions, random, tr, visited);
    return { handled: true, actions, session: { nodeId: parkedOn, vars }, visited };
  };

  if (event.kind === 'text') {
    const command = parseCommand(event.text);
    if (command) {
      const name = command.name.toLowerCase();
      const start = flow.nodes.find((n) => n.type === 'start' && n.trigger.toLowerCase() === name);
      if (start && start.type === 'start') {
        if (command.arg) vars.start_param = command.arg;
        visited.push(start.id);
        return run(start.next);
      }
    }

    const current = session.nodeId ? nodes.get(session.nodeId) : undefined;

    // A person is handling this chat: the bot stays quiet (commands above still work)
    if (current?.type === 'human') return { handled: true, actions: [], session };

    // Keyboard buttons arrive as plain text with the button's label. Prefer the
    // keyboard the user was just shown, then any keyboard in the flow.
    const pressed = findKeyboardButton(flow, current, event.text);
    if (pressed) {
      vars.last_choice = pressed.label;
      return run(pressed.next);
    }

    if (current?.type === 'question') {
      const value = normalizeInput(event.text, current.inputType);
      if (value === null) {
        actions.push({ type: 'send', text: current.errorText ?? defaultError(current.inputType) });
        return { handled: true, actions, session: { nodeId: current.id, vars } };
      }
      vars[current.variable] = value;
      return run(current.next);
    }

    const byKeyword = findKeyword(flow, event.text);
    if (byKeyword) {
      visited.push(byKeyword.id);
      return run(byKeyword.next);
    }
    return unhandled;
  }

  if (event.kind === 'callback') {
    // Buttons encode their own location, so menus keep working after the user
    // has moved on to another part of the flow.
    const [tag, nodeId, buttonId] = event.data.split(':');
    // "I've joined" under a Must-join block: check again
    if (tag === 'j' && nodeId) {
      const node = nodes.get(nodeId);
      if (node?.type !== 'subscribe') return unhandled;
      actions.push({ type: 'checkJoin', nodeId: node.id, channel: node.channel });
      return { handled: true, actions, session: { nodeId: node.id, vars } };
    }
    if (tag === 'l' && nodeId && buttonId) {
      const node = nodes.get(nodeId);
      if (node?.type !== 'language' || !node.languages.some((l) => l.code === buttonId)) return unhandled;
      vars.lang = buttonId;
      return run(node.next);
    }
    if (tag === 'q' && nodeId && buttonId) {
      const node = nodes.get(nodeId);
      const option = node?.type === 'quiz' ? node.options.find((o) => o.id === buttonId) : undefined;
      if (node?.type !== 'quiz' || !option) return unhandled;
      // Each question counts once: answers to a question already left behind are ignored
      if (session.nodeId !== node.id) return { handled: true, actions: [], session };
      const right = option.id === node.correct;
      vars.score = String(Number(vars.score ?? 0) + (right ? 1 : 0));
      vars.quiz_total = String(Number(vars.quiz_total ?? 0) + 1);
      vars.last_choice = option.label;
      const right_ = node.options.find((o) => o.id === node.correct)!;
      const answer = tr(right_.label, right_.translations);
      const verdict = right ? '✅ Correct!' : `❌ Not quite. The answer is: ${answer}`;
      actions.push({ type: 'send', text: [verdict, node.explanation ? interpolate(node.explanation, vars) : ''].filter(Boolean).join('\n\n') });
      return run(node.next);
    }
    if (tag !== 'b' || !nodeId || !buttonId) return unhandled;
    const node = nodes.get(nodeId);
    if (node?.type !== 'message') return unhandled;
    const button = node.buttons?.find((b) => b.id === buttonId);
    if (!button) return unhandled;
    vars.last_choice = button.label;
    return run(button.next);
  }

  if (event.kind === 'resume') {
    // Only continue if the person is still waiting here (a command may have moved them on)
    const node = nodes.get(event.nodeId);
    if (node?.type !== 'wait' || session.nodeId !== node.id) return unhandled;
    return run(node.next);
  }

  if (event.kind === 'joined') {
    const node = nodes.get(event.nodeId);
    if (node?.type !== 'subscribe' || session.nodeId !== node.id) return unhandled;
    if (event.member) return run(node.next);
    actions.push({
      type: 'send',
      text: interpolate(node.text, vars),
      buttons: [
        { label: 'Join', url: `https://t.me/${node.channel.slice(1)}` },
        { label: "✅ I've joined", data: joinedData(node.id) },
      ],
      keyboard: 'inline',
    });
    return { handled: true, actions, session: { nodeId: node.id, vars } };
  }

  if (event.kind === 'response') {
    const node = nodes.get(event.nodeId);
    if (node?.type !== 'request' || session.nodeId !== node.id) return unhandled;
    Object.assign(vars, event.values);
    vars.response_status = String(event.status);
    return run(event.ok ? node.next : node.elseNext);
  }

  // Successful payment
  const [tag, nodeId] = event.payload.split(':');
  const node = nodeId ? nodes.get(nodeId) : undefined;
  if (tag === 'm' && node?.type === 'membership') {
    vars.member = 'true';
    return run(node.next);
  }
  if (tag !== 'p' || node?.type !== 'payment') return unhandled;
  vars.paid = 'true';
  return run(node.next);
}

/** Walks automatic nodes from `id` and returns the node the user is parked on. */
function advance(
  nodes: Map<string, FlowNode>,
  id: string | undefined,
  vars: Record<string, string>,
  actions: Action[],
  random: () => number,
  tr: Translate,
  visited: string[],
): string | null {
  for (let i = 0; i < MAX_STEPS && id; i++) {
    const node = nodes.get(id);
    if (!node) return null;
    visited.push(node.id);

    switch (node.type) {
      case 'start':
        id = node.next;
        break;

      case 'message': {
        const buttons = node.buttons ?? [];
        const reply = node.buttonStyle === 'keyboard';
        actions.push({
          type: 'send',
          text: interpolateRich(tr(node.text, node.translations), vars),
          rich: true,
          imageUrl: node.imageUrl,
          buttons: buttons.length
            ? buttons.map((b) =>
                b.openOwnApp
                  ? { label: tr(b.label, b.translations), ownApp: true }
                  : b.url
                    ? { label: tr(b.label, b.translations), url: b.url, app: b.openAsApp || undefined }
                    : { label: tr(b.label, b.translations), data: reply ? undefined : callbackData(node.id, b.id) },
              )
            : undefined,
          keyboard: buttons.length ? (reply ? 'reply' : 'inline') : undefined,
          oneTap: (node.oneTap && !reply) || undefined,
        });
        if (buttons.some((b) => !b.url && !b.openOwnApp)) return node.id;
        id = node.next;
        break;
      }

      case 'question':
        actions.push({ type: 'send', text: interpolateRich(tr(node.text, node.translations), vars), rich: true });
        return node.id;

      case 'language':
        actions.push({
          type: 'send',
          text: interpolate(node.text, vars),
          buttons: node.languages.map((l) => ({ label: l.label, data: languageData(node.id, l.code) })),
          keyboard: 'inline',
        });
        return node.id;

      case 'condition':
        // The value can be a saved value too: "hp is more than {{ehp}}"
        id = evaluate(node.operator, vars[node.variable], node.value === undefined ? undefined : interpolate(node.value, vars)) ? node.next : node.elseNext;
        break;

      case 'form': {
        const data: Record<string, string> = {};
        for (const field of node.fields) data[field] = vars[field] ?? '';
        actions.push({ type: 'submit', formName: node.formName, data });
        if (node.successText) actions.push({ type: 'send', text: interpolate(node.successText, vars) });
        id = node.next;
        break;
      }

      case 'payment':
        actions.push({
          type: 'invoice',
          title: interpolate(node.title, vars),
          description: interpolate(node.description, vars),
          amount: node.amount,
          currency: node.currency,
          payload: paymentPayload(node.id),
        });
        return node.id;

      case 'tag':
        actions.push({ type: 'tag', add: node.add ?? [], remove: node.remove ?? [] });
        id = node.next;
        break;

      case 'notify':
        actions.push({ type: 'notify', text: interpolate(node.text, vars) });
        id = node.next;
        break;

      case 'listAdd':
        actions.push({ type: 'listAdd', list: node.list, text: interpolate(node.text, vars) });
        if (node.successText) actions.push({ type: 'send', text: interpolate(node.successText, vars) });
        id = node.next;
        break;

      case 'listShow':
        actions.push({
          type: 'listShow',
          nodeId: node.id,
          list: node.list,
          title: node.title ? interpolate(node.title, vars) : undefined,
          emptyText: node.emptyText ? interpolate(node.emptyText, vars) : undefined,
        });
        id = node.next;
        break;

      case 'webhook': {
        const data: Record<string, string> = {};
        const keys = node.fields?.length ? node.fields : Object.keys(vars);
        for (const key of keys) data[key] = vars[key] ?? '';
        actions.push({ type: 'webhook', url: node.url, data });
        id = node.next;
        break;
      }

      case 'request':
        actions.push({
          type: 'request',
          nodeId: node.id,
          method: node.method,
          // Values go into the address percent-encoded and into the body JSON-escaped, so they can't change its shape
          url: node.url.replace(VARIABLE, (_, name: string) => encodeURIComponent(vars[name] ?? '')),
          headers: Object.fromEntries((node.headers ?? []).map((h) => [h.name, interpolate(h.value, vars)])),
          body: node.method === 'POST' && node.body ? node.body.replace(VARIABLE, (_, name: string) => JSON.stringify(vars[name] ?? '').slice(1, -1)) : undefined,
          save: node.save ?? [],
        });
        return node.id;

      case 'human':
        actions.push({ type: 'handoff', text: node.text ? interpolate(node.text, vars) : undefined });
        return node.id;

      case 'random': {
        const total = node.branches.reduce((sum, b) => sum + b.weight, 0);
        let roll = random() * total;
        const branch = node.branches.find((b) => (roll -= b.weight) < 0) ?? node.branches[node.branches.length - 1]!;
        vars.last_choice = branch.label;
        id = branch.next;
        break;
      }

      case 'dice': {
        const dice = Array.from({ length: node.count }, () => 1 + Math.floor(random() * node.sides));
        const bonus = node.bonus ?? 0;
        vars[node.variable] = String(dice.reduce((sum, d) => sum + d, 0) + bonus);
        vars[`${node.variable}_detail`] = dice.join(' + ') + (bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : '');
        if (node.text) actions.push({ type: 'send', text: interpolateRich(node.text, vars), rich: true });
        id = node.next;
        break;
      }

      case 'setvar': {
        const value = interpolate(node.value, vars).trim();
        if (node.mode === 'set') {
          vars[node.variable] = value;
        } else {
          const change = Number(value);
          let total = (Number(vars[node.variable]) || 0) + (Number.isFinite(change) ? (node.mode === 'add' ? change : -change) : 0);
          // The limits may be saved values too, e.g. a hero's maximum hit points
          const min = limitOf(node.min, vars);
          const max = limitOf(node.max, vars);
          if (min !== undefined) total = Math.max(min, total);
          if (max !== undefined) total = Math.min(max, total);
          // Rounded so 0.1 + 0.2 stays 0.3
          vars[node.variable] = String(Math.round(total * 1_000_000) / 1_000_000);
        }
        if (node.text) actions.push({ type: 'send', text: interpolateRich(node.text, vars), rich: true });
        id = node.next;
        break;
      }

      case 'wait':
        actions.push({ type: 'wait', nodeId: node.id, delayMs: waitMs(node.amount, node.unit) });
        return node.id;

      case 'membership':
        actions.push({
          type: 'membershipInvoice',
          nodeId: node.id,
          title: interpolate(node.title, vars),
          description: interpolate(node.description, vars),
          amount: node.amount,
          payload: membershipPayload(node.id),
        });
        return node.id;

      case 'quiz':
        if (node.resetScore) {
          vars.score = '0';
          vars.quiz_total = '0';
        }
        actions.push({
          type: 'send',
          text: interpolate(tr(node.text, node.translations), vars),
          imageUrl: node.imageUrl,
          buttons: node.options.map((o) => ({ label: tr(o.label, o.translations), data: quizData(node.id, o.id) })),
          keyboard: 'inline',
        });
        return node.id;

      case 'subscribe':
        actions.push({ type: 'checkJoin', nodeId: node.id, channel: node.channel });
        return node.id;

      case 'end':
        return null;
    }
  }
  return null;
}

/** A Command block whose keywords appear in the message as whole words. */
function findKeyword(flow: Flow, text: string) {
  const words = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  for (const node of flow.nodes) {
    if (node.type !== 'start' || !node.keywords?.length) continue;
    for (const keyword of node.keywords) {
      const k = keyword.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      if (k && words.includes(` ${k} `)) return node;
    }
  }
  return undefined;
}

function findKeyboardButton(flow: Flow, current: FlowNode | undefined, text: string) {
  const label = text.trim().toLowerCase();
  const keyboards = flow.nodes.filter(
    (n): n is Extract<FlowNode, { type: 'message' }> => n.type === 'message' && n.buttonStyle === 'keyboard',
  );
  const ordered = [...keyboards.filter((n) => n.id === current?.id), ...keyboards.filter((n) => n.id !== current?.id)];
  for (const node of ordered) {
    // Keyboard buttons send their label back, in whichever language it was shown
    const button = node.buttons?.find(
      (b) => !b.url && [b.label, ...Object.values(b.translations ?? {})].some((l) => l.trim().toLowerCase() === label),
    );
    if (button) return button;
  }
  return undefined;
}

/** Like `interpolate`, for a text that may have bold, italic and the like: what people answered can't format the message */
export function interpolateRich(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g, (_, name: string) => escapeRich(vars[name] ?? ''));
}

const VARIABLE = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;

/**
 * A value from a JSON answer by dotted path: "order.status", "items.0.name". Objects and lists come back
 * as JSON, everything is cut to 1,000 characters, and a missing path gives "".
 */
export function valueAtPath(data: unknown, path: string): string {
  let current: unknown = data;
  for (const key of path.split('.').map((k) => k.trim()).filter(Boolean)) {
    if (current === null || typeof current !== 'object') return '';
    current = (current as Record<string, unknown>)[key];
  }
  if (current === undefined || current === null) return '';
  return (typeof current === 'object' ? JSON.stringify(current) : String(current)).slice(0, 1000);
}

export function interpolate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g, (_, name: string) => vars[name] ?? '');
}

function parseCommand(text: string): { name: string; arg?: string } | null {
  const match = /^(\/[a-zA-Z0-9_]+)(?:@\w+)?(?:\s+(.+))?$/s.exec(text.trim());
  if (!match) return null;
  return { name: match[1]!, arg: match[2]?.trim() };
}

function normalizeInput(raw: string, type: InputType): string | null {
  const text = raw.trim();
  if (!text) return null;
  switch (type) {
    case 'number': {
      const n = Number(text.replace(',', '.'));
      return Number.isFinite(n) ? String(n) : null;
    }
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? text.toLowerCase() : null;
    case 'phone': {
      const digits = text.replace(/[\s()-]/g, '');
      return /^\+?\d{7,15}$/.test(digits) ? digits : null;
    }
    default:
      return text;
  }
}

function defaultError(type: InputType): string {
  switch (type) {
    case 'number':
      return 'Please send a number.';
    case 'email':
      return 'Please send a valid email address.';
    case 'phone':
      return 'Please send a valid phone number.';
    default:
      return 'Please send a text reply.';
  }
}

/** A range limit of a Set a value block: a number, or text with saved values in it; nothing when it is not a number */
function limitOf(limit: number | string | undefined, vars: Record<string, string>): number | undefined {
  if (limit === undefined) return undefined;
  const value = typeof limit === 'number' ? limit : Number(interpolate(limit, vars));
  return Number.isFinite(value) ? value : undefined;
}

function evaluate(op: string, actual: string | undefined, expected = ''): boolean {
  switch (op) {
    case 'exists':
      return actual !== undefined && actual !== '';
    case 'equals':
      return (actual ?? '').toLowerCase() === expected.toLowerCase();
    case 'contains':
      return (actual ?? '').toLowerCase().includes(expected.toLowerCase());
    case 'gt':
      return Number(actual) > Number(expected);
    case 'lt':
      return Number(actual) < Number(expected);
    default:
      return false;
  }
}
