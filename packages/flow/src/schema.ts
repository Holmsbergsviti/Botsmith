import { z } from 'zod';

// A flow is a list of nodes. Edges are not stored separately: each node points
// at the next node by id (`next`, a button's `next`, `elseNext`, ...), so the
// graph has a single source of truth and the editor derives its arrows from it.

const id = z.string().min(1).max(24);
const position = z.object({ x: z.number(), y: z.number() });

const base = {
  id,
  position: position.optional(),
};

// Two-letter language code (ISO 639-1), as Telegram reports it
export const langCode = z.string().regex(/^[a-z]{2}$/, 'Use a two-letter language code like en');
// Text in other languages, by language code; the main text is the bot's first language
const translations = (max: number) => z.record(langCode, z.string().max(max)).optional();

export const buttonSchema = z.object({
  id,
  label: z.string().min(1).max(64),
  translations: translations(64),
  next: id.optional(),
  url: z.string().url().optional(),
  // Open `url` as a Telegram Mini App inside Telegram instead of the browser
  openAsApp: z.boolean().optional(),
  // Open this bot's own Mini App. No link to type: Botsmith fills it in when the message is sent.
  openOwnApp: z.boolean().optional(),
});

// inline: buttons attached under the message. keyboard: buttons that replace the
// phone keyboard under the input field and stay there until another keyboard is sent.
export const buttonStyles = ['inline', 'keyboard'] as const;

export const startNodeSchema = z.object({
  ...base,
  type: z.literal('start'),
  // Slash command that enters the flow, e.g. "/start" or "/menu"
  trigger: z.string().regex(/^\/[a-zA-Z0-9_]{1,32}$/),
  // Shown next to the command in Telegram's "/" menu
  description: z.string().max(256).optional(),
  // Also start when a message contains one of these words, e.g. "price", "hours"
  keywords: z.array(z.string().min(1).max(60)).max(30).optional(),
  next: id.optional(),
});

export const messageNodeSchema = z.object({
  ...base,
  type: z.literal('message'),
  text: z.string().min(1).max(4096),
  translations: translations(4096),
  imageUrl: z.string().url().optional(),
  // With buttons the flow waits for a click; without, it continues to `next`.
  buttons: z.array(buttonSchema).max(12).optional(),
  buttonStyle: z.enum(buttonStyles).optional(),
  // After a tap, the buttons under this message turn into "✓ <choice>", so an old message
  // can't be tapped again (a fight that's over, an answer already given). For games.
  oneTap: z.boolean().optional(),
  next: id.optional(),
});

export const inputTypes = ['text', 'number', 'email', 'phone'] as const;

export const questionNodeSchema = z.object({
  ...base,
  type: z.literal('question'),
  text: z.string().min(1).max(4096),
  translations: translations(4096),
  variable: z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]{0,31}$/),
  inputType: z.enum(inputTypes).default('text'),
  errorText: z.string().max(1024).optional(),
  next: id.optional(),
});

export const conditionOperators = ['equals', 'contains', 'exists', 'gt', 'lt'] as const;

export const conditionNodeSchema = z.object({
  ...base,
  type: z.literal('condition'),
  variable: z.string().min(1),
  operator: z.enum(conditionOperators),
  value: z.string().optional(),
  next: id.optional(),
  elseNext: id.optional(),
});

export const formNodeSchema = z.object({
  ...base,
  type: z.literal('form'),
  formName: z.string().min(1).max(64),
  // Variables (collected by question nodes) to store in the submission
  fields: z.array(z.string()).min(1),
  successText: z.string().max(4096).optional(),
  next: id.optional(),
});

export const paymentNodeSchema = z.object({
  ...base,
  type: z.literal('payment'),
  title: z.string().min(1).max(32),
  description: z.string().min(1).max(255),
  // Telegram Stars (XTR) amount; Stars need no payment provider token.
  amount: z.number().int().positive().max(100000),
  currency: z.literal('XTR').default('XTR'),
  next: id.optional(),
});

