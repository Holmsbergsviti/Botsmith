import { hasRich, parseRich, telegramEntities } from '@hob/flow';
// Overridable so local tests can point at a fake Telegram server
const BASE = process.env.TELEGRAM_API_URL ?? 'https://api.telegram.org';

// Bot tokens come from customers, so they're checked before they become part of a
// request address: digits, a colon, then letters, digits, - and _. Anything else
// (slashes, ?, #, @, dots) could change which path or host the request goes to.
const TOKEN = /^\d{3,20}:[A-Za-z0-9_-]{20,100}$/;
const METHOD = /^[a-zA-Z]{3,64}$/;

export const isBotToken = (token: string) => TOKEN.test(token);

/** The Bot API address for a method, only for well-formed tokens and on the Telegram host. */
export function botUrl(token: string, method: string): string {
  if (!TOKEN.test(token)) throw new Error('Invalid bot token');
  if (!METHOD.test(method)) throw new Error('Invalid Telegram method');
  const url = new URL(`/bot${token}/${method}`, BASE);
  if (url.origin !== new URL(BASE).origin) throw new Error('Invalid Telegram address');
  return url.toString();
}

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
  const res = await fetch(botUrl(token, 'getMe'));
  const data = (await res.json()) as TelegramResponse<TelegramUser>;
  if (!data.ok || !data.result) {
    throw new Error(data.description ?? 'Invalid bot token');
  }
  return data.result;
}

export type TokenStatus = 'ok' | 'rejected' | 'unknown';

/**
 * Whether Telegram still accepts a bot's key. 'rejected' only for a clear 401 (revoked or
 * changed in @BotFather); a timeout or a Telegram hiccup is 'unknown', never a false alarm.
 */
export async function tokenStatus(token: string): Promise<TokenStatus> {
  try {
    const res = await fetch(botUrl(token, 'getMe'), { signal: AbortSignal.timeout(4_000) });
    const data = (await res.json()) as TelegramResponse<unknown> & { error_code?: number };
    if (data.ok) return 'ok';
    return data.error_code === 401 ? 'rejected' : 'unknown';
  } catch {
    return 'unknown';
  }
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
  const res = await fetch(botUrl(token, 'sendMessage'), {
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
  await fetch(botUrl(token, 'answerCallbackQuery'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ callback_query_id: callbackQueryId, text: text ?? '' }),
  });
}

export async function setWebhook(token: string, url: string, secretToken: string): Promise<void> {
  const res = await fetch(botUrl(token, 'setWebhook'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url,
      secret_token: secretToken,
      // my_chat_member: added to / removed from channels and groups
      allowed_updates: ['message', 'callback_query', 'pre_checkout_query', 'my_chat_member', 'chat_join_request', 'inline_query'],
    }),
  });
  const data = (await res.json()) as TelegramResponse<boolean>;
  if (!data.ok) {
    throw new Error(data.description ?? 'Failed to set webhook');
  }
}

export async function deleteWebhook(token: string): Promise<void> {
  const res = await fetch(botUrl(token, 'deleteWebhook'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ drop_pending_updates: false }),
  });
  const data = (await res.json()) as TelegramResponse<boolean>;
  if (!data.ok) {
    throw new Error(data.description ?? 'Failed to delete webhook');
  }
}

export interface SendResult {
  ok: boolean;
  /** Telegram's error code, e.g. 403 when the person blocked the bot, 429 when rate limited */
  errorCode?: number;
  retryAfter?: number;
}

