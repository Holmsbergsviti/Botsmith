import { botApi, botUrl } from './telegram.js';
import { isPublicHttpsUrl, resolvesToPublicAddress } from './netSafety.js';

// What a bot looks like in Telegram before anyone talks to it: its name, the text in the empty chat ("description",
// up to 512 characters) and the line on its profile ("short description", up to 120). They are set with the bot's own
// token, so Botsmith can change them for bots it made through Managed Bots too, with no visit to @BotFather.

export interface ProfileChange {
  name?: string;
  /** The profile picture: a public https link to a JPG or PNG, or null to take it off */
  photoUrl?: string | null;
  description?: string | null;
  shortDescription?: string | null;
}

export interface ProfileApi {
  setName: (token: string, name: string) => Promise<unknown>;
  setDescription: (token: string, description: string) => Promise<unknown>;
  setShortDescription: (token: string, shortDescription: string) => Promise<unknown>;
  setPhoto: (token: string, url: string) => Promise<unknown>;
  removePhoto: (token: string) => Promise<unknown>;
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** Downloads the picture (only from a public https address, at most 5 MB, JPG or PNG) and uploads it as the bot's profile picture */
async function uploadPhoto(token: string, url: string): Promise<void> {
  if (!isPublicHttpsUrl(url) || !(await resolvesToPublicAddress(new URL(url).hostname))) throw new Error('the picture link must be a public https address');
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'error' });
  if (!res.ok) throw new Error('the picture could not be downloaded');
  const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim();
  if (type !== 'image/jpeg' && type !== 'image/png') throw new Error('the picture must be a JPG or PNG');
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_PHOTO_BYTES) throw new Error('the picture is larger than 5 MB');
  const form = new FormData();
  form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://picture' }));
  form.append('picture', new Blob([bytes], { type }), type === 'image/png' ? 'picture.png' : 'picture.jpg');
  const answer = await fetch(botUrl(token, 'setMyProfilePhoto'), { method: 'POST', body: form, signal: AbortSignal.timeout(15_000) });
  const data = (await answer.json()) as { ok: boolean; description?: string };
  if (!data.ok) throw new Error(data.description ?? 'Telegram did not take the picture');
}

const telegramApi: ProfileApi = {
  setName: (token, name) => botApi(token, 'setMyName', { name }),
  setDescription: (token, description) => botApi(token, 'setMyDescription', { description }),
  setShortDescription: (token, shortDescription) => botApi(token, 'setMyShortDescription', { short_description: shortDescription }),
  setPhoto: uploadPhoto,
  removePhoto: (token) => botApi(token, 'removeMyProfilePhoto'),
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
  if (change.photoUrl !== undefined) await attempt('Profile picture', () => (change.photoUrl ? api.setPhoto(token, change.photoUrl) : api.removePhoto(token)));
  return problems;
}
