import { TAPPED_DATA } from '@hob/flow';
import { botApi } from './telegram.js';

// One-tap messages (oneTap in @hob/flow): the first tap turns the message's buttons into a single
// "✓ <choice>", so an old fight or an answer already given can't be tapped again. Links and Mini App
// buttons stay. Telegram refuses to set the same buttons twice, which tells a second tap from the first.

export interface InlineButton {
  text: string;
  callback_data?: string;
  url?: string;
  web_app?: { url: string };
}

/** The buttons a one-tap message is left with once `data` was tapped, or null when it isn't one of them */
export function tappedMarkup(keyboard: InlineButton[][] | undefined, data: string): { inline_keyboard: InlineButton[][] } | null {
  const pressed = keyboard?.flat().find((b) => b.callback_data === data);
  if (!keyboard || !pressed) return null;
  const links = keyboard.map((row) => row.filter((b) => !b.callback_data)).filter((row) => row.length);
  return { inline_keyboard: [[{ text: `✓ ${pressed.text}`, callback_data: TAPPED_DATA }], ...links] };
}

/**
 * Marks the tap on the message. False when this message was already tapped (its buttons are gone), so the
 * tap must be ignored; true otherwise, including when Telegram can't edit the message, so a game never stalls.
 */
export async function claimOneTap(
  token: string,
  chatId: number,
  message: { message_id: number; reply_markup?: { inline_keyboard?: InlineButton[][] } },
  data: string,
): Promise<boolean> {
  const markup = tappedMarkup(message.reply_markup?.inline_keyboard, data);
  // The button isn't on the message any more: an earlier tap already took it
  if (!markup) return !message.reply_markup?.inline_keyboard?.flat().some((b) => b.callback_data === TAPPED_DATA);
  try {
    await botApi(token, 'editMessageReplyMarkup', { chat_id: chatId, message_id: message.message_id, reply_markup: markup });
    return true;
  } catch (err) {
    // A second tap that raced the first: the buttons are already the ✓ one
    return !/not modified/i.test(String((err as Error).message));
  }
}
