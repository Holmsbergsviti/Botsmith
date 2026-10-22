import { botApi } from './telegram.js';

// What a bot looks like in Telegram before anyone talks to it: its name, the text in the empty chat ("description",
// up to 512 characters) and the line on its profile ("short description", up to 120). They are set with the bot's own
// token, so Botsmith can change them for bots it made through Managed Bots too, with no visit to @BotFather.

export interface ProfileChange {
  name?: string;
  description?: string | null;
  shortDescription?: string | null;
}

export interface ProfileApi {
  setName: (token: string, name: string) => Promise<unknown>;
  setDescription: (token: string, description: string) => Promise<unknown>;
  setShortDescription: (token: string, shortDescription: string) => Promise<unknown>;
}

const telegramApi: ProfileApi = {
  setName: (token, name) => botApi(token, 'setMyName', { name }),
  setDescription: (token, description) => botApi(token, 'setMyDescription', { description }),
  setShortDescription: (token, shortDescription) => botApi(token, 'setMyShortDescription', { short_description: shortDescription }),
};

/**
 * Sends what changed to Telegram. An empty text puts Telegram's own text back. Returns a message for each thing that
 * could not be set (Telegram limits how often a name can change, for one), and nothing when all went through.
 */
export async function syncProfile(token: string, change: ProfileChange, api: ProfileApi = telegramApi): Promise<string[]> {
  const problems: string[] = [];
  const attempt = async (what: string, job: () => Promise<unknown>) => {
    try {
      await job();
    } catch (err) {
      problems.push(`${what}: ${err instanceof Error ? err.message : 'failed'}`);
    }
  };
  if (change.name !== undefined) await attempt('Name', () => api.setName(token, change.name!.slice(0, 64)));
  if (change.description !== undefined) await attempt('Start screen text', () => api.setDescription(token, (change.description ?? '').slice(0, 512)));
  if (change.shortDescription !== undefined) await attempt('About text', () => api.setShortDescription(token, (change.shortDescription ?? '').slice(0, 120)));
  return problems;
}
