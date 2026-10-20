import { describe, expect, it } from 'vitest';
import type { FlowNode } from '@hob/flow';
import { addCommand, commandGroups, commandsToBlocks, insertStep, removeCommand, removeStep } from './steps';
import type { Command } from '../../lib/api';
import { FLOW_TEMPLATES } from './templates';

const flow: FlowNode[] = [
  { id: 's', type: 'start', trigger: '/start', next: 'a' },
  { id: 'a', type: 'message', text: 'Hi', next: 'b' },
  { id: 'b', type: 'message', text: 'Bye' },
  { id: 'x', type: 'message', text: 'Alone' },
];

describe('steps', () => {
  it('lists each command with its steps and the unconnected rest', () => {
    const { groups, loose } = commandGroups(flow);
    expect(groups[0]!.items.filter((i) => i.kind === 'step').map((i) => (i.kind === 'step' ? i.block.id : ''))).toEqual(['s', 'a', 'b']);
    expect(loose.map((b) => b.id)).toEqual(['x']);
  });

  it('inserts a step between two steps', () => {
    const { blocks, added } = insertStep(flow, 'a', 'next', 'message');
    expect(blocks.find((b) => b.id === 'a')).toMatchObject({ next: added.id });
    expect(added).toMatchObject({ next: 'b' });
  });

  it('removes a step and joins its neighbours', () => {
    expect(removeStep(flow, 'a').find((b) => b.id === 's')).toMatchObject({ next: 'b' });
  });

  it('removes a command with its own steps only', () => {
    const two = [...flow, { id: 's2', type: 'start', trigger: '/menu', next: 'b' } as FlowNode];
    expect(removeCommand(two, 's').map((b) => b.id).sort()).toEqual(['b', 's2', 'x']);
  });

  it('adds a command with a first message', () => {
    const { blocks, added } = addCommand(flow);
    expect(blocks.length).toBe(flow.length + 2);
    expect(added).toMatchObject({ type: 'start' });
  });

  it('turns old commands into blocks and keeps button links', () => {
    const commands = [
      { id: '1', trigger: '/menu', responseText: 'Menu', replyMarkup: { inline_keyboard: [[{ text: 'Prices', callback_data: '/prices' }, { text: 'Site', url: 'https://x.io' }]] } },
      { id: '2', trigger: '/prices', responseText: 'Prices' },
      { id: '3', trigger: '/start', responseText: 'dup' },
    ] as Command[];
    const nodes = commandsToBlocks(commands, flow);
    expect(nodes.filter((n) => n.type === 'start').map((n) => (n.type === 'start' ? n.trigger : ''))).toEqual(['/menu', '/prices']);
    const menu = nodes.find((n) => n.type === 'message' && n.text === 'Menu');
    const prices = nodes.find((n) => n.type === 'start' && n.trigger === '/prices');
    expect(menu?.type === 'message' && menu.buttons?.map((b) => b.next ?? b.url)).toEqual([prices!.id, 'https://x.io']);
  });

  it('shows every block of every template under a command', () => {
    for (const tpl of FLOW_TEMPLATES) {
      const { groups, loose } = commandGroups(tpl.nodes);
      expect(groups.length, tpl.id).toBeGreaterThan(0);
      expect(loose.map((b) => b.id), tpl.id).toEqual([]);
    }
  });
});
