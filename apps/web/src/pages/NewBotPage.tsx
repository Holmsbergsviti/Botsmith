import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, ChevronRight, ChevronLeft, Bot } from 'lucide-react';
import { botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import PracticeButton from '../components/PracticeButton';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import { useT, withNodes } from '../i18n';

type StepId = 1 | 2;

interface WizardState {
  token: string;
  verifiedBotName: string;
  verifiedUsername: string;
  name: string;
  welcomeMessage: string;
  avatarUrl: string;
}

export default function NewBotPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useT();
  const [step, setStep] = useState<StepId>(1);
  const [state, setState] = useState<WizardState>({
    token: '',
    verifiedBotName: '',
    verifiedUsername: '',
    name: '',
    welcomeMessage: t("Welcome! I'm ready to help."),
    avatarUrl: '',
  });
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [createdBotId, setCreatedBotId] = useState('');

  const validateToken = async () => {
    if (!state.token.trim()) { setTokenError(t('Please enter a bot token')); return; }
    setTokenError('');
    setValidating(true);
    try {
      // We pre-validate by attempting to create the bot with token
      // Instead we call a temp create+delete. Actually, we'll just proceed
      // and let the server validate. Show a success state optimistically.
      // The real validation happens on POST /bots.
      // We'll preview by calling the API to verify.
      const res = await botsApi.create({ token: state.token.trim() });
      // Already in Botsmith under another account: now shared, so open it as it is
      if (res.data.joined) {
        toast(t('This bot was already set up in another Botsmith account. You now share it and edit the same bot.'), 'success');
        navigate(`/bots/${res.data.bot.id}`);
        return;
      }
      // Bot created directly! Skip to step 2 and 3, then redirect.
      setState((s) => ({
        ...s,
        verifiedBotName: res.data.bot.name,
        verifiedUsername: res.data.bot.username ?? '',
        name: res.data.bot.name,
      }));
      setCreatedBotId(res.data.bot.id);
      setStep(2);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Invalid token');
      setTokenError(msg);
    } finally {
      setValidating(false);
    }
  };

  const handleFinish = async () => {
    const botId = createdBotId;
    if (!botId) { toast(t('Bot creation failed'), 'error'); return; }

    setSubmitting(true);
    try {
      // Update name and welcome message
      await botsApi.update(botId, {
        name: state.name || state.verifiedBotName,
        welcomeMessage: state.welcomeMessage,
        ...(state.avatarUrl ? { avatarUrl: state.avatarUrl } : {}),
      });

      // Activate the bot
      await botsApi.activate(botId);

      toast(t('Your bot is live! 🚀'), 'success');
      // Templates live in one place, the flow builder's picker
      navigate(`/bots/${botId}/flow`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Setup failed');
      toast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { id: 1, label: t('Connect token') },
    { id: 2, label: t('Customize') },
  ];

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-2xl mx-auto px-6 py-12">
        <div className="text-center mb-10">
          <h1 className="font-serif text-4xl font-bold text-hob-indigo">{t('Create a new bot')}</h1>
          <p className="text-gray-500 mt-2">{t('Get your bot up and running in 2 steps.')}</p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-4 mb-10">
          {steps.map((s, i) => (
            <React.Fragment key={s.id}>
              <div className={`flex items-center gap-2 text-sm font-medium ${step >= s.id ? 'text-hob-indigo' : 'text-gray-400'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                  step > s.id
                    ? 'bg-green-500 text-white'
                    : step === s.id
                    ? 'bg-hob-indigo text-white'
                    : 'bg-gray-200 text-gray-400'
                }`}>
                  {step > s.id ? <CheckCircle className="w-4 h-4" /> : s.id}
                </div>
                <span className="hidden sm:block">{s.label}</span>
              </div>
              {i < steps.length - 1 && (
                <div className={`flex-1 h-0.5 ${step > s.id ? 'bg-green-400' : 'bg-gray-200'}`} />
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {/* Step 1: Token */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-2xl font-bold text-hob-indigo mb-2">{t('Connect your bot token')}</h2>
                <p className="text-gray-500 text-sm leading-relaxed">
                  {withNodes(t('1. Open Telegram and search for {botfather}'), {
                    botfather: (
                      <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="text-hob-indigo font-semibold underline">
                        @BotFather
                      </a>
                    ),
                  })}
                  <br />
                  {withNodes(t('2. Send {command} and follow the prompts.'), {
                    command: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">/newbot</code>,
                  })}
                  <br />
                  {t('3. Copy the API token and paste it below.')}
                </p>
              </div>
              <Input
                label={t('Bot token')}
                type="text"
                value={state.token}
                onChange={(e) => setState((s) => ({ ...s, token: e.target.value }))}
                placeholder="1234567890:ABCDefGHIjklMNOpqrsTUVwxyz"
                error={tokenError}
                hint={t('Your token is encrypted before storage. We never expose raw tokens.')}
              />
              {state.verifiedUsername && (
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-xl">
                  <CheckCircle className="w-4 h-4" />
                  <span>
                    {withNodes(t('Verified! Connected to {bot}'), {
                      bot: <strong>@{state.verifiedUsername}</strong>,
                    })}{' '}
                    ({state.verifiedBotName})
                  </span>
                </div>
              )}
              <Button
                onClick={validateToken}
                loading={validating}
                size="lg"
                className="w-full"
              >
                {t('Verify & continue')} <ChevronRight className="w-4 h-4" />
              </Button>
              <div className="border-t border-gray-100 pt-4 text-center space-y-2">
                <p className="text-sm text-gray-500">{t('No bot yet, or just looking around?')}</p>
                <PracticeButton className="w-full" />
              </div>
            </div>
          )}

          {/* Step 2: Customize */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-2xl font-bold text-hob-indigo mb-2">{t('Customize your bot')}</h2>
                <p className="text-gray-500 text-sm">{t('Give your bot a name and a welcome message.')}</p>
              </div>

              <div className="flex items-center gap-3 bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-xl">
                <Bot className="w-5 h-5 shrink-0" />
                <span>
                  {withNodes(t('Connected to {bot}'), { bot: <strong>@{state.verifiedUsername}</strong> })}
                </span>
              </div>

              <Input
                label={t('Bot display name')}
                value={state.name}
                onChange={(e) => setState((s) => ({ ...s, name: e.target.value }))}
                placeholder={state.verifiedBotName}
              />
              <Textarea
                label={t('Welcome message')}
                value={state.welcomeMessage}
                onChange={(e) => setState((s) => ({ ...s, welcomeMessage: e.target.value }))}
                hint={t('Sent when a user starts a conversation with your bot.')}
                rows={4}
              />
              <Input
                label={t('Avatar URL (optional)')}
                type="url"
                value={state.avatarUrl}
                onChange={(e) => setState((s) => ({ ...s, avatarUrl: e.target.value }))}
                placeholder="https://example.com/avatar.png"
              />
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setStep(1)} className="flex-1">
                  <ChevronLeft className="w-4 h-4" /> {t('Back')}
                </Button>
                <Button onClick={handleFinish} loading={submitting} variant="secondary" className="flex-1" size="lg">
                  {t('Launch bot')} 🚀
                </Button>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
