import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { authApi } from '../lib/api';
import { useT } from '../i18n';

/**
 * "Continue with Telegram" on the website. It opens the Botsmith bot; the bot answers with a
 * link that signs the person in here. Shows nothing until the bot is set up on the server.
 */
export default function TelegramButton({ divider = false }: { divider?: boolean }) {
  const { t } = useT();
  const { data } = useQuery({
    queryKey: ['telegram-bot'],
    queryFn: () => authApi.telegramBot().then((r) => r.data.username),
    staleTime: Infinity,
    retry: false,
  });
  if (!data) return null;
  return (
    <div className={divider ? 'mb-5' : 'mb-3'}>
      <a
        href={`https://t.me/${data}?start=login`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-10 w-full max-w-[400px] mx-auto items-center justify-center gap-3 rounded-xl bg-[#229ED9] text-sm font-semibold text-white shadow-sm transition hover:brightness-95 active:scale-[0.99]"
      >
        <Send className="h-4 w-4" /> {t('Continue with Telegram')}
      </a>
      <p className="text-xs text-gray-500 text-center mt-2">{t('Telegram sends you a link to finish signing in.')}</p>
      {divider && (
        <div className="flex items-center gap-3 mt-5 text-xs text-gray-400">
          <span className="flex-1 h-px bg-gray-200" /> {t('or with email')} <span className="flex-1 h-px bg-gray-200" />
        </div>
      )}
    </div>
  );
}
