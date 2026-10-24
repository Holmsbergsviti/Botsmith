import type { FlowNode } from '@hob/flow';
import type { TFn } from '../../i18n';

// Templates are written in English. When one is loaded, its texts become the owner's bot,
// so they're translated into the language the owner is using the site in.

const TEXT_FIELDS = ['text', 'description', 'successText', 'errorText', 'explanation', 'title', 'formName'] as const;

/** Copies the blocks with every text people see run through `t`. Variables, commands and links stay as they are. */
export function localizeNodes(nodes: FlowNode[], t: TFn): FlowNode[] {
  return nodes.map((node) => {
    const copy = structuredClone(node) as FlowNode & Record<string, unknown>;
    for (const field of TEXT_FIELDS) {
      if (typeof copy[field] === 'string' && copy[field]) copy[field] = t(copy[field] as string);
    }
    if (copy.type === 'message' && copy.buttons) copy.buttons = copy.buttons.map((b) => ({ ...b, label: t(b.label) }));
    if (copy.type === 'quiz') copy.options = copy.options.map((o) => ({ ...o, label: t(o.label) }));
    if (copy.type === 'start' && copy.keywords) copy.keywords = copy.keywords.map((k) => t(k));
    // A word a game remembers (a house, a role) is shown to players, so it is translated; numbers and {{saved values}} stay
    if (copy.type === 'setvar' && copy.mode === 'set' && /\p{L}/u.test(copy.value.replace(/\{\{[^}]*\}\}/g, ''))) copy.value = t(copy.value);
    return copy;
  });
}

/** Every text `localizeNodes` translates, for the test that checks they all have a Russian version. */
export function nodeTexts(nodes: FlowNode[]): string[] {
  const seen: string[] = [];
  localizeNodes(nodes, (text) => {
    seen.push(text);
    return text;
  });
  return seen;
}
