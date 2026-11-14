import { describe, expect, it } from 'vitest';
import { flowWarnings } from './checks';
import { flowSchema } from './schema';

const flow = (nodes: unknown[]) => flowSchema.parse({ version: 1, nodes });

describe('flow warnings', () => {
  it('finds nothing wrong in a tidy flow, even one that goes round through a menu', () => {
    expect(
      flowWarnings(
        flow([
          { id: 'start', type: 'start', trigger: '/start', next: 'menu' },
          { id: 'menu', type: 'message', text: 'Hi', buttons: [{ id: 'a', label: 'Again', next: 'count' }, { id: 's', label: 'Site', url: 'https://example.com' }] },
          { id: 'count', type: 'setvar', variable: 'n', mode: 'add', value: '1', next: 'menu' },
        ]),
      ),
    ).toEqual([]);
  });

  it('finds a button that goes nowhere', () => {
    const warnings = flowWarnings(flow([{ id: 'start', type: 'start', trigger: '/start', next: 'm' }, { id: 'm', type: 'message', text: 'Hi', buttons: [{ id: 'b', label: 'Tap me' }] }]));
    expect(warnings).toEqual([{ kind: 'deadButton', nodeId: 'm', button: 'Tap me' }]);
  });

  it('finds blocks that go round without waiting for the person', () => {
    const warnings = flowWarnings(
      flow([
        { id: 'start', type: 'start', trigger: '/start', next: 'add' },
        { id: 'add', type: 'setvar', variable: 'n', mode: 'set', value: '1', next: 'check' },
        { id: 'check', type: 'condition', variable: 'n', operator: 'gt', value: '3', next: 'note', elseNext: 'add' },
        { id: 'note', type: 'message', text: 'Done', next: 'add' },
      ]),
    );
    // Two circles: straight back to the start, and round through the message, which doesn't wait either
    expect(warnings).toEqual([
      { kind: 'loop', nodeIds: ['add', 'check', 'note'] },
      { kind: 'loop', nodeIds: ['add', 'check'] },
    ]);
  });

  it('leaves alone a circle that counts down to its end', () => {
    expect(
      flowWarnings(
        flow([
          { id: 'start', type: 'start', trigger: '/start', next: 'set' },
          { id: 'set', type: 'setvar', variable: 'n', mode: 'set', value: '3', next: 'check' },
          { id: 'check', type: 'condition', variable: 'n', operator: 'gt', value: '0', next: 'down', elseNext: 'done' },
          { id: 'down', type: 'setvar', variable: 'n', mode: 'subtract', value: '1', next: 'check' },
          { id: 'done', type: 'message', text: 'Done' },
        ]),
      ),
    ).toEqual([]);
  });

  it('finds blocks nothing leads to', () => {
    const warnings = flowWarnings(flow([{ id: 'start', type: 'start', trigger: '/start', next: 'a' }, { id: 'a', type: 'end' }, { id: 'lost', type: 'message', text: 'Nobody sees me' }]));
    expect(warnings).toEqual([{ kind: 'unreachable', nodeId: 'lost' }]);
  });
});