// A monthly Telegram Stars subscription. Paying members can be let into a private
// channel or group the bot is an admin of, and are removed when they stop paying.
export const membershipNodeSchema = z.object({
  ...base,
  type: z.literal('membership'),
  title: z.string().min(1).max(32),
  description: z.string().min(1).max(255),
  // Stars per 30 days
  amount: z.number().int().positive().max(10000),
  // Botsmith id of a connected channel or group to invite members to (optional)
  chatId: z.string().max(40).optional(),
  next: id.optional(),
});

const tagName = z.string().regex(/^[\p{L}\p{N}_-]{1,32}$/u, 'Tags can use letters, numbers, - and _');

// Labels people (e.g. customer, vip) so broadcasts can target them
export const tagNodeSchema = z.object({
  ...base,
  type: z.literal('tag'),
  add: z.array(tagName).max(10).optional(),
  remove: z.array(tagName).max(10).optional(),
  next: id.optional(),
});

// Sends the bot owner a Telegram message (needs the owner to link their chat)
export const notifyNodeSchema = z.object({
  ...base,
  type: z.literal('notify'),
  text: z.string().min(1).max(2000),
  next: id.optional(),
});

// POSTs collected answers to another service (Zapier, Make, a CRM, ...)
export const webhookNodeSchema = z.object({
  ...base,
  type: z.literal('webhook'),
  url: z.string().url().startsWith('https://', 'Use an https:// address'),
  // Variables to send; empty means all of them
  fields: z.array(z.string()).max(30).optional(),
  next: id.optional(),
});

export const requestMethods = ['GET', 'POST'] as const;

// Calls another service and uses its answer: looks up an order, a price, the weather. Saved values
// come from the JSON answer by path ("data.items.0.name"); "worked" runs on a 2xx answer, "failed"
// on anything else. The address and body can use {{variables}}. Only public https addresses are called.
export const requestNodeSchema = z.object({
  ...base,
  type: z.literal('request'),
  method: z.enum(requestMethods),
  url: z.string().min(1).max(1000).startsWith('https://', 'Use an https:// address'),
  // JSON sent with POST; {{variables}} inside are filled in and escaped
  body: z.string().max(4000).optional(),
  // E.g. Authorization: Bearer <key>. Stored with the flow, so anyone who can edit the bot can see them
  headers: z.array(z.object({ name: z.string().regex(/^[A-Za-z0-9-]{1,64}$/, 'Header names use letters, digits and -'), value: z.string().max(1000) })).max(10).optional(),
  save: z.array(z.object({ path: z.string().max(200), variable: z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]{0,31}$/) })).max(20).optional(),
  next: id.optional(),
  elseNext: id.optional(),
});

// Pauses the bot for this person so a human can reply from the inbox
export const humanNodeSchema = z.object({
  ...base,
  type: z.literal('human'),
  text: z.string().max(1000).optional(),
});

export const randomNodeSchema = z.object({
  ...base,
  type: z.literal('random'),
  branches: z
    .array(z.object({ id, label: z.string().min(1).max(30), weight: z.number().int().min(1).max(100), next: id.optional() }))
    .min(2)
    .max(6),
});

const variableName = z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]{0,31}$/);

// Rolls dice (like 1d20 or 2d6+3) and sends the result. The total is kept in `variable` and the dice
// one by one in `<variable>_detail` ("4 + 6 + 2"), so later blocks can check them or show them.
export const diceNodeSchema = z.object({
  ...base,
  type: z.literal('dice'),
  count: z.number().int().min(1).max(20),
  sides: z.number().int().min(2).max(1000),
  bonus: z.number().int().min(-100).max(100).optional(),
  variable: variableName,
  // Sent with the result; {{roll}} (or the variable's name) is the total. Leave it out to roll silently.
  text: z.string().max(4096).optional(),
  next: id.optional(),
});

export const setvarModes = ['set', 'add', 'subtract'] as const;