async function call(token: string, method: string, body: Record<string, unknown>): Promise<SendResult> {
  const res = await fetch(botUrl(token, method), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as TelegramResponse<unknown> & {
    error_code?: number;
    parameters?: { retry_after?: number };
  };
  if (!data.ok) {
    console.error(`${method} failed:`, data.description);
    return { ok: false, errorCode: data.error_code, retryAfter: data.parameters?.retry_after };
  }
  return { ok: true };
}

export interface OutgoingButton {
  label: string;
  data?: string;
  url?: string;
  /** Open `url` as a Mini App inside Telegram */
  app?: boolean;
  /** Buttons with the same row number sit on one line under the message (inline buttons); without it each gets its own line */
  row?: number;
}

export interface OutgoingMessage {
  text: string;
  /** The text has bold, italic and the like in it (see richText.ts in @hob/flow): sent as Telegram formatting entities */
  rich?: boolean;
  imageUrl?: string;
  buttons?: OutgoingButton[];
  keyboard?: 'inline' | 'reply';
}

const CAPTION_LIMIT = 1024;

function replyMarkup(msg: OutgoingMessage): unknown {
  const buttons = msg.buttons ?? [];
  if (!buttons.length) return undefined;
  if (msg.keyboard === 'reply') {
    // Phone-keyboard buttons send their label as a message; only Mini App links are allowed
    const keys = buttons
      .filter((b) => !b.url || b.app)
      .map((b) => (b.url ? { text: b.label, web_app: { url: b.url } } : { text: b.label }));
    const rows: unknown[][] = [];
    for (let i = 0; i < keys.length; i += 2) rows.push(keys.slice(i, i + 2));
    return { keyboard: rows, resize_keyboard: true, is_persistent: true };
  }
  const inline = (b: OutgoingButton) =>
    b.url
      ? b.app
        ? { text: b.label, web_app: { url: b.url } }
        : { text: b.label, url: b.url }
      : { text: b.label, callback_data: b.data };
  // Buttons that share a row number go on one line; the rest each get their own
  const lines: { row?: number; buttons: unknown[] }[] = [];
  for (const b of buttons) {
    const last = lines[lines.length - 1];
    if (b.row !== undefined && last && last.row === b.row) last.buttons.push(inline(b));
    else lines.push({ row: b.row, buttons: [inline(b)] });
  }
  return { inline_keyboard: lines.map((l) => l.buttons) };
}

/**
 * Sends a flow message: plain text (no parse mode, so user-supplied answers can't break formatting), optionally with a
 * picture and inline or keyboard buttons. A rich text has its bold, italic and the like sent as formatting entities,
 * which are positions in the text rather than markup, so nothing in it can be misread as formatting.
 */
export async function sendFlowMessage(
  token: string,
  chatId: number | string,
  msg: OutgoingMessage,
): Promise<SendResult> {
  const markup = replyMarkup(msg);
  const rich = msg.rich && hasRich(msg.text) ? parseRich(msg.text) : null;
  const text = rich ? rich.text : msg.text;
  const entities = rich?.ranges.length ? telegramEntities(rich) : undefined;
  if (msg.imageUrl) {
    if (text.length <= CAPTION_LIMIT) {
      return call(token, 'sendPhoto', { chat_id: chatId, photo: msg.imageUrl, caption: text, ...(entities ? { caption_entities: entities } : null), reply_markup: markup });
    }
    const photo = await call(token, 'sendPhoto', { chat_id: chatId, photo: msg.imageUrl });
    if (!photo.ok) return photo;
  }
  return call(token, 'sendMessage', { chat_id: chatId, text, ...(entities ? { entities } : null), reply_markup: markup });
}

/** Replaces the text and buttons of a message already sent (used to refresh a list in place). */
export async function editFlowMessage(token: string, chatId: number | string, messageId: number, msg: OutgoingMessage): Promise<SendResult> {
  return call(token, 'editMessageText', { chat_id: chatId, message_id: messageId, text: msg.text, reply_markup: replyMarkup(msg) ?? { inline_keyboard: [] } });
}

/** Fills the "/" command menu users see in the chat. */
export async function setMyCommands(token: string, commands: { command: string; description: string }[]): Promise<void> {
  const res = await fetch(botUrl(token, 'setMyCommands'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ commands }),
  });
  const data = (await res.json()) as TelegramResponse<boolean>;
  if (!data.ok) throw new Error(data.description ?? 'Failed to set commands');
}

/** Invoice in Telegram Stars (currency XTR), which needs no provider token. */
export async function sendInvoice(
  token: string,
  chatId: number | string,
  invoice: { title: string; description: string; payload: string; currency: string; amount: number },
): Promise<void> {
  await call(token, 'sendInvoice', {
    chat_id: chatId,
    title: invoice.title,
    description: invoice.description,
    payload: invoice.payload,
    currency: invoice.currency,
    prices: [{ label: invoice.title, amount: invoice.amount }],
  });
}

export async function answerPreCheckoutQuery(
  token: string,
  queryId: string,
  ok: boolean,
  errorMessage?: string,
): Promise<void> {
  await call(token, 'answerPreCheckoutQuery', {
    pre_checkout_query_id: queryId,
    ok,
    ...(ok ? {} : { error_message: errorMessage ?? 'This item is no longer available.' }),
  });
}

/** Creates a Telegram Stars invoice link a Mini App can open with WebApp.openInvoice. */
export async function createInvoiceLink(
  token: string,
  invoice: { title: string; description: string; payload: string; amount: number; photoUrl?: string; subscriptionPeriod?: number },
): Promise<string> {
  const res = await fetch(botUrl(token, 'createInvoiceLink'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: invoice.title,
      description: invoice.description,
      payload: invoice.payload,
      currency: 'XTR',
      prices: [{ label: invoice.title, amount: invoice.amount }],
      ...(invoice.photoUrl ? { photo_url: invoice.photoUrl } : {}),
      // Telegram renews Stars subscriptions every 30 days (the only period it allows)
      ...(invoice.subscriptionPeriod ? { subscription_period: invoice.subscriptionPeriod } : {}),
    }),
  });
  const data = (await res.json()) as TelegramResponse<string>;
  if (!data.ok || !data.result) throw new Error(data.description ?? 'Failed to create invoice');
  return data.result;
}

/** Puts an "Open app" button next to the message box that opens the Mini App. */
export async function setMenuButtonWebApp(token: string, text: string, url: string): Promise<void> {
  const res = await fetch(botUrl(token, 'setChatMenuButton'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ menu_button: { type: 'web_app', text, web_app: { url } } }),
  });
  const data = (await res.json()) as TelegramResponse<boolean>;
  if (!data.ok) throw new Error(data.description ?? 'Failed to set menu button');
}

/** Calls any Bot API method; returns Telegram's `result` or throws with its description. */
export async function botApi<T = unknown>(token: string, method: string, body: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(botUrl(token, method), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as TelegramResponse<T>;
  if (!data.ok) throw new Error(data.description ?? `${method} failed`);
  return data.result as T;
}
