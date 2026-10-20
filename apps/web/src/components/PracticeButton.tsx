import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FlaskConical } from 'lucide-react';
import { botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from './ui/Button';
import { useT } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

/** Makes a practice bot (no Telegram token needed) and opens its flow builder. */
export default function PracticeButton({ variant = 'ghost', size = 'md', className }: { variant?: 'ghost' | 'primary' | 'secondary'; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { data } = await botsApi.practice();
          qc.invalidateQueries({ queryKey: ['bots'] });
          toast(t('Practice bot ready. Build and test everything; connect Telegram when you want to go live.'), 'success');
          navigate(`/bots/${data.bot.id}/flow?template=menu`);
        } catch (err) {
          toast(errorMessage(err, t('Could not create a practice bot')), 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      <FlaskConical className="w-4 h-4" /> {t('Try without a bot')}
    </Button>
  );
}
