import { Flag, MessageSquare, HelpCircle, GitBranch, ClipboardList, Star, Square, type LucideIcon } from 'lucide-react';
import type { FlowNode, NodeType } from '@hob/flow';

export interface BlockMeta {
  label: string;
  hint: string;
  icon: LucideIcon;
  /** Tailwind classes for the block's accent */
  accent: string;
}

// Labels are written as what the bot does, so the canvas reads like a script
export const BLOCKS: Record<NodeType, BlockMeta> = {
  start: { label: 'Command', hint: 'Starts when someone sends a /command', icon: Flag, accent: 'bg-hob-indigo text-white' },
  message: { label: 'Send message', hint: 'Text or picture, with optional buttons', icon: MessageSquare, accent: 'bg-sky-100 text-sky-800' },
  question: { label: 'Ask a question', hint: 'Waits for a reply and remembers it', icon: HelpCircle, accent: 'bg-amber-100 text-amber-800' },
  condition: { label: 'Check an answer', hint: 'Go one way or another', icon: GitBranch, accent: 'bg-violet-100 text-violet-800' },
  form: { label: 'Save answers', hint: 'Adds a row to Submissions', icon: ClipboardList, accent: 'bg-emerald-100 text-emerald-800' },
  payment: { label: 'Take payment', hint: 'Charge in Telegram Stars', icon: Star, accent: 'bg-hob-gold/30 text-yellow-900' },
  end: { label: 'End', hint: 'Stop the conversation here', icon: Square, accent: 'bg-gray-200 text-gray-700' },
};

export const PALETTE: NodeType[] = ['start', 'message', 'question', 'condition', 'form', 'payment', 'end'];

export const newId = () => Math.random().toString(36).slice(2, 8);

export function createBlock(type: NodeType, position: { x: number; y: number }, existing: FlowNode[] = []): FlowNode {
  const id = newId();
  switch (type) {
    case 'start': {
      const taken = new Set(existing.flatMap((n) => (n.type === 'start' ? [n.trigger.toLowerCase()] : [])));
      const trigger = ['/start', '/menu', '/help'].find((t) => !taken.has(t)) ?? `/command${taken.size + 1}`;
      return { id, type, position, trigger, description: '' };
    }
    case 'message':
      return { id, type, position, text: 'New message' };
    case 'question':
      return { id, type, position, text: 'What is your name?', variable: 'name', inputType: 'text' };
    case 'condition':
      return { id, type, position, variable: 'name', operator: 'exists' };
    case 'form':
      return { id, type, position, formName: 'Leads', fields: ['name'], successText: 'Thanks, we got it!' };
    case 'payment':
      return { id, type, position, title: 'Order', description: 'Describe what the customer pays for', amount: 50, currency: 'XTR' };
    case 'end':
      return { id, type, position };
  }
}

export interface OutHandle {
  /** 'next' | 'else' | `btn:<buttonId>` */
  id: string;
  label: string;
  target?: string;
}

/** The outgoing connection points a block exposes in the editor. */
export function outHandles(node: FlowNode): OutHandle[] {
  switch (node.type) {
    case 'end':
      return [];
    case 'message': {
      const clickable = (node.buttons ?? []).filter((b) => !b.url);
      if (clickable.length) return clickable.map((b) => ({ id: `btn:${b.id}`, label: b.label, target: b.next }));
      return [{ id: 'next', label: '', target: node.next }];
    }
    case 'condition':
      return [
        { id: 'next', label: 'yes', target: node.next },
        { id: 'else', label: 'no', target: node.elseNext },
      ];
    case 'payment':
      return [{ id: 'next', label: 'paid', target: node.next }];
    default:
      return [{ id: 'next', label: '', target: node.next }];
  }
}

/** Returns a copy of `node` with the given handle pointing at `target` (or cleared). */
export function connect(node: FlowNode, handle: string, target: string | undefined): FlowNode {
  if (node.type === 'end') return node;
  if (handle.startsWith('btn:') && node.type === 'message') {
    const buttonId = handle.slice(4);
    return { ...node, buttons: (node.buttons ?? []).map((b) => (b.id === buttonId ? { ...b, next: target } : b)) };
  }
  if (handle === 'else' && node.type === 'condition') return { ...node, elseNext: target };
  return { ...node, next: target };
}

export const OPERATOR_TEXT: Record<string, string> = {
  equals: 'is',
  contains: 'contains',
  exists: 'was answered',
  gt: 'is more than',
  lt: 'is less than',
};

export function summary(node: FlowNode): string {
  switch (node.type) {
    case 'start':
      return node.description ? `${node.trigger} · ${node.description}` : node.trigger;
    case 'message':
      return `${node.imageUrl ? '🖼 ' : ''}${node.text}`;
    case 'question':
      return node.text;
    case 'condition':
      return `If ${node.variable} ${OPERATOR_TEXT[node.operator]}${node.operator === 'exists' ? '' : ` "${node.value ?? ''}"`}`;
    case 'form':
      return `${node.formName}: ${node.fields.join(', ')}`;
    case 'payment':
      return `${node.title} · ${node.amount} ⭐`;
    case 'end':
      return 'End of conversation';
  }
}

/** Gives blocks without a saved position a tidy top-down layout, layered by distance from a Start block. */
export function layout(blocks: FlowNode[]): FlowNode[] {
  if (blocks.every((b) => b.position)) return blocks;
  const byId = new Map(blocks.map((b) => [b.id, b]));
  const depth = new Map<string, number>();
  const queue = blocks.filter((b) => b.type === 'start').map((b) => b.id);
  queue.forEach((id) => depth.set(id, 0));
  while (queue.length) {
    const id = queue.shift()!;
    for (const h of outHandles(byId.get(id)!)) {
      if (h.target && byId.has(h.target) && !depth.has(h.target)) {
        depth.set(h.target, depth.get(id)! + 1);
        queue.push(h.target);
      }
    }
  }
  const maxDepth = Math.max(0, ...depth.values());
  const rows = new Map<number, number>();
  return blocks.map((b) => {
    if (b.position) return b;
    const row = depth.get(b.id) ?? maxDepth + 1;
    const col = rows.get(row) ?? 0;
    rows.set(row, col + 1);
    return { ...b, position: { x: col * 300, y: row * 200 } };
  });
}
