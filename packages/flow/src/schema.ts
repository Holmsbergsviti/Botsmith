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

export const buttonSchema = z.object({
  id,
  label: z.string().min(1).max(64),
  next: id.optional(),
  url: z.string().url().optional(),
});

export const startNodeSchema = z.object({
  ...base,
  type: z.literal('start'),
  // Slash command that enters the flow, e.g. "/start" or "/menu"
  trigger: z.string().regex(/^\/[a-zA-Z0-9_]{1,32}$/),
  next: id.optional(),
});

export const messageNodeSchema = z.object({
  ...base,
  type: z.literal('message'),
  text: z.string().min(1).max(4096),
  // With buttons the flow waits for a click; without, it continues to `next`.
  buttons: z.array(buttonSchema).max(12).optional(),
  next: id.optional(),
});

export const inputTypes = ['text', 'number', 'email', 'phone'] as const;

export const questionNodeSchema = z.object({
  ...base,
  type: z.literal('question'),
  text: z.string().min(1).max(4096),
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
export type ConditionOperator = (typeof conditionOperators)[number];

/** Every node id a node can lead to. */
export function outgoing(node: FlowNode): string[] {
  const out: (string | undefined)[] = [];
  switch (node.type) {
    case 'end':
      break;
    case 'message':
      out.push(node.next, ...(node.buttons ?? []).map((b) => b.next));
      break;
    case 'condition':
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
      text: 'Welcome, {{first_name}}! Built with House of Bots.',
      position: { x: 0, y: 160 },
    },
  ],
};
