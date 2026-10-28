import axios from 'axios';
import { activeLanguage, translateServerError } from '../i18n';
import { queryClient } from './queryClient';
import type { AppListOp, AppStats, Bill, Flow, GroupSettings, InlineItem, ListItemView, MiniApp, MyBooking, PlanId } from '@hob/flow';

const api = axios.create({
  // VITE_API_URL points at the API when the frontend is hosted separately (e.g. Vercel)
  baseURL: `${import.meta.env.VITE_API_URL ?? ''}/api`,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('hob_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => {
    // After any change, everything cached is out of date. Mark it all stale (without refetching what's
    // on screen right now, which the page handles itself), so the next screen that shows it loads fresh data
    // instead of the copy from before the edit or delete.
    if (res.config.method && res.config.method.toLowerCase() !== 'get') {
      queryClient.invalidateQueries({ refetchType: 'none' });
    }
    return res;
  },
  (err) => {
    // Server messages are English; show them in the reader's language
    const data = err.response?.data;
    if (data && typeof data.error === 'string') data.error = translateServerError(activeLanguage(), data.error);
    if (err.response?.status === 401) {
      localStorage.removeItem('hob_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export default api;

// Auth
export const authApi = {
  register: (email: string, password: string, acceptTerms: boolean) =>
    api.post<{ token: string; user: User }>('/auth/register', { email, password, acceptTerms }),
  login: (email: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/login', { email, password }),
  me: () => api.get<{ user: User }>('/auth/me'),
  /** Sends a one-hour link to choose a new password (the answer is the same whether the email has an account) */
  forgotPassword: (email: string) => api.post<{ message: string }>('/auth/forgot', { email }),
  /** Sets the new password from the reset link and signs in */
  resetPassword: (code: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/reset', { code, password }),
  /** Start building before signing up: an account with no email, found again only through its token */
  guest: () => api.post<{ token: string; user: User }>('/auth/guest'),
  /** Bring what was built as a guest into the account that is signed in now */
  adopt: (guestToken: string) => api.post<{ moved: number }>('/auth/adopt', { guestToken }),
  google: (credential: string) =>
    api.post<{ token: string; user: User; isNew: boolean }>('/auth/google', { credential }),
  telegramBot: () => api.get<{ username: string | null }>('/auth/telegram/bot'),
  /** The Botsmith bot, and whether it can create bots for people ("Create my bot in Telegram") */
  telegramBotInfo: () => api.get<{ username: string | null; managed: boolean }>('/auth/telegram/bot'),
  /** A link into the Botsmith bot that attaches the opener's Telegram to this account, after they confirm in the chat */
  telegramLink: () => api.post<{ url: string }>('/auth/telegram/link'),
  telegramUnlink: () => api.delete('/auth/telegram/link'),
  telegramCode: (code: string) => api.post<{ token: string; user: User }>('/auth/telegram/code', { code }),
  telegram: (initData: string) => api.post<{ token: string; user: User }>('/auth/telegram', { initData }),
  changePassword: (currentPassword: string, newPassword: string, email?: string) =>
    api.post<{ ok: true; token: string }>('/auth/password', { currentPassword: currentPassword || undefined, newPassword, email }),
  logoutEverywhere: () => api.post<{ ok: true; token: string }>('/auth/logout-all'),
  deleteAccount: (confirmation: { password?: string; confirm?: string }) => api.delete('/auth/account', { data: confirmation }),
};

// Bots
export const botsApi = {
  list: () => api.get<{ bots: Bot[] }>('/bots'),
  get: (id: string) => api.get<{ bot: Bot }>(`/bots/${id}`),
  /** joined: the bot was already in Botsmith under another account, and you now share it */
  create: (data: { token: string; name?: string }) =>
    api.post<{ bot: Bot; joined: boolean }>('/bots', data),
  merge: (id: string) => api.post<{ bot: { id: string } }>(`/bots/${id}/merge`),
  /** A link that asks the Botsmith bot to create a Telegram bot for this person; the draft goes live on it once they confirm */
  managedLink: (id: string, data: { username?: string; startFresh?: boolean }) =>
    api.post<{ url: string; username: string; name: string }>(`/bots/${id}/managed-link`, data),
  /** A practice bot: build and test without a Telegram bot */
  practice: (name?: string) => api.post<{ bot: { id: string; name: string } }>('/bots/practice', name ? { name } : {}),
  /** Connect a practice bot to a real Telegram bot and put it live */
  connect: (id: string, token: string, startFresh?: boolean) =>
    api.post<{ bot: { id: string; username?: string; isActive: boolean } }>(`/bots/${id}/connect`, { token, startFresh }),
  update: (id: string, data: Partial<Pick<Bot, 'name' | 'welcomeMessage'>> & { avatarUrl?: string | null; description?: string; shortDescription?: string }) =>
    api.patch<{ bot: Bot; warning?: string }>(`/bots/${id}`, data),
  delete: (id: string) => api.delete(`/bots/${id}`),
  activate: (id: string) => api.post<{ bot: Pick<Bot, 'id' | 'isActive'> }>(`/bots/${id}/activate`),
  pause: (id: string) => api.post<{ bot: Pick<Bot, 'id' | 'isActive'> }>(`/bots/${id}/pause`),
  stats: (id: string) => api.get<BotStats>(`/bots/${id}/stats`),
  /** What "start fresh" would clear, with real numbers */
  data: (id: string) =>
    api.get<{ data: { submissions: number; people: number; messages: number; statDays: number; payments: number } }>(`/bots/${id}/data`),
  /** Clear submissions, chats and people, and/or statistics collected while testing. Owner only; payments are kept */
  reset: (id: string, parts: ('submissions' | 'chats' | 'stats')[]) => api.post(`/bots/${id}/reset`, { parts }),
  /** You opened Inbox or Submissions: what is there now stops counting as new */
  seen: (id: string, area: 'inbox' | 'submissions') => api.post(`/bots/${id}/seen`, { area }),
  /** Save a new key for the same Telegram bot after the old one was revoked or changed */
  updateKey: (id: string, token: string) =>
    api.post<{ bot: { id: string; username?: string; isActive: boolean } }>(`/bots/${id}/key`, { token }),
  unlinkAdmin: (id: string) => api.post(`/bots/${id}/admin/unlink`),
  applyTemplate: (id: string, templateId: string) =>
    api.post(`/bots/${id}/apply-template`, { templateId }),
};

// Commands
export const commandsApi = {
  list: (botId: string) => api.get<{ commands: Command[] }>(`/bots/${botId}/commands`),
  get: (botId: string, cid: string) => api.get<{ command: Command }>(`/bots/${botId}/commands/${cid}`),
  create: (botId: string, data: Omit<Command, 'id' | 'botId' | 'createdAt' | 'updatedAt' | 'sortOrder'> & { sortOrder?: number }) =>
    api.post<{ command: Command }>(`/bots/${botId}/commands`, data),
  update: (botId: string, cid: string, data: Partial<Omit<Command, 'id' | 'botId' | 'createdAt' | 'updatedAt'>>) =>
    api.patch<{ command: Command }>(`/bots/${botId}/commands/${cid}`, data),
  delete: (botId: string, cid: string) => api.delete(`/bots/${botId}/commands/${cid}`),
  reorder: (botId: string, ids: string[]) => api.put(`/bots/${botId}/commands/order`, { ids }),
};

// Flows
export const flowsApi = {
  get: (botId: string) =>
    api.get<{ draft: Flow; publishedAt: string | null; hasUnpublishedChanges: boolean }>(`/bots/${botId}/flow`),
  save: (botId: string, flow: Flow) => api.put<{ draft: Flow }>(`/bots/${botId}/flow`, flow),
  publish: (botId: string) => api.post<{ publishedAt: string; warning?: string }>(`/bots/${botId}/flow/publish`),
  /** Makes an API request block's call for the test chat */
  testRequest: (botId: string, call: { method: string; url: string; headers: Record<string, string>; body?: string; save: { path: string; variable: string }[] }) =>
    api.post<{ ok: boolean; status: number; values: Record<string, string>; note?: string }>(`/bots/${botId}/flow/test-request`, {
      method: call.method,
      url: call.url,
      headers: call.headers,
      body: call.body,
      save: call.save,
    }),
  /** Published versions, newest (live) first */
  versions: (botId: string) =>
    api.get<{ versions: { id: string; publishedAt: string; blocks: number; live: boolean }[] }>(`/bots/${botId}/flow/versions`),
  version: (botId: string, versionId: string) =>
    api.get<{ flow: Flow; publishedAt: string }>(`/bots/${botId}/flow/versions/${versionId}`),
  submissions: (botId: string, form?: string) =>
    api.get<{ submissions: Submission[]; forms: { name: string; count: number }[] }>(`/bots/${botId}/submissions`, {
      params: form ? { form } : {},
    }),
  submissionsCsv: (botId: string, form?: string) =>
    api.get<Blob>(`/bots/${botId}/submissions`, { params: { format: 'csv', ...(form ? { form } : {}) }, responseType: 'blob' }),
  /** Cancel bookings (or remove answers). Customers with a booking are told in Telegram, with the owner's message when there is one */
  cancelBookings: (botId: string, ids: string[], options: { message?: string; notify: boolean }) =>
    api.post<{ removed: number; notified: number; unreachable: number }>(`/bots/${botId}/submissions/delete`, { ids, ...options }),
  deleteSubmission: (botId: string, submissionId: string) => api.delete(`/bots/${botId}/submissions/${submissionId}`),
  payments: (botId: string) => api.get<{ payments: Payment[] }>(`/bots/${botId}/payments`),
};

// Mini App (owner)
export const appsApi = {
  get: (botId: string) =>
    api.get<{ draft: MiniApp; publishedAt: string | null; hasUnpublishedChanges: boolean; url: string | null }>(`/bots/${botId}/app`),
  save: (botId: string, app: MiniApp) => api.put(`/bots/${botId}/app`, app),
  publish: (botId: string) =>
    api.post<{ publishedAt: string; url: string | null; warning?: string }>(`/bots/${botId}/app/publish`),
};

// Mini App (public, called from inside Telegram). Separate client: a 401 here
// means "open from Telegram", not "log in to the dashboard".
const publicApi = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL ?? ''}/api/public/apps`,
  headers: { 'Content-Type': 'application/json' },
});

export const publicAppApi = {
  get: (botId: string) =>
    publicApi.get<{ app: MiniApp; stats: AppStats; botName: string; botUsername?: string }>(`/${botId}`),
  submit: (botId: string, initData: string, blockId: string, values: Record<string, string>) =>
    publicApi.post(`/${botId}/submit`, { initData, blockId, values }),
  list: (botId: string, initData: string, blockId: string, op: AppListOp) =>
    publicApi.post<{ items: ListItemView[] }>(`/${botId}/list`, { initData, blockId, ...op }),
  invoice: (botId: string, initData: string, productId: string) =>
    publicApi.post<{ link: string }>(`/${botId}/invoice`, { initData, productId }),
  slots: (botId: string, blockId: string, service: number, date: string) =>
    publicApi.get<{ times: string[] }>(`/${botId}/booking/${blockId}/slots`, { params: { service, date } }),
  book: (botId: string, initData: string, blockId: string, booking: { service: number; date: string; time: string; name: string; phone: string }) =>
    publicApi.post(`/${botId}/book`, { initData, blockId, ...booking }),
  myBookings: (botId: string, initData: string, blockId: string) =>
    publicApi.post<{ bookings: MyBooking[] }>(`/${botId}/booking/mine`, { initData, blockId }),
  cancelBooking: (botId: string, initData: string, blockId: string, id: string, reason: string) =>
    publicApi.post(`/${botId}/booking/cancel`, { initData, blockId, id, reason }),
  moveTimes: (botId: string, initData: string, blockId: string, id: string, date: string) =>
    publicApi.post<{ times: string[] }>(`/${botId}/booking/move/slots`, { initData, blockId, id, date }),
  moveBooking: (botId: string, initData: string, blockId: string, id: string, date: string, time: string) =>
    publicApi.post(`/${botId}/booking/move`, { initData, blockId, id, date, time }),
};

// Live chat inbox
export const inboxApi = {
  list: (botId: string) => api.get<{ conversations: Conversation[] }>(`/bots/${botId}/conversations`),
  get: (botId: string, botUserId: string) =>
    api.get<{ user: ConversationUser; messages: ChatMessage[] }>(`/bots/${botId}/conversations/${botUserId}`),
  reply: (botId: string, botUserId: string, text: string) =>
    api.post<{ message: ChatMessage }>(`/bots/${botId}/conversations/${botUserId}/reply`, { text }),
  resume: (botId: string, botUserId: string) => api.post(`/bots/${botId}/conversations/${botUserId}/resume`),
};

// Broadcasts
export const broadcastsApi = {
  list: (botId: string) =>
    api.get<{ broadcasts: Broadcast[]; audiences: { everyone: number; tags: { tag: string; count: number }[] } }>(
      `/bots/${botId}/broadcasts`,
    ),
  create: (
    botId: string,
    data: {
      text: string;
      imageUrl?: string;
      buttons?: { label: string; url: string }[];
      tag?: string;
      sendAt?: string;
      repeat?: 'DAILY' | 'WEEKLY';
    },
  ) => api.post<{ broadcast: Broadcast }>(`/bots/${botId}/broadcasts`, data),
  cancel: (botId: string, broadcastId: string) => api.post(`/bots/${botId}/broadcasts/${broadcastId}/cancel`),
  sendBatch: (botId: string, broadcastId: string) =>
    api.post<{ broadcast: Broadcast }>(`/bots/${botId}/broadcasts/${broadcastId}/send`),
};

// Landing page sign-up for product news (no login)
export const waitlistApi = {
  join: (email: string) => api.post('/waitlist', { email }),
};

// Channels and channel posts
export const channelsApi = {
  list: (botId: string) => api.get<{ chats: TelegramChat[]; posts: ChannelPost[] }>(`/bots/${botId}/channels`),
  connect: (botId: string, username: string) => api.post<{ chat: TelegramChat }>(`/bots/${botId}/channels/connect`, { username }),
  remove: (botId: string, chatId: string) => api.delete(`/bots/${botId}/channels/${chatId}`),
  post: (
    botId: string,
    data: {
      chatId: string;
      text: string;
      imageUrl?: string;
      buttons?: { label: string; url: string }[];
      reactions?: string[];
      sendAt?: string;
      repeat?: 'DAILY' | 'WEEKLY';
    },
  ) => api.post<{ post: ChannelPost }>(`/bots/${botId}/posts`, data),
  cancel: (botId: string, postId: string) => api.post(`/bots/${botId}/posts/${postId}/cancel`),
};

// Groups the bot moderates
export const groupsApi = {
  list: (botId: string) => api.get<{ groups: Group[] }>(`/bots/${botId}/groups`),
  save: (botId: string, chatId: string, settings: GroupSettings) =>
    api.put<{ settings: GroupSettings }>(`/bots/${botId}/groups/${chatId}/settings`, settings),
};

// Giveaways and referrals
export const growthApi = {
  giveaways: (botId: string) => api.get<{ giveaways: Giveaway[] }>(`/bots/${botId}/giveaways`),
  createGiveaway: (
    botId: string,
    data: { chatId: string; prize: string; description?: string; winnersCount: number; endsAt: string },
  ) => api.post<{ giveaway: Giveaway }>(`/bots/${botId}/giveaways`, data),
  endGiveaway: (botId: string, giveawayId: string) => api.post(`/bots/${botId}/giveaways/${giveawayId}/end`),
  cancelGiveaway: (botId: string, giveawayId: string) => api.post(`/bots/${botId}/giveaways/${giveawayId}/cancel`),
  referrals: (botId: string) =>
    api.get<{ total: number; leaders: { id: string; name: string; username: string | null; invited: number }[] }>(`/bots/${botId}/referrals`),
};

// AI answers
export interface AiSettings {
  enabled: boolean;
  instructions: string;
  /** False on Free, which has no AI answers */
  allowed: boolean;
  hasOwnKey: boolean;
  platformKey: boolean;
  /** Billed answers on Botsmith's key across your bots in the last 30 days */
  answersThisMonth: number;
  included: number;
  pricePer1000: number;
}
export const aiApi = {
  get: (botId: string) => api.get<{ ai: AiSettings }>(`/bots/${botId}/ai`),
  save: (botId: string, data: { enabled: boolean; instructions: string; apiKey?: string | null }) =>
    api.put<{ ai: AiSettings }>(`/bots/${botId}/ai`, data),
  tryIt: (botId: string, question: string, instructions: string) =>
    api.post<{ answer: string }>(`/bots/${botId}/ai/try`, { question, instructions }),
};

// Paid memberships (Membership blocks)
export interface MembershipRow {
  id: string;
  title: string;
  amount: number;
  status: 'ACTIVE' | 'EXPIRED';
  renews: boolean;
  expiresAt: string;
  createdAt: string;
  name: string;
  username: string | null;
}
export const membershipsApi = {
  list: (botId: string) =>
    api.get<{ summary: { active: number; starsPerMonth: number }; memberships: MembershipRow[] }>(`/bots/${botId}/memberships`),
  cancel: (botId: string, membershipId: string) => api.post(`/bots/${botId}/memberships/${membershipId}/cancel`),
};

// Analytics
export interface Analytics {
  days: string[];
  totalPeople: number;
  series: { newPeople: number[]; activePeople: number[]; messagesIn: number[]; messagesOut: number[]; stars: number[]; answers: number[] };
  /** Bookings and form answers saved in the period, per form (`booking`: its rows are bookings) */
  forms: { formName: string; count: number; booking: boolean }[];
  /** What was paid for in Stars, per item. `nodeId` is a flow block id, or `app:<id>` for a Mini App product. */
  sales: { nodeId: string; sold: number; stars: number }[];
}
export const analyticsApi = {
  get: (botId: string, days: number) => api.get<Analytics>(`/bots/${botId}/analytics`, { params: { days } }),
};

// Inline mode answers
export const inlineApi = {
  get: (botId: string) => api.get<{ items: InlineItem[] }>(`/bots/${botId}/inline`),
  save: (botId: string, items: InlineItem[]) => api.put<{ items: InlineItem[] }>(`/bots/${botId}/inline`, { items }),
};

// Billing (Lemon Squeezy): card on file, plan, this period's bill
export interface BillingInfo {
  /** False until the site's Lemon Squeezy keys are set */
  enabled: boolean;
  plan: Plan;
  canSell: boolean;
  card: { status: string; brand: string | null; lastFour: string | null; renewsAt: string | null; endsAt: string | null } | null;
  periodStart: string | null;
  bill: Bill | null;
}
export const billingApi = {
  get: () => api.get<BillingInfo>('/billing'),
  checkout: (plan: Plan) => api.post<{ url: string }>('/billing/checkout', { plan }),
  setPlan: (plan: Plan) => api.post<{ plan: Plan }>('/billing/plan', { plan }),
  portal: () => api.get<{ url: string }>('/billing/portal'),
};

// The account inbox
export interface Notice {
  id: string;
  kind: string;
  data: Record<string, string | number>;
  link: string | null;
  createdAt: string;
  readAt: string | null;
}
export const notificationsApi = {
  list: () => api.get<{ notifications: Notice[]; unread: number }>('/notifications'),
  /** Mark some (ids) or all of them as read */
  read: (ids?: string[]) => api.post('/notifications/read', ids ? { ids } : {}),
};

// Templates
export const templatesApi = {
  list: () => api.get<{ templates: Template[] }>('/templates'),
};

// Types
export type Plan = PlanId;

export interface User {
  id: string;
  /** null for accounts made through the Botsmith Telegram bot, and for guests */
  email: string | null;
  /** Someone who has not signed up yet: can build and try, but not publish */
  isGuest?: boolean;
  telegramName?: string | null;
  hasPassword?: boolean;
  viaTelegram?: boolean;
  createdAt: string;
  updatedAt?: string;
  plan?: Plan;
  planName?: string;
  botCount?: number;
  /** null means unlimited */
  botLimit?: number | null;
  /** Different people who used any of your bots in the last 30 days */
  peopleCount?: number;
  /** null on Grow, which has no limit */
  peopleLimit?: number | null;
  /** Telegram Stars earned through your bots in the last 30 days */
  starsEarned?: number;
  /** AI answers on Botsmith's key in the last 30 days */
  aiAnswers?: number;
  /** What the last 30 days would cost on your plan, and on Grow */
  bill?: Bill;
  growBill?: Bill;
}

export interface Bot {
  id: string;
  name: string;
  username?: string;
  avatarUrl?: string;
  welcomeMessage: string;
  /** What Telegram shows in an empty chat before Start, and on the bot's profile; empty means Telegram's own text */
  description?: string | null;
  shortDescription?: string | null;
  isActive: boolean;
  templateId?: string;
  createdAt: string;
  updatedAt?: string;
  commandCount?: number;
  userCount?: number;
  /** Owner alerts are linked to a Telegram chat */
  adminLinked?: boolean;
  /** Send "/admin <code>" to the bot to link alerts */
  adminLinkCode?: string;
  /** Another account owns it and shared it with you (by adding the same Telegram bot) */
  shared?: boolean;
  /** Other accounts that share this bot */
  memberCount?: number;
  /** A practice bot, not connected to Telegram yet */
  practice?: boolean;
  /** Telegram no longer accepts the bot's key: it was revoked or changed in @BotFather */
  keyProblem?: boolean;
  /** New since you last opened Submissions and Inbox */
  news?: { submissions: number; inbox: number };
  /** Paused by Botsmith because nobody used it for 30 days (Free plan) */
  autoPaused?: boolean;
  /** When a running Free bot will be paused for inactivity, once that is close */
  pausesAt?: string | null;
  /** A second copy of a Telegram bot that's in Botsmith elsewhere (added before bots were shared) */
  duplicate?: boolean;
  duplicateOf?: { id: string; name: string; yours: boolean } | null;
}

export interface BotStats {
  totalUsers: number;
  messagesToday: number;
  messagesThisWeek: number;
}

export interface Command {
  id: string;
  botId: string;
  trigger: string;
  responseText: string;
  replyMarkup?: InlineKeyboardMarkup | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface InlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  previewText: string;
  commands: TemplateCommand[];
}

export interface TemplateCommand {
  id: string;
  trigger: string;
  responseText: string;
  replyMarkup?: InlineKeyboardMarkup | null;
  sortOrder: number;
}

export interface Submission {
  id: string;
  formName: string;
  data: Record<string, string>;
  createdAt: string;
  botUser?: { firstName?: string; lastName?: string; username?: string; telegramUserId: string } | null;
}

export interface Payment {
  id: string;
  nodeId: string;
  amount: number;
  currency: string;
  telegramChargeId: string;
  createdAt: string;
  botUser?: { firstName?: string; username?: string } | null;
}

export interface ConversationUser {
  botUserId: string;
  name: string;
  username?: string | null;
  tags: string[];
  blocked: boolean;
  needsHuman: boolean;
  firstSeenAt?: string;
}

export interface Conversation extends ConversationUser {
  lastMessage?: { text: string; direction: 'IN' | 'OUT'; createdAt: string } | null;
}

export interface ChatMessage {
  id: string;
  direction: 'IN' | 'OUT';
  text: string;
  byOperator: boolean;
  createdAt: string;
}

export interface Broadcast {
  id: string;
  text: string;
  imageUrl?: string | null;
  tag?: string | null;
  status: 'SCHEDULED' | 'SENDING' | 'DONE' | 'CANCELED';
  sendAt?: string | null;
  repeat?: 'DAILY' | 'WEEKLY' | null;
  total: number;
  sent: number;
  failed: number;
  createdAt: string;
}

export interface TelegramChat {
  id: string;
  chatId: string;
  type: string;
  title: string;
  username?: string | null;
  isAdmin: boolean;
}

export interface Group extends TelegramChat {
  settings: GroupSettings;
  warnings: { id: string; telegramUserId: string; name: string; count: number }[];
}

export interface Giveaway {
  id: string;
  prize: string;
  description: string | null;
  winnersCount: number;
  endsAt: string;
  status: 'RUNNING' | 'ENDED' | 'CANCELED';
  winners: { telegramUserId: string; name: string }[] | null;
  chat: { title: string };
  _count: { entries: number };
}

export interface ChannelPost {
  id: string;
  chatId: string;
  chat?: { title: string };
  text: string;
  imageUrl?: string | null;
  buttons?: { label: string; url: string }[] | null;
  reactions: string[];
  votes: number[];
  clicks: number[];
  status: 'SCHEDULED' | 'SENT' | 'FAILED' | 'CANCELED';
  sendAt?: string | null;
  repeat?: 'DAILY' | 'WEEKLY' | null;
  sentAt?: string | null;
  error?: string | null;
  createdAt: string;
}

// Photo uploads: the server signs a one-time link and the browser sends the file straight to storage
export const uploadsApi = {
  sign: (contentType: string, size: number) =>
    api.post<{ uploadUrl: string; publicUrl: string }>('/uploads/sign', { contentType, size }),
};
