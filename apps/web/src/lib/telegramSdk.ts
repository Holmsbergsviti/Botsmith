// Telegram's Mini App SDK, loaded on demand. Inside Telegram it exposes the signed
// user data (initData) and app controls; in a normal browser it loads but initData is empty.

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: { start_param?: string };
  ready: () => void;
  expand: () => void;
  close: () => void;
  openLink: (url: string) => void;
  openTelegramLink: (url: string) => void;
  openInvoice: (url: string, callback: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void) => void;
  showAlert: (message: string) => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  colorScheme?: 'light' | 'dark';
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp };
  }
}

const SDK_URL = 'https://telegram.org/js/telegram-web-app.js';

export function loadTelegramSdk(): Promise<TelegramWebApp | null> {
  if (window.Telegram?.WebApp) return Promise.resolve(window.Telegram.WebApp);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.onload = () => resolve(window.Telegram?.WebApp ?? null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
}

/**
 * Whether this page is open inside Telegram (as a Mini App). Google refuses to sign people in
 * from such embedded windows, so the Google button is left out there.
 */
export function insideTelegram(): boolean {
  try {
    return !!window.Telegram?.WebApp?.initData || launchedFromTelegram(window.sessionStorage.getItem('__telegram__initParams'));
  } catch {
    return !!window.Telegram?.WebApp?.initData;
  }
}

/**
 * Whether the launch parameters Telegram's script remembers for the tab came from Telegram. The script saves them
 * even in an ordinary browser, as "{}", as soon as it is loaded (it is, when you log out), so the mere presence of
 * the entry says nothing: only one carrying Telegram's own data (`tgWebAppData`) does.
 */
export function launchedFromTelegram(stored: string | null): boolean {
  if (!stored) return false;
  try {
    const params: unknown = JSON.parse(stored);
    return typeof params === 'object' && params !== null && !!(params as Record<string, unknown>).tgWebAppData;
  } catch {
    return false;
  }
}
