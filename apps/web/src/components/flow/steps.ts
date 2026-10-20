import type { FlowNode, NodeType } from '@hob/flow';
import type { Command } from '../../lib/api';
import { connect, createBlock, newId, outHandles } from './blocks';
import { english, type TFn } from '../../i18n';

// The Steps view shows the same blocks as the map, as a list a person reads top to bottom.
// These helpers are the edits it makes, so nobody has to draw an arrow.

export interface StepRow {
  block: FlowNode;
  depth: number;
  /** The button or answer that leads here, when the block comes out of a branch */
  via?: string;
}

/** Where a new step can be added: after `from` along `handle`, before whatever came next. */
export interface Slot {
  from: string;
  handle: string;
  label: string;
  depth: number;
  hasNext: boolean;
}

export type StepItem = ({ kind: 'step' } & StepRow) | ({ kind: 'slot' } & Slot);

export interface CommandGroup {
  start: FlowNode;
  items: StepItem[];
}

/** Each command (Start block) with the steps it runs, in order, branches indented. */
export function commandGroups(blocks: FlowNode[], t: TFn = english): { groups: CommandGroup[]; loose: FlowNode[] } {
  const byId = new Map(blocks.map((b) => [b.id, b]));
  const seen = new Set<string>();
  const groups = blocks
    .filter((b) => b.type === 'start')
    .map((start) => {
      const items: StepItem[] = [];
      const walk = (block: FlowNode, depth: number, via?: string) => {
        seen.add(block.id);
        items.push({ kind: 'step', block, depth, via });
        const handles = outHandles(block, t);
        const branching = handles.length > 1;
        for (const h of handles) {
          const target = h.target ? byId.get(h.target) : undefined;
          const childDepth = branching ? depth + 1 : depth;
          items.push({ kind: 'slot', from: block.id, handle: h.id, label: h.label, depth: childDepth, hasNext: !!target });
          if (target && !seen.has(target.id)) walk(target, childDepth, branching ? h.label : undefined);
        }
      };
      walk(start, 0);
      return { start, items };
    });
  const loose = blocks.filter((b) => !seen.has(b.id));
  return { groups, loose };
}

/** Adds a block of `type` after `from` along `handle`; what came next now follows the new block. */
export function insertStep(blocks: FlowNode[], from: string, handle: string, type: NodeType, t: TFn = english): { blocks: FlowNode[]; added: FlowNode } {
  const source = blocks.find((b) => b.id === from);
  const old = source ? outHandles(source, t).find((h) => h.id === handle)?.target : undefined;
  const position = source?.position ? { x: source.position.x, y: source.position.y + 190 } : { x: 0, y: 0 };
  const added = createBlock(type, position, blocks, t);
  // Branching blocks keep their own arrows empty; a simple block carries on to what followed
  const carried = old && outHandles(added, t).length === 1 ? connect(added, outHandles(added, t)[0]!.id, old) : added;
  return { blocks: [...blocks.map((b) => (b.id === from ? connect(b, handle, carried.id) : b)), carried], added: carried };
}

/** Deletes a step and joins the steps around it. */
export function removeStep(blocks: FlowNode[], id: string, t: TFn = english): FlowNode[] {
  const gone = blocks.find((b) => b.id === id);
  if (!gone) return blocks;
  const handles = outHandles(gone, t);
  const after = handles.length === 1 ? handles[0]!.target : undefined;
  return blocks
    .filter((b) => b.id !== id)
    .map((b) => outHandles(b, t).reduce((node, h) => (h.target === id ? connect(node, h.id, after) : node), b));
}

/** Deletes a command and the steps only it reaches. */
export function removeCommand(blocks: FlowNode[], startId: string, t: TFn = english): FlowNode[] {
  const reach = (from: string[]) => {
    const found = new Set<string>();
    const byId = new Map(blocks.map((b) => [b.id, b]));
    const queue = [...from];
    while (queue.length) {
      const id = queue.pop()!;
      if (found.has(id) || !byId.has(id)) continue;
      found.add(id);
      for (const h of outHandles(byId.get(id)!, t)) if (h.target) queue.push(h.target);
    }
    return found;
  };
  const others = reach(blocks.filter((b) => b.type === 'start' && b.id !== startId).map((b) => b.id));
  const mine = reach([startId]);
  return blocks.filter((b) => b.id !== startId && (!mine.has(b.id) || others.has(b.id)));
}

/** A new command with a first message already attached. */
export function addCommand(blocks: FlowNode[], t: TFn = english): { blocks: FlowNode[]; added: FlowNode } {
  const y = Math.max(0, ...blocks.map((b) => (b.position?.y ?? 0) + 190));
  const start = createBlock('start', { x: 0, y }, blocks, t);
  const message = createBlock('message', { x: 0, y: y + 190 }, blocks, t);
  return { blocks: [...blocks, { ...start, next: message.id } as FlowNode, message], added: start };
}

/** Text commands made before the flow builder, as Start + Message blocks. Commands already in the flow are skipped. */
export function commandsToBlocks(commands: Command[], existing: FlowNode[]): FlowNode[] {
  const taken = new Set(existing.flatMap((b) => (b.type === 'start' ? [b.trigger.toLowerCase()] : [])));
  const fresh = commands.filter((c) => !taken.has(c.trigger.toLowerCase()));
  const startIds = new Map(fresh.map((c) => [c.trigger.toLowerCase(), newId()]));
  const nodes: FlowNode[] = [];
  let row = Math.max(0, ...existing.map((b) => (b.position?.y ?? 0) + 190));
  for (const command of fresh) {
    const messageId = newId();
    type Btn = { id: string; label: string; url?: string; next?: string };
    const buttons = (command.replyMarkup?.inline_keyboard ?? []).flat().flatMap((btn): Btn[] => {
      if (!btn.text) return [];
      if (btn.url) return [{ id: newId(), label: btn.text.slice(0, 64), url: btn.url }];
      // A button that sent another command's trigger now leads to that command
      const next = btn.callback_data ? startIds.get(btn.callback_data.toLowerCase()) : undefined;
      return next ? [{ id: newId(), label: btn.text.slice(0, 64), next }] : [];
    });
    nodes.push({ id: startIds.get(command.trigger.toLowerCase())!, type: 'start', trigger: command.trigger, next: messageId, position: { x: 0, y: row } });
    nodes.push({
      id: messageId,
      type: 'message',
      text: command.responseText.slice(0, 4096),
      ...(buttons.length ? { buttons } : {}),
      position: { x: 0, y: row + 190 },
    });
    row += 380;
  }
  return nodes;
}
