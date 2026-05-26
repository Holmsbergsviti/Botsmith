const BASE = 'https://api.telegram.org';

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
}

interface TelegramUser {
  id: number;
  is_bot: boolean;
  first_name: string;
  username?: string;
}

export async function getMe(token: string): Promise<TelegramUser> {
  const res = await fetch(`${BASE}/bot${token}/getMe`);
  const data = (await res.json()) as TelegramResponse<TelegramUser>;
  if (!data.ok || !data.result) {
    throw new Error(data.description ?? 'Invalid bot token');
  }
  return data.result;
}

export async function sendMessage(
  token: string,
  chatId: number | string,
  text: string,
  replyMarkup?: unknown,
): Promise<void> {
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: 'Markdown',
  };
  if (replyMarkup) {
    body.reply_markup = replyMarkup;
  }
  const res = await fetch(`${BASE}/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as TelegramResponse<unknown>;
  if (!data.ok) {
    console.error('sendMessage failed:', data.description);
  }
}

export async function answerCallbackQuery(
  token: string,
  callbackQueryId: string,
  text?: string,
): Promise<void> {
  await fetch(`${BASE}/bot${token}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ callback_query_id: callbackQueryId, text: text ?? '' }),
  });
}

export async function setWebhook(token: string, url: string): Promise<void> {
  const res = await fetch(`${BASE}/bot${token}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = (await res.json()) as TelegramResponse<boolean>;
  if (!data.ok) {
    throw new Error(data.description ?? 'Failed to set webhook');
  }
}

export async function deleteWebhook(token: string): Promise<void> {
  const res = await fetch(`${BASE}/bot${token}/deleteWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ drop_pending_updates: false }),
  });
  const data = (await res.json()) as TelegramResponse<boolean>;
  if (!data.ok) {
    throw new Error(data.description ?? 'Failed to delete webhook');
  }
}
