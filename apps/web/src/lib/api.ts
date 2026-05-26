import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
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
  (res) => res,
  (err) => {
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
  register: (email: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/register', { email, password }),
  login: (email: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/login', { email, password }),
  me: () => api.get<{ user: User }>('/auth/me'),
};

// Bots
export const botsApi = {
  list: () => api.get<{ bots: Bot[] }>('/bots'),
  get: (id: string) => api.get<{ bot: Bot }>(`/bots/${id}`),
  create: (data: { token: string; name?: string }) =>
    api.post<{ bot: Bot }>('/bots', data),
  update: (id: string, data: Partial<Pick<Bot, 'name' | 'welcomeMessage' | 'avatarUrl'>>) =>
    api.patch<{ bot: Bot }>(`/bots/${id}`, data),
  delete: (id: string) => api.delete(`/bots/${id}`),
  activate: (id: string) => api.post<{ bot: Pick<Bot, 'id' | 'isActive'> }>(`/bots/${id}/activate`),
  pause: (id: string) => api.post<{ bot: Pick<Bot, 'id' | 'isActive'> }>(`/bots/${id}/pause`),
  stats: (id: string) => api.get<BotStats>(`/bots/${id}/stats`),
  applyTemplate: (id: string, templateId: string) =>
    api.post(`/bots/${id}/apply-template`, { templateId }),
};

// Commands
export const commandsApi = {
  list: (botId: string) => api.get<{ commands: Command[] }>(`/bots/${botId}/commands`),
  get: (botId: string, cid: string) => api.get<{ command: Command }>(`/bots/${botId}/commands/${cid}`),
  create: (botId: string, data: Omit<Command, 'id' | 'botId' | 'createdAt' | 'updatedAt'>) =>
    api.post<{ command: Command }>(`/bots/${botId}/commands`, data),
  update: (botId: string, cid: string, data: Partial<Omit<Command, 'id' | 'botId' | 'createdAt' | 'updatedAt'>>) =>
    api.patch<{ command: Command }>(`/bots/${botId}/commands/${cid}`, data),
  delete: (botId: string, cid: string) => api.delete(`/bots/${botId}/commands/${cid}`),
};

// Templates
export const templatesApi = {
  list: () => api.get<{ templates: Template[] }>('/templates'),
};

// Types
export interface User {
  id: string;
  email: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Bot {
  id: string;
  name: string;
  username?: string;
  avatarUrl?: string;
  welcomeMessage: string;
  isActive: boolean;
  templateId?: string;
  createdAt: string;
  updatedAt?: string;
  commandCount?: number;
  userCount?: number;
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