// Remembers a value for this person (hit points, gold, a faction) and changes it later: set it, or add to
// or subtract from a number. The value can use variables, e.g. {{roll}}. Add and subtract can keep it within a range.
export const setvarNodeSchema = z.object({
  ...base,
  type: z.literal('setvar'),
  variable: variableName,
  mode: z.enum(setvarModes),
  // A number, a word, or longer text (a character's backstory) with saved values in it
  value: z.string().max(1000),
  // A number, or a saved value like {{maxhp}}
  min: z.union([z.number().int().min(-1_000_000).max(1_000_000), z.string().min(1).max(40)]).optional(),
  max: z.union([z.number().int().min(-1_000_000).max(1_000_000), z.string().min(1).max(40)]).optional(),
  // Sent after the change, e.g. "💔 You have {{hp}} hit points left"
  text: z.string().max(1000).optional(),
  next: id.optional(),
});

export const waitUnits = ['minutes', 'hours', 'days'] as const;

// Pauses the conversation, then continues on its own later (follow-ups, reminders)
export const waitNodeSchema = z.object({
  ...base,
  type: z.literal('wait'),
  amount: z.number().int().min(1).max(365),
  unit: z.enum(waitUnits),
  next: id.optional(),
});

// Lets the person pick the bot's language. The languages listed here are the ones the
// bot speaks; the first is the main one, written in each block's own text.
export const languageNodeSchema = z.object({
  ...base,
  type: z.literal('language'),
  text: z.string().min(1).max(1000),
  languages: z.array(z.object({ code: langCode, label: z.string().min(1).max(32) })).min(2).max(10),
  next: id.optional(),
});

// A multiple-choice question with a right answer. Keeps {{score}} and {{quiz_total}}.
export const quizNodeSchema = z.object({
  ...base,
  type: z.literal('quiz'),
  text: z.string().min(1).max(4096),
  translations: translations(4096),
  imageUrl: z.string().url().optional(),
  options: z.array(z.object({ id, label: z.string().min(1).max(64), translations: translations(64) })).min(2).max(10),
  // Id of the right option
  correct: id,
  // Shown after answering, right or wrong
  explanation: z.string().max(1000).optional(),
  // First question of a quiz: start counting the score from zero
  resetScore: z.boolean().optional(),
  next: id.optional(),
});

// Lets the person continue only once they've joined a channel or group (the bot must be an admin there)
export const subscribeNodeSchema = z.object({
  ...base,
  type: z.literal('subscribe'),
  channel: z.string().regex(/^@[A-Za-z0-9_]{4,32}$/, 'Enter the channel as @username'),
  text: z.string().min(1).max(4096),
  next: id.optional(),
});

const listName = z.string().trim().min(1).max(40);

// Saves something to one of the person's own lists (films to watch, wishes, notes). The list is
// per person and per bot; the text can use variables, e.g. {{film}}.
export const listAddNodeSchema = z.object({
  ...base,
  type: z.literal('listAdd'),
  list: listName,
  text: z.string().min(1).max(500),
  // Sent after saving
  successText: z.string().max(1000).optional(),
  next: id.optional(),
});

// Shows the person their saved list, with buttons to tick items off, edit, move, remove and add
export const listShowNodeSchema = z.object({
  ...base,
  type: z.literal('listShow'),
  list: listName,
  title: z.string().max(200).optional(),
  emptyText: z.string().max(500).optional(),
  // Asked when the person presses ➕ or ✏️ under the list
  addPrompt: z.string().max(300).optional(),
  editPrompt: z.string().max(300).optional(),
  next: id.optional(),
});

export const endNodeSchema = z.object({
  ...base,
  type: z.literal('end'),
});

