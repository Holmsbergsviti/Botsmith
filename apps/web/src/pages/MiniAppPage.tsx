import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { AppStats, MiniApp } from '@hob/flow';
import { publicAppApi } from '../lib/api';
import AppRenderer, { type AppHandlers } from '../components/miniapp/AppRenderer';

// The page Telegram opens as the bot's Mini App: /app/:botId

interface TelegramWebApp {
  initData: string;
  ready: () => void;
  expand: () => void;
  close: () => void;
  openLink: (url: string) => void;
  openTelegramLink: (url: string) => void;
  openInvoice: (url: string, callback: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void) => void;
  showAlert: (message: string) => void;
  setHeaderColor?: (color: string) => void;
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp };
  }
}

const SDK_URL = 'https://telegram.org/js/telegram-web-app.js';

function loadSdk(): Promise<TelegramWebApp | null> {
  if (window.Telegram?.WebApp) return Promise.resolve(window.Telegram.WebApp);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.onload = () => resolve(window.Telegram?.WebApp ?? null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
}

const errorText = (err: unknown) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Something went wrong. Try again.';

export default function MiniAppPage() {
  const { botId } = useParams<{ botId: string }>();
  const [tg, setTg] = useState<TelegramWebApp | null>(null);
  const [data, setData] = useState<{ app: MiniApp; stats: AppStats } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await publicAppApi.get(botId!);
      setData({ app: res.data.app, stats: res.data.stats });
    } catch (err) {
      setError(errorText(err));
    }
  }, [botId]);

  useEffect(() => {
    void loadSdk().then((webApp) => {
      if (webApp) {
        webApp.ready();
        webApp.expand();
      }
      setTg(webApp);
    });
    void refresh();
  }, [refresh]);

  // Outside Telegram initData is empty; the API then refuses submits and payments
  const initData = tg?.initData ?? '';
  const notice = (message: string) => (tg?.initData ? tg.showAlert(message) : alert(message));

  const handlers: AppHandlers = {
    onSubmit: async (blockId, values) => {
      try {
        await publicAppApi.submit(botId!, initData, blockId, values);
        void refresh();
      } catch (err) {
        throw new Error(errorText(err));
      }
    },
    onBuy: async (productId) => {
      try {
        const { data: res } = await publicAppApi.invoice(botId!, initData, productId);
        tg!.openInvoice(res.link, (status) => {
          if (status === 'paid') {
            tg!.showAlert('Payment received, thank you! 🎉');
            // The payment is recorded when Telegram notifies the bot; give it a moment
            setTimeout(() => void refresh(), 1500);
          }
        });
      } catch (err) {
        notice(errorText(err));
      }
    },
    onLink: (url) => {
      if (!tg) return void window.open(url, '_blank', 'noopener');
      if (url.startsWith('https://t.me/')) tg.openTelegramLink(url);
      else tg.openLink(url);
    },
    onClose: () => tg?.close(),
  };

  if (error) {
    return <div className="min-h-screen flex items-center justify-center p-6 text-center text-gray-500">{error}</div>;
  }
  if (!data) {
    return <div className="min-h-screen flex items-center justify-center text-gray-400">Loading…</div>;
  }
  return (
    <div className="min-h-screen" style={{ background: 'var(--tg-theme-bg-color, #ffffff)' }}>
      <div className="max-w-md mx-auto">
        <AppRenderer app={data.app} stats={data.stats} handlers={handlers} />
      </div>
    </div>
  );
}
