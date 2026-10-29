import { outgoing, type Flow, type FlowNode } from './schema';

// Things that are allowed in a flow but almost always a mistake, shown in the builder before publishing.
// Unlike the schema's errors they don't stop a publish.

export type FlowWarning =
  /** A button that leads nowhere: tapping it does nothing */
  | { kind: 'deadButton'; nodeId: string; button: string }
  /** Blocks that run into each other in a circle without waiting for the person, so the bot stops partway */
  | { kind: 'loop'; nodeIds: string[] }
  /** A block no command, button or arrow leads to, so nobody ever sees it */
  | { kind: 'unreachable'; nodeId: string };

/** Whether the person has to do something here (tap, answer, pay…) before the flow goes on */
function waits(node: FlowNode): boolean {
  switch (node.type) {
    case 'message':
      return !!node.buttons?.some((b) => !b.url && !b.openOwnApp);
    case 'question':
    case 'payment':
    case 'membership':
    case 'quiz':
    case 'language':
    case 'subscribe':
    case 'wait':
    case 'request':
    case 'human':
    case 'end':
      return true;
    default:
      return false;
  }
}

/** Where a block goes by itself, without the person doing anything */
function autoNext(node: FlowNode): string[] {
  if (waits(node)) return [];
  if (node.type === 'message') return node.next ? [node.next] : [];
  return outgoing(node);
}

/** A circle that counts a value up or down and checks it, so it ends by itself (one form row per point, say) */
function counted(loop: FlowNode[]): boolean {
  const changed = new Set(loop.flatMap((n) => (n.type === 'setvar' && n.mode !== 'set' ? [n.variable] : [])));
  return loop.some((n) => n.type === 'condition' && changed.has(n.variable));
}

export function flowWarnings(flow: Flow): FlowWarning[] {
  const warnings: FlowWarning[] = [];
  const byId = new Map(flow.nodes.map((n) => [n.id, n]));

  for (const node of flow.nodes) {
    if (node.type !== 'message' || node.buttonStyle === 'keyboard') continue;
    for (const b of node.buttons ?? []) if (!b.next && !b.url && !b.openOwnApp) warnings.push({ kind: 'deadButton', nodeId: node.id, button: b.label });
  }

  // Circles of blocks that never wait: walk the "goes on by itself" arrows looking for a way back
  const state = new Map<string, 'open' | 'done'>();
  const path: string[] = [];
  const seenLoops = new Set<string>();
  const visit = (id: string) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'open') {
      const loop = path.slice(path.indexOf(id));
      const key = [...loop].sort().join(',');
      if (!seenLoops.has(key) && !counted(loop.map((n) => byId.get(n)!))) {
        seenLoops.add(key);
        warnings.push({ kind: 'loop', nodeIds: loop });
      }
      return;
    }
    const node = byId.get(id);
    if (!node) return;
    state.set(id, 'open');
    path.push(id);
    for (const next of autoNext(node)) visit(next);
    path.pop();
    state.set(id, 'done');
  };
  for (const node of flow.nodes) visit(node.id);

  // Blocks nothing leads to: commands are the ways in, and everything follows from them
  const reached = new Set<string>();
  const queue = flow.nodes.filter((n) => n.type === 'start').map((n) => n.id);
  while (queue.length) {
    const id = queue.pop()!;
    if (reached.has(id)) continue;
    reached.add(id);
    const node = byId.get(id);
    if (node) queue.push(...outgoing(node));
  }
  for (const node of flow.nodes) if (!reached.has(node.id)) warnings.push({ kind: 'unreachable', nodeId: node.id });

  return warnings;
}
