import { describe, expect, it } from 'vitest';
import { appSchema } from '@hob/flow';
import { APP_BLOCKS, APP_PALETTE, createAppBlock } from './appBlocks';

describe('new blocks from the Add menu', () => {
  it.each(APP_PALETTE)('%s starts as a valid block that the app accepts', (type) => {
    const block = createAppBlock(type);
    expect(block.type).toBe(type);
    expect(appSchema.safeParse({ version: 1, buttonText: 'Open', accent: '#112233', blocks: [block] }).success).toBe(true);
  });
  it('lists every block type in the Add menu, with a name', () => {
    expect([...APP_PALETTE].sort()).toEqual(Object.keys(APP_BLOCKS).sort());
  });
  it("starts a booking on the owner's own clock", () => {
    const block = createAppBlock('booking');
    expect(block.type === 'booking' && block.utcOffset).toBe(Math.round(-new Date().getTimezoneOffset()));
  });
});