export const nodeSchema = z.discriminatedUnion('type', [
  startNodeSchema,
  messageNodeSchema,
  questionNodeSchema,
  conditionNodeSchema,
  formNodeSchema,
  paymentNodeSchema,
  tagNodeSchema,
  notifyNodeSchema,
  webhookNodeSchema,
  requestNodeSchema,
  humanNodeSchema,
  randomNodeSchema,
  diceNodeSchema,
  setvarNodeSchema,
  waitNodeSchema,
  subscribeNodeSchema,
  quizNodeSchema,
  membershipNodeSchema,
  languageNodeSchema,
  listAddNodeSchema,
  listShowNodeSchema,
  endNodeSchema,
]);

export const flowSchema = z
  .object({
    version: z.literal(1),
    nodes: z.array(nodeSchema).max(500),
  })
  .superRefine((flow, ctx) => {
    const ids = new Set<string>();
    for (const node of flow.nodes) {
      if (ids.has(node.id)) {
        ctx.addIssue({ code: 'custom', message: `Duplicate node id "${node.id}"` });
      }
      ids.add(node.id);
    }
    const triggers = new Set<string>();
    for (const node of flow.nodes) {
      if (node.type !== 'start') continue;
      if (triggers.has(node.trigger)) {
        ctx.addIssue({ code: 'custom', message: `Two start blocks use ${node.trigger}` });
      }
      triggers.add(node.trigger);
    }
    for (const node of flow.nodes) {
      if (node.type === 'quiz' && !node.options.some((o) => o.id === node.correct)) {
        ctx.addIssue({ code: 'custom', message: `Quiz "${node.id}" needs a right answer` });
      }
      for (const target of outgoing(node)) {
        if (!ids.has(target)) {
          ctx.addIssue({ code: 'custom', message: `Block "${node.id}" points to missing block "${target}"` });
        }
      }
    }
  });

export type Button = z.infer<typeof buttonSchema>;
export type FlowNode = z.infer<typeof nodeSchema>;
export type NodeType = FlowNode['type'];
export type Flow = z.infer<typeof flowSchema>;
export type InputType = (typeof inputTypes)[number];
export type ButtonStyle = (typeof buttonStyles)[number];
export type WaitUnit = (typeof waitUnits)[number];

/** The languages the bot speaks, from its Choose-language blocks; the first is the main one. */
export function flowLanguages(flow: { nodes: FlowNode[] }): string[] {
  const codes: string[] = [];
  for (const node of flow.nodes) {
    if (node.type !== 'language') continue;
    for (const l of node.languages) if (!codes.includes(l.code)) codes.push(l.code);
  }
  return codes;
}

const UNIT_MS: Record<WaitUnit, number> = { minutes: 60_000, hours: 3_600_000, days: 86_400_000 };
export const waitMs = (amount: number, unit: WaitUnit) => amount * UNIT_MS[unit];
export type ConditionOperator = (typeof conditionOperators)[number];

/** Commands for Telegram's "/" menu (setMyCommands), in flow order. */
export function commandMenu(flow: Flow): { command: string; description: string }[] {
  return flow.nodes.flatMap((n) =>
    n.type === 'start'
      ? [{ command: n.trigger.slice(1).toLowerCase(), description: (n.description || n.trigger).slice(0, 256) }]
      : [],
  );
}

/** Every node id a node can lead to. */
export function outgoing(node: FlowNode): string[] {
  const out: (string | undefined)[] = [];
  switch (node.type) {
    case 'end':
    case 'human':
      break;
    case 'random':
      out.push(...node.branches.map((b) => b.next));
      break;
    case 'message':
      out.push(node.next, ...(node.buttons ?? []).map((b) => b.next));
      break;
    case 'condition':
    case 'request':
      out.push(node.next, node.elseNext);
      break;
    default:
      out.push(node.next);
  }
  return out.filter((x): x is string => !!x);
}

export const emptyFlow: Flow = {
  version: 1,
  nodes: [
    { id: 'start', type: 'start', trigger: '/start', next: 'welcome', position: { x: 0, y: 0 } },
    {
      id: 'welcome',
      type: 'message',
      text: 'Welcome, {{first_name}}! Built with Botsmith.',
      position: { x: 0, y: 160 },
    },
  ],
};
