import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { AppStats, MiniApp } from '@hob/flow';
import { publicAppApi } from '../lib/api';
import AppRenderer, { type AppHandlers } from '../components/miniapp/AppRenderer';
import { loadTelegramSdk as loadSdk, type TelegramWebApp } from '../lib/telegramSdk';
import { themeCss } from '../components/miniapp/themes';
import { useT } from '../i18n';

// The page Telegram opens as the bot's Mini App: /app/:botId

const errorText = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function MiniAppPage() {
  const { botId } = useParams<{ botId: string }>();
  const { t } = useT();
  const [tg, setTg] = useState<TelegramWebApp | null>(null);
  const [data, setData] = useState<{ app: MiniApp; stats: AppStats } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await publicAppApi.get(botId!);
      setData({ app: res.data.app, stats: res.data.stats });
    } catch (err) {
      setError(errorText(err, t('Something went wrong. Please try again.')));
    }
  }, [botId, t]);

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

  // A theme with its own page colour also colours Telegram's header and the strip behind the page
  const themeBg = data?.app.theme?.bg;
  useEffect(() => {
    if (!tg || !themeBg) return;
    tg.setHeaderColor?.(themeBg);
    tg.setBackgroundColor?.(themeBg);
  }, [tg, themeBg]);

  // Outside Telegram initData is empty; the API then refuses submits and payments
  const initData = tg?.initData ?? '';
  const notice = (message: string) => (tg?.initData ? tg.showAlert(message) : alert(message));

  const handlers: AppHandlers = {
    onSubmit: async (blockId, values) => {
      try {
        await publicAppApi.submit(botId!, initData, blockId, values);
        void refresh();
      } catch (err) {
        throw new Error(errorText(err, t('Something went wrong. Please try again.')));
      }
    },
    onList: async (blockId, op) => {
      try {
        const { data: res } = await publicAppApi.list(botId!, initData, blockId, op);
        return res.items;
      } catch (err) {
        throw new Error(errorText(err, t('Something went wrong. Please try again.')));
      }
    },
    onSlots: async (blockId, service, date) => {
      const { data: res } = await publicAppApi.slots(botId!, blockId, service, date);
      return res.times;
    },
    onBook: async (blockId, booking) => {
      try {
        await publicAppApi.book(botId!, initData, blockId, booking);
      } catch (err) {
        throw new Error(errorText(err, t('Something went wrong. Please try again.')));
      }
    },
    onMyBookings: async (blockId) => {
      const { data: res } = await publicAppApi.myBookings(botId!, initData, blockId);
      return res.bookings;
    },
    onCancelBooking: async (blockId, id, reason) => {
      try {
        await publicAppApi.cancelBooking(botId!, initData, blockId, id, reason);
      } catch (err) {
        throw new Error(errorText(err, t('Something went wrong. Please try again.')));
      }
    },
    onMoveTimes: async (blockId, id, date) => {
      const { data: res } = await publicAppApi.moveTimes(botId!, initData, blockId, id, date);
      return res.times;
    },
    onMoveBooking: async (blockId, id, date, time) => {
      try {
        await publicAppApi.moveBooking(botId!, initData, blockId, id, date, time);
      } catch (err) {
        throw new Error(errorText(err, t('Something went wrong. Please try again.')));
      }
    },
    onBuy: async (productId) => {
      try {
        const { data: res } = await publicAppApi.invoice(botId!, initData, productId);
        tg!.openInvoice(res.link, (status) => {
          if (status === 'paid') {
            tg!.showAlert(t('Payment received, thank you! 🎉'));
            // The payment is recorded when Telegram notifies the bot; give it a moment
            setTimeout(() => void refresh(), 1500);
          }
        });
      } catch (err) {
        notice(errorText(err, t('Something went wrong. Please try again.')));
      }
    },
    onLink: (url) => {
      // Phone and email links open the phone's own app (Telegram's openLink only takes web pages)
      if (/^(tel|mailto):/.test(url)) return void (window.location.href = url);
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
    return <div className="min-h-screen flex items-center justify-center text-gray-400">{t('Loading…')}</div>;
  }
  return (
    <div className="min-h-screen" style={{ ...themeCss(data.app.theme), background: 'var(--tg-theme-bg-color, #ffffff)' }}>
      <div className="max-w-md mx-auto min-h-screen flex flex-col">
        <AppRenderer className="flex-1" app={data.app} stats={data.stats} handlers={handlers} />
      </div>
    </div>
  );
}
