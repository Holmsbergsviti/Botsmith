import {
  Flag,
  MessageSquare,
  HelpCircle,
  GitBranch,
  ClipboardList,
  Star,
  Square,
  Tag,
  Bell,
  Webhook,
  Globe,
  Headset,
  Shuffle,
  Hourglass,
  UserCheck,
  ListChecks,
  Crown,
  Languages,
  ListPlus,
  ListTodo,
  Dices,
  Calculator,
  type LucideIcon,
} from 'lucide-react';
import type { FlowNode, NodeType } from '@hob/flow';
import { english, type TFn } from '../../i18n';

export interface BlockMeta {
  label: string;
  hint: string;
  icon: LucideIcon;
  /** Tailwind classes for the block's accent */
  accent: string;
}

// Labels are written as what the bot does, so the canvas reads like a script.
// They're English; show them through t() (the Russian is in i18n/ru/flow.ts).
export const BLOCKS: Record<NodeType, BlockMeta> = {
  start: { label: 'Command', hint: 'Starts when someone sends a /command', icon: Flag, accent: 'bg-hob-indigo text-white' },
  message: { label: 'Send message', hint: 'Text or picture, with optional buttons', icon: MessageSquare, accent: 'bg-sky-100 text-sky-800' },
  question: { label: 'Ask a question', hint: 'Waits for a reply and remembers it', icon: HelpCircle, accent: 'bg-amber-100 text-amber-800' },
  condition: { label: 'Check an answer', hint: 'Go one way or another', icon: GitBranch, accent: 'bg-violet-100 text-violet-800' },
  form: { label: 'Save answers', hint: 'Adds a row to Submissions', icon: ClipboardList, accent: 'bg-emerald-100 text-emerald-800' },
  payment: { label: 'Take payment', hint: 'Charge in Telegram Stars', icon: Star, accent: 'bg-hob-gold/30 text-yellow-900' },
  tag: { label: 'Tag person', hint: 'Label people to target broadcasts', icon: Tag, accent: 'bg-pink-100 text-pink-800' },
  notify: { label: 'Notify me', hint: 'Get a Telegram alert from your bot', icon: Bell, accent: 'bg-orange-100 text-orange-800' },
  webhook: { label: 'Send to webhook', hint: 'Pass answers to Sheets, a CRM, Zapier', icon: Webhook, accent: 'bg-slate-200 text-slate-800' },
  request: { label: 'Get data from an API', hint: 'Look up an order, a price or the weather and use the answer', icon: Globe, accent: 'bg-slate-200 text-slate-800' },
  human: { label: 'Talk to a human', hint: 'Pause the bot; you reply from the inbox', icon: Headset, accent: 'bg-teal-100 text-teal-800' },
  wait: { label: 'Wait', hint: 'Pause, then continue later (follow-ups)', icon: Hourglass, accent: 'bg-lime-100 text-lime-800' },
  language: { label: 'Choose language', hint: 'Let people pick the language the bot speaks', icon: Languages, accent: 'bg-blue-100 text-blue-800' },
  quiz: { label: 'Quiz question', hint: 'Multiple choice with a right answer and a score', icon: ListChecks, accent: 'bg-fuchsia-100 text-fuchsia-800' },
  membership: { label: 'Paid membership', hint: 'Monthly Stars subscription, members-only chat', icon: Crown, accent: 'bg-yellow-100 text-yellow-900' },
  subscribe: { label: 'Must join channel', hint: 'Continue only after joining your channel', icon: UserCheck, accent: 'bg-cyan-100 text-cyan-800' },
  listAdd: { label: 'Save to list', hint: "Remember something in the person's own list", icon: ListPlus, accent: 'bg-rose-100 text-rose-800' },
  listShow: { label: 'Show list', hint: 'Show their list: tick off, edit, move, remove, add', icon: ListTodo, accent: 'bg-rose-100 text-rose-800' },
  dice: { label: 'Roll dice', hint: 'd20, 2d6+3 and the like, for games and role play', icon: Dices, accent: 'bg-purple-100 text-purple-800' },
  setvar: { label: 'Set a value', hint: 'Remember hit points, gold or a faction, and change it later', icon: Calculator, accent: 'bg-purple-100 text-purple-800' },
  random: { label: 'Random split', hint: 'A/B tests and giveaways', icon: Shuffle, accent: 'bg-indigo-100 text-indigo-800' },
  end: { label: 'End', hint: 'Stop the conversation here', icon: Square, accent: 'bg-gray-200 text-gray-700' },
};

export const PALETTE_GROUPS: { title: string; types: NodeType[] }[] = [
  { title: 'Conversation', types: ['start', 'message', 'question', 'quiz', 'condition', 'language', 'wait', 'random', 'end'] },
  { title: 'Memory', types: ['listAdd', 'listShow'] },
  { title: 'Games', types: ['dice', 'setvar'] },
  { title: 'Business', types: ['form', 'payment', 'membership', 'tag', 'subscribe', 'human'] },
  { title: 'Integrations', types: ['notify', 'webhook', 'request'] },
];

