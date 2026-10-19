import { inlineItemsSchema, matchInlineItems, type InlineItem } from '@hob/flow';
import { botApi } from './telegram.js';

// Inline mode: answers to "@yourbot something" typed in any chat. The owner must
// also turn inline mode on for the bot in @BotFather (/setinline).

export const readInlineItems = (raw: unknown): InlineItem[] => {
  const parsed = inlineItemsSchema.safeParse(raw ?? []);
  return parsed.success ? parsed.data : [];
};

export async function answerInline(
  token: string,
  bot: { id: string; name: string; username: string | null; inlineItems: unknown },
  queryId: string,
  query: string,
) {
  const items = matchInlineItems(readInlineItems(bot.inlineItems), query);
  const results = items.map((item) => ({
    type: 'article',
    id: item.id,
    title: item.title,
    description: item.description || item.text.slice(0, 100),
    input_message_content: { message_text: item.text },
    ...(item.button ? { reply_markup: { inline_keyboard: [[{ text: item.button.label, url: item.button.url }]] } } : {}),
  }));
  // With nothing typed, also offer a way to share the bot itself
  if (!query.trim() && bot.username && results.length < 50) {
    const link = `https://t.me/${bot.username}`;
    results.push({
      type: 'article',
      id: 'share',
      title: `Share ${bot.name}`,
      description: link,
      input_message_content: { message_text: `Check out ${bot.name}: ${link}` },
      reply_markup: { inline_keyboard: [[{ text: `Open ${bot.name}`, url: link }]] },
    });
  }
  await botApi(token, 'answerInlineQuery', { inline_query_id: queryId, results: results.slice(0, 50), cache_time: 30 }).catch(() => undefined);
}
