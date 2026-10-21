import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import { newSession, step, type Action, type Flow, type FlowEvent, type OutButton, type Session } from '@hob/flow';
import { useT, type TFn } from '../../i18n';

// Runs the flow in the browser with the same engine the live bot uses, so people
// can try their bot without Telegram. Payments and saved answers are simulated.

type Bubble =
  | { from: 'user'; text: string }
  | { from: 'bot'; text: string; imageUrl?: string; buttons?: OutButton[]; inline: boolean }
  | { from: 'system'; text: string };

interface Props {
  flow: Flow | null;
  /** Reports the block the conversation is parked on, to highlight it on the canvas */
  onActiveChange: (nodeId: string | null) => void;
  /** Leave out the heading when something around the chat already shows one (phone sheet) */
  hideTitle?: boolean;
}

const PROFILE = { first_name: 'Alex', username: 'alex', last_name: '', ref_link: 'https://t.me/your_bot?start=r12345', referrals: '0' };

export default function TestChat({ flow, onActiveChange, hideTitle }: Props) {
  const { t } = useT();
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [session, setSession] = useState<Session>(() => newSession(PROFILE));
  const [keyboard, setKeyboard] = useState<OutButton[]>([]);
  const [input, setInput] = useState('');
  const scroller = useRef<HTMLDivElement>(null);

  const commands = flow?.nodes.flatMap((n) => (n.type === 'start' ? [n.trigger] : [])) ?? [];

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [bubbles]);

  const reset = () => {
    setBubbles([]);
    setSession(newSession(PROFILE));
    setKeyboard([]);
    onActiveChange(null);
  };

  const dispatch = (event: FlowEvent, echo?: string) => {
    if (!flow) return;
    const next: Bubble[] = echo ? [{ from: 'user', text: echo }] : [];
    const result = step(flow, session, event);
    if (!result.handled) {
      next.push({ from: 'system', text: t("The bot doesn't reply to this. Try a command or a button.") });
    }
    for (const action of result.actions) next.push(...render(action, setKeyboard, t));
    setBubbles((b) => [...b, ...next]);
    setSession(result.session);
    onActiveChange(result.session.nodeId);
  };

  const sendText = (text: string) => {
    if (!text.trim()) return;
    dispatch({ kind: 'text', text }, text);
    setInput('');
  };

  const press = (b: OutButton) => {
    if (b.ownApp) {
      setBubbles((all) => [...all, { from: 'system', text: t("This opens your Mini App inside Telegram once the bot is published.") }]);
      return;
    }
    if (b.url) {
      window.open(b.url, '_blank', 'noopener');
      return;
    }
    if (b.data?.startsWith('joined:') || b.data?.startsWith('notjoined:')) {
      const member = b.data.startsWith('joined:');
      dispatch({ kind: 'joined', nodeId: b.data.split(':')[1]!, member }, member ? `✅ ${t('Joined (test)')}` : `🚫 ${t('Not joined (test)')}`);
      return;
    }
    if (b.data?.startsWith('resume:')) {
      dispatch({ kind: 'resume', nodeId: b.data.slice(7) }, `⏩ ${t('Skipped the wait')}`);
      return;
    }
    if (b.data?.startsWith('p:') || b.data?.startsWith('m:')) {
      dispatch({ kind: 'payment', payload: b.data }, `💳 ${b.label}`);
      return;
    }
    dispatch({ kind: 'callback', data: b.data! }, b.label);
  };

  if (!flow) {
    return <p className="text-sm text-red-600">{t('Fix the problem shown at the top to try the bot.')}</p>;
  }

  return (
    <div className="flex flex-col h-full min-h-0 -m-4">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100">
        <div>
          {!hideTitle && <h2 className="font-serif text-lg font-bold text-hob-indigo">{t('Test chat')}</h2>}
          <p className="text-[11px] text-gray-500">{t('Uses your unsaved changes. Nothing is sent or saved.')}</p>
        </div>
        <button onClick={reset} className="p-2 text-gray-400 hover:text-hob-indigo" title={t('Start over')}>
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      <div ref={scroller} className="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-[#e7ebf0]">
        {!bubbles.length && (
          <div className="text-center text-xs text-gray-500 py-6 space-y-2">
            <p>{t('Send a command to start, just like in Telegram.')}</p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {commands.map((c) => (
                <button key={c} onClick={() => sendText(c)} className="px-2.5 py-1 rounded-full bg-white text-hob-indigo font-medium shadow-sm">
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
        {bubbles.map((b, i) =>
          b.from === 'system' ? (
            <p key={i} className="text-center text-[11px] text-gray-500 px-4">{b.text}</p>
          ) : b.from === 'user' ? (
            <div key={i} className="flex justify-end">
              <p className="max-w-[80%] rounded-2xl rounded-br-sm bg-[#e1ffc7] px-3 py-1.5 text-sm whitespace-pre-wrap">{b.text}</p>
            </div>
          ) : (
            <div key={i} className="max-w-[85%] space-y-1">
              <div className="rounded-2xl rounded-bl-sm bg-white shadow-sm overflow-hidden">
                {b.imageUrl && <img src={b.imageUrl} alt="" className="w-full max-h-48 object-cover" />}
                <p className="px-3 py-1.5 text-sm whitespace-pre-wrap">{b.text}</p>
              </div>
              {b.inline &&
                b.buttons?.map((btn, j) => (
                  <button
                    key={j}
                    onClick={() => press(btn)}
                    className="w-full rounded-lg bg-white/80 hover:bg-white px-3 py-1.5 text-sm text-sky-700 font-medium shadow-sm"
                  >
                    {btn.ownApp ? '📱 ' : btn.url ? (btn.app ? '📱 ' : '🔗 ') : ''}
                    {btn.label}
                  </button>
                ))}
            </div>
          ),
        )}
      </div>

      <form
        className="flex gap-2 px-3 py-2 border-t border-gray-100 bg-white"
        onSubmit={(e) => {
          e.preventDefault();
          sendText(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('Message')}
          className="flex-1 px-3 py-2 rounded-xl bg-gray-100 text-sm outline-none focus:ring-2 focus:ring-hob-indigo/20"
        />
        <button className="p-2 rounded-xl bg-hob-indigo text-white" title={t('Send')}>
          <Send className="w-4 h-4" />
        </button>
      </form>
      {keyboard.length > 0 && (
        <div className="grid grid-cols-2 gap-1 px-3 pb-3 bg-white">
          {keyboard.map((btn, j) => (
            <button
              key={j}
              onClick={() => (btn.url || btn.ownApp ? press(btn) : sendText(btn.label))}
              className="rounded-lg bg-gray-100 hover:bg-gray-200 px-2 py-2 text-sm text-hob-charcoal"
            >
              {btn.app || btn.ownApp ? '📱 ' : ''}
              {btn.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function render(action: Action, setKeyboard: (k: OutButton[]) => void, t: TFn): Bubble[] {
  switch (action.type) {
    case 'send':
      if (action.keyboard === 'reply') setKeyboard((action.buttons ?? []).filter((b) => !b.url || b.app || b.ownApp));
      return [
        { from: 'bot', text: action.text, imageUrl: action.imageUrl, buttons: action.buttons, inline: action.keyboard !== 'reply' },
      ];
    case 'invoice':
      return [
        {
          from: 'bot',
          text: `🧾 ${action.title}\n${action.description}`,
          buttons: [{ label: t('Pay {stars} ⭐ (test)', { stars: action.amount }), data: action.payload }],
          inline: true,
        },
      ];
    case 'submit':
      return [
        {
          from: 'system',
          text: `✅ ${t('Saved to "{form}": {values}', { form: action.formName, values: Object.values(action.data).join(', ') || t('(empty)') })}`,
        },
      ];
    case 'tag':
      return [
        {
          from: 'system',
          text: `🏷️ ${t('Tags')} ${[...action.add.map((tag) => `+${tag}`), ...action.remove.map((tag) => `−${tag}`)].join(' ')}`,
        },
      ];
    case 'notify':
      return [{ from: 'system', text: `🔔 ${t('You\'d get an alert: "{text}"', { text: action.text })}` }];
    case 'webhook':
      return [{ from: 'system', text: `🔗 ${t('Would send {data} to {host}', { data: JSON.stringify(action.data), host: new URL(action.url).host })}` }];
    case 'wait':
      return [
        {
          from: 'bot',
          text: `⏳ ${t('The bot waits {delay} here.', { delay: formatDelay(action.delayMs, t) })}`,
          buttons: [{ label: t('Skip the wait (test only)'), data: `resume:${action.nodeId}` }],
          inline: true,
        },
      ];
    case 'membershipInvoice':
      return [
        {
          from: 'bot',
          text: `⭐ ${action.title}\n\n${action.description}\n\n${t('{stars} Stars a month. Cancel any time in Telegram.', { stars: action.amount })}`,
          buttons: [{ label: t('Subscribe for {stars} ⭐ a month (test)', { stars: action.amount }), data: action.payload }],
          inline: true,
        },
      ];
    case 'checkJoin':
      return [
        {
          from: 'bot',
          text: `👥 ${t("The bot checks whether they're in {channel}. Pick what happens (test only):", { channel: action.channel })}`,
          buttons: [
            { label: t('They joined'), data: `joined:${action.nodeId}` },
            { label: t("They didn't"), data: `notjoined:${action.nodeId}` },
          ],
          inline: true,
        },
      ];
    case 'handoff':
      return [
        ...(action.text ? [{ from: 'bot' as const, text: action.text, inline: true }] : []),
        { from: 'system', text: `🧑‍💼 ${t('Handed to you. The bot stays quiet until you reply from the inbox or they send a command.')}` },
      ];
  }
}

function formatDelay(ms: number, t: TFn): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes >= 1440) {
    const count = Math.round(minutes / 1440);
    return count === 1 ? t('1 day') : t('{count} days', { count });
  }
  if (minutes >= 60) {
    const count = Math.round(minutes / 60);
    return count === 1 ? t('1 hour') : t('{count} hours', { count });
  }
  return minutes === 1 ? t('1 minute') : t('{count} minutes', { count: minutes });
}