export const newId = () => Math.random().toString(36).slice(2, 8);

/** A new block with starter texts in the editor's language (`t`), since they become what the bot says */
export function createBlock(type: NodeType, position: { x: number; y: number }, existing: FlowNode[] = [], t: TFn = english): FlowNode {
  const id = newId();
  switch (type) {
    case 'start': {
      const taken = new Set(existing.flatMap((n) => (n.type === 'start' ? [n.trigger.toLowerCase()] : [])));
      const trigger = ['/start', '/menu', '/help'].find((cmd) => !taken.has(cmd)) ?? `/command${taken.size + 1}`;
      return { id, type, position, trigger, description: '' };
    }
    case 'message':
      return { id, type, position, text: t('New message') };
    case 'question':
      return { id, type, position, text: t('What is your name?'), variable: 'name', inputType: 'text' };
    case 'condition':
      return { id, type, position, variable: 'name', operator: 'exists' };
    case 'form':
      return { id, type, position, formName: t('Leads'), fields: ['name'], successText: t('Thanks, we got it!') };
    case 'payment':
      return { id, type, position, title: t('Order'), description: t('Describe what the customer pays for'), amount: 50, currency: 'XTR' };
    case 'language':
      return {
        id,
        type,
        position,
        text: t('Choose your language 🌍'),
        languages: [
          { code: 'en', label: 'English' },
          { code: 'ru', label: 'Русский' },
        ],
      };
    case 'membership':
      return { id, type, position, title: t('VIP club'), description: t('Members-only posts and tips every week'), amount: 100 };
    case 'tag':
      return { id, type, position, add: ['lead'] };
    case 'notify':
      return { id, type, position, text: t('New lead: {name}', { name: '{{name}}' }) };
    case 'webhook':
      return { id, type, position, url: 'https://hooks.zapier.com/hooks/catch/…' };
    case 'request':
      return {
        id,
        type,
        position,
        method: 'GET',
        url: 'https://api.example.com/orders/{{order}}',
        save: [{ path: 'status', variable: 'order_status' }],
      };
    case 'human':
      return { id, type, position, text: t('Connecting you with our team. We usually reply within a few minutes.') };
    case 'random':
      return {
        id,
        type,
        position,
        branches: [
          { id: newId(), label: 'A', weight: 50 },
          { id: newId(), label: 'B', weight: 50 },
        ],
      };
    case 'dice':
      return { id, type, position, count: 1, sides: 20, variable: 'roll', text: t('🎲 You rolled {roll}!', { roll: '{{roll}}' }) };
    case 'setvar':
      return { id, type, position, variable: 'hp', mode: 'set', value: '10', text: t('❤️ You have {hp} hit points.', { hp: '{{hp}}' }) };
    case 'wait':
      return { id, type, position, amount: 1, unit: 'days' };
    case 'quiz': {
      const right = newId();
      return {
        id,
        type,
        position,
        text: t('Which planet is the biggest?'),
        options: [
          { id: right, label: t('Jupiter') },
          { id: newId(), label: t('Mars') },
          { id: newId(), label: t('Venus') },
        ],
        correct: right,
        resetScore: !existing.some((n) => n.type === 'quiz'),
      };
    }
    case 'listAdd':
      return { id, type, position, list: t('My list'), text: '{{name}}', successText: t('Saved ✅') };
    case 'listShow':
      return {
        id,
        type,
        position,
        list: t('My list'),
        title: t('Your list'),
        emptyText: t('Nothing here yet. Tap ➕ to add something.'),
        addPrompt: t('What do you want to add? Send it as a message.'),
        editPrompt: t('Send the new text for this item.'),
      };
    case 'subscribe':
      return { id, type, position, channel: '@your_channel', text: t('To continue, join our channel, then press "I\'ve joined".') };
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

/** The outgoing connection points a block exposes in the editor; `t` translates their labels. */
export function outHandles(node: FlowNode, t: TFn = english): OutHandle[] {
  switch (node.type) {
    case 'end':
    case 'human':
      return [];
    case 'random': {
      const total = node.branches.reduce((sum, b) => sum + b.weight, 0) || 1;
      return node.branches.map((b) => ({
        id: `br:${b.id}`,
        label: `${b.label} · ${Math.round((b.weight / total) * 100)}%`,
        target: b.next,
      }));
    }
    case 'message': {
      const clickable = (node.buttons ?? []).filter((b) => !b.url && !b.openOwnApp);
      if (clickable.length) return clickable.map((b) => ({ id: `btn:${b.id}`, label: b.label, target: b.next }));
      return [{ id: 'next', label: '', target: node.next }];
    }
    case 'condition':
      return [
        { id: 'next', label: t('yes'), target: node.next },
        { id: 'else', label: t('no'), target: node.elseNext },
      ];
    case 'request':
      return [
        { id: 'next', label: t('worked'), target: node.next },
        { id: 'else', label: t('failed'), target: node.elseNext },
      ];
    case 'payment':
    case 'membership':
      return [{ id: 'next', label: t('paid'), target: node.next }];
    case 'subscribe':
      return [{ id: 'next', label: t('joined'), target: node.next }];
    default:
      return [{ id: 'next', label: '', target: node.next }];
  }
}

/** Returns a copy of `node` with the given handle pointing at `target` (or cleared). */
export function connect(node: FlowNode, handle: string, target: string | undefined): FlowNode {
  if (node.type === 'end' || node.type === 'human') return node;
  if (handle.startsWith('br:') && node.type === 'random') {
    const branchId = handle.slice(3);
    return { ...node, branches: node.branches.map((b) => (b.id === branchId ? { ...b, next: target } : b)) };
  }
  if (node.type === 'random') return node;
  if (handle.startsWith('btn:') && node.type === 'message') {
    const buttonId = handle.slice(4);
    return { ...node, buttons: (node.buttons ?? []).map((b) => (b.id === buttonId ? { ...b, next: target } : b)) };
  }
  if (handle === 'else' && (node.type === 'condition' || node.type === 'request')) return { ...node, elseNext: target };
  return { ...node, next: target };
}

export const OPERATOR_TEXT: Record<string, string> = {
  equals: 'is',
  contains: 'contains',
  exists: 'was answered',
  gt: 'is more than',
  lt: 'is less than',
};

export function summary(node: FlowNode, t: TFn = english): string {
  switch (node.type) {
    case 'start': {
      const head = node.description ? `${node.trigger} · ${node.description}` : node.trigger;
      return node.keywords?.length ? `${head}\n${t('or words: {words}', { words: node.keywords.join(', ') })}` : head;
    }
    case 'message':
      return `${node.imageUrl ? '🖼 ' : ''}${node.text}`;
    case 'question':
      return node.text;
    case 'condition':
      return `${t('If')} ${node.variable} ${t(OPERATOR_TEXT[node.operator]!)}${node.operator === 'exists' ? '' : ` "${node.value ?? ''}"`}`;
    case 'form':
      return `${node.formName}: ${node.fields.join(', ')}`;
    case 'payment':
      return `${node.title} · ${node.amount} ⭐`;
    case 'membership':
      return `${node.title} · ${t('{stars} ⭐ a month', { stars: node.amount })}`;
    case 'language':
      return node.languages.map((l) => l.label).join(' · ');
    case 'tag':
      return [
        node.add?.length ? `+ ${node.add.join(', ')}` : '',
        node.remove?.length ? `− ${node.remove.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('  ') || t('No tags yet');
    case 'notify':
      return `🔔 ${node.text}`;
    case 'webhook':
      return node.url.replace(/^https:\/\//, '');
    case 'request':
      return `${node.method} ${node.url.replace(/^https:\/\//, '')}${node.save?.length ? `\n→ ${node.save.map((v) => v.variable).join(', ')}` : ''}`;
    case 'human':
      return node.text || t('Hands the chat to you');
    case 'random':
      return node.branches.map((b) => b.label).join(' / ');
    case 'subscribe':
      return t('Must join {channel}', { channel: node.channel });
    case 'quiz':
      return `${node.text}\n${node.options.map((o) => (o.id === node.correct ? `✓ ${o.label}` : o.label)).join(' · ')}`;
    case 'wait':
      if (node.amount === 1) return { minutes: t('Wait 1 minute'), hours: t('Wait 1 hour'), days: t('Wait 1 day') }[node.unit];
      return {
        minutes: t('Wait {count} minutes', { count: node.amount }),
        hours: t('Wait {count} hours', { count: node.amount }),
        days: t('Wait {count} days', { count: node.amount }),
      }[node.unit];
    case 'dice':
      return `🎲 ${node.count > 1 ? node.count : ''}d${node.sides}${node.bonus ? (node.bonus > 0 ? `+${node.bonus}` : `${node.bonus}`) : ''} → ${node.variable}`;
    case 'setvar':
      return node.mode === 'set' ? `${node.variable} = ${node.value}` : `${node.variable} ${node.mode === 'add' ? '+' : '−'} ${node.value}`;
    case 'listAdd':
      return `${node.list}: ${node.text}`;
    case 'listShow':
      return `📋 ${node.list}`;
    case 'end':
      return t('End of conversation');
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

/** Common languages for the Choose-language block, by Telegram language code. */
export const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  ru: 'Русский',
  uk: 'Українська',
  sr: 'Srpski',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  it: 'Italiano',
  pt: 'Português',
  pl: 'Polski',
  tr: 'Türkçe',
  ar: 'العربية',
  fa: 'فارسی',
  hi: 'हिन्दी',
  id: 'Bahasa Indonesia',
  uz: "O'zbek",
  kk: 'Қазақ',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
};
