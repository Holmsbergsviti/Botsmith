import { z } from 'zod';

// Inline mode: people type "@yourbot something" in any chat and pick one of these
// answers to send there.

export const inlineItemSchema = z.object({
  id: z.string().min(1).max(24),
  title: z.string().trim().min(1).max(64),
  description: z.string().max(200).optional(),
  // The message that gets sent into the chat
  text: z.string().trim().min(1).max(4096),
  // Optional link button under the sent message
  button: z.object({ label: z.string().trim().min(1).max(64), url: z.string().url() }).optional(),
});

export const inlineItemsSchema = z.array(inlineItemSchema).max(50);

export type InlineItem = z.infer<typeof inlineItemSchema>;

/** Answers matching what the person typed after @bot (every word must appear); all of them when nothing is typed. */
export function matchInlineItems(items: InlineItem[], query: string): InlineItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((item) => {
    const haystack = `${item.title} ${item.description ?? ''} ${item.text}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}
