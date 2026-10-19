import { describe, expect, it } from 'vitest';
import { inlineItemsSchema, matchInlineItems } from './inline';

const items = inlineItemsSchema.parse([
  { id: 'a', title: 'Opening hours', text: 'We are open 9 to 6, Monday to Saturday' },
  { id: 'b', title: 'Menu', description: 'Coffee and cakes', text: 'Espresso $2, cheesecake $4' },
]);

describe('inline answers', () => {
  it('shows everything for an empty query', () => {
    expect(matchInlineItems(items, '  ').map((i) => i.id)).toEqual(['a', 'b']);
  });
  it('matches every typed word anywhere, ignoring case', () => {
    expect(matchInlineItems(items, 'CAKE coffee').map((i) => i.id)).toEqual(['b']);
    expect(matchInlineItems(items, 'saturday').map((i) => i.id)).toEqual(['a']);
    expect(matchInlineItems(items, 'pizza')).toEqual([]);
  });
});
