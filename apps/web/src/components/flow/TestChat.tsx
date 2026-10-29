import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import { LIST_DEFAULTS, MAX_ITEMS, TAPPED_DATA, cleanText, newSession, renderList, step, type Action, type Flow, type FlowEvent, type OutButton, type Session } from '@hob/flow';
import { useT, type TFn } from '../../i18n';
import { flowsApi } from '../../lib/api';
import { linkTarget, splitLinks } from './links';
import RichText from '../RichText';

// Runs the flow in the browser with the same engine the live bot uses, so people
// can try their bot without Telegram. Payments and saved answers are simulated.

// A saved list in the test: same drawing as the live bot, kept in memory only
interface TestItem {
  id: string;
  text: string;
  done: boolean;
}
type ListRef = { nodeId: string; list: string; title?: string; emptyText?: string };

type Bubble =
  | { from: 'user'; text: string }
  | { from: 'list'; ref: ListRef }
  | { from: 'bot'; text: string; rich?: boolean; imageUrl?: string; buttons?: OutButton[]; inline: boolean; oneTap?: boolean }
  | { from: 'system'; text: string };

interface Props {
  flow: Flow | null;
  /** Reports the block the conversation is parked on, to highlight it on the canvas */
  onActiveChange: (nodeId: string | null) => void;
  /** Leave out the heading when something around the chat already shows one (phone sheet) */
  hideTitle?: boolean;
  /** Lets API request blocks make their call for real (through the API, which the browser can't do itself) */
  botId?: string;
}

const PROFILE = { first_name: 'Alex', username: 'alex', last_name: '', ref_link: 'https://t.me/your_bot?start=r12345', referrals: '0' };

export default function TestChat({ flow, onActiveChange, hideTitle, botId }: Props) {
  const { t, tMessage } = useT();
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [session, setSession] = useState<Session>(() => newSession(PROFILE));
  const [keyboard, setKeyboard] = useState<OutButton[]>([]);
  const [input, setInput] = useState('');
  // Saved lists, by name, and what the chat is waiting for after ➕ or ✏️
  const [lists, setLists] = useState<Record<string, TestItem[]>>({});
  const [listPrompt, setListPrompt] = useState<{ mode: 'add'; ref: ListRef } | { mode: 'edit'; list: string; id: string } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const commands = flow?.nodes.flatMap((n) => (n.type === 'start' ? [n.trigger] : [])) ?? [];

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [bubbles]);

  const reset = () => {
    setBubbles([]);
    setSession(newSession(PROFILE));
    setKeyboard([]);
    setLists({});
    setListPrompt(null);
    onActiveChange(null);
  };

  const dispatch = (event: FlowEvent, echo?: string, from: Session = session) => {
    if (!flow) return;
    const next: Bubble[] = echo ? [{ from: 'user', text: echo }] : [];
    const result = step(flow, from, event);
    if (!result.handled) {
      next.push({ from: 'system', text: t("The bot doesn't reply to this. Try a command or a button.") });
    }
    for (const action of result.actions) {
      if (action.type === 'listAdd') {
        addTestItem(action.list, action.text);
        next.push({ from: 'system', text: `📝 ${t('Saved to the list "{list}": {text}', { list: action.list, text: action.text })}` });
      } else if (action.type === 'listShow') {
        next.push({ from: 'list', ref: { nodeId: action.nodeId, list: action.list, title: action.title, emptyText: action.emptyText } });
      } else {
        next.push(...render(action, setKeyboard, t));
      }
    }
    setBubbles((b) => [...b, ...next]);
    setSession(result.session);
    onActiveChange(result.session.nodeId);
    const call = result.actions.find((a): a is Extract<Action, { type: 'request' }> => a.type === 'request');
    if (call) void callApi(call, result.session);
  };

  // An API request block: make the call through Botsmith and carry on with the answer
  const callApi = async (call: Extract<Action, { type: 'request' }>, after: Session) => {
    let answer = { ok: false, status: 0, values: {} as Record<string, string>, note: t('Open the test chat from your bot to make real calls.') };
    if (botId) {
      try {
        const { data } = await flowsApi.testRequest(botId, call);
        answer = { ...data, note: data.note ?? '' };
      } catch (err) {
        answer.note = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Something went wrong. Please try again.');
      }
    }
    const saved = Object.entries(answer.values).map(([k, v]) => `${k} = ${v || '""'}`).join('\n');
    setBubbles((b) => [
      ...b,
      {
        from: 'system',
        text: answer.ok
          ? `✅ ${t('Answered {status}.', { status: answer.status })}${saved ? `\n${saved}` : ''}`
          : `⚠️ ${t('The call failed ({status}): {reason}', { status: answer.status || '—', reason: tMessage(answer.note).slice(0, 200) || t('no answer') })}`,
      },
    ]);
    dispatch({ kind: 'response', nodeId: call.nodeId, ok: answer.ok, status: answer.status, values: answer.values }, undefined, after);
  };

  const addTestItem = (list: string, text: string) => {
    const clean = cleanText(text);
    if (!clean) return;
    setLists((all) => {
      const items = all[list] ?? [];
      return items.length >= MAX_ITEMS ? all : { ...all, [list]: [...items, { id: Math.random().toString(36).slice(2, 8), text: clean, done: false }] };
    });
  };

  // The ➕, ✏️, ✅, 🗑 and ⬆️ buttons under a shown list, acting on the in-memory list
  const listAction = (data: string) => {
    const [, action, ref] = data.split(':');
    if (action === 'a') {
      const node = flow?.nodes.find((n) => n.id === ref);
      if (node?.type !== 'listShow') return;
      const listRef = { nodeId: node.id, list: node.list, title: node.title, emptyText: node.emptyText };
      setListPrompt({ mode: 'add', ref: listRef });
      setBubbles((b) => [...b, { from: 'bot', text: node.addPrompt?.trim() || LIST_DEFAULTS.add, inline: true }]);
      return;
    }
    const list = Object.keys(lists).find((name) => lists[name]!.some((i) => i.id === ref));
    if (!list) return;
    const items = lists[list]!;
    const index = items.findIndex((i) => i.id === ref);
    if (action === 'e') {
      setListPrompt({ mode: 'edit', list, id: ref! });
      const node = flow?.nodes.find((n) => n.type === 'listShow' && n.list === list);
      const ask = (node?.type === 'listShow' && node.editPrompt?.trim()) || LIST_DEFAULTS.edit;
      setBubbles((b) => [...b, { from: 'bot', text: `${ask}\n\n${items[index]!.text}`, inline: true }]);
      return;
    }
    const next = items.map((i) => ({ ...i }));
    if (action === 't') next[index]!.done = !next[index]!.done;
    else if (action === 'd') next.splice(index, 1);
    else if (action === 'u' && index > 0) [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
    setLists((all) => ({ ...all, [list]: next }));
  };

  const sendText = (text: string) => {
    if (!text.trim()) return;
    // A list asked for something: this message is the answer (a command cancels the question)
    if (listPrompt && !text.startsWith('/')) {
      const prompt = listPrompt;
      setListPrompt(null);
      setInput('');
      if (prompt.mode === 'add') {
        addTestItem(prompt.ref.list, text);
        setBubbles((b) => [...b, { from: 'user', text }, { from: 'list', ref: prompt.ref }]);
      } else {
        setLists((all) => ({ ...all, [prompt.list]: (all[prompt.list] ?? []).map((i) => (i.id === prompt.id ? { ...i, text: cleanText(text) || i.text } : i)) }));
        const node = flow?.nodes.find((n) => n.type === 'listShow' && n.list === prompt.list);
        setBubbles((b) => [
          ...b,
          { from: 'user', text },
          ...(node?.type === 'listShow' ? [{ from: 'list' as const, ref: { nodeId: node.id, list: node.list, title: node.title, emptyText: node.emptyText } }] : []),
        ]);
      }
      return;
    }
    setListPrompt(null);
    dispatch({ kind: 'text', text }, text);
    setInput('');
  };

  // Follow a link in a new tab; if the browser or the address won't allow it here, say it will work on the bot
  const note = (text: string) => setBubbles((all) => [...all, { from: 'system', text }]);
  const openLink = (url: string) => {
    const target = linkTarget(url);
    if (target.kind === 'other') {
      note(t('This link ({scheme}) cannot be followed here, but it will work on the bot in Telegram.', { scheme: target.scheme }));
      return;
    }
    const tab = window.open(target.href, '_blank');
    if (tab) tab.opener = null;
    else note(t('The browser blocked this link, so it cannot be followed here. It will work on the bot in Telegram.'));
  };

  const press = (b: OutButton, bubble?: number) => {
    // The ✓ a one-tap message is left with does nothing, as in Telegram
    if (b.data === TAPPED_DATA) return;
    if (bubble !== undefined && b.data) {
      setBubbles((all) =>
        all.map((m, i) =>
          i === bubble && m.from === 'bot' && m.oneTap
            ? { ...m, buttons: [{ label: `✓ ${b.label}`, data: TAPPED_DATA }, ...(m.buttons ?? []).filter((x) => !x.data)] }
            : m,
        ),
      );
    }
    if (b.ownApp) {
      setBubbles((all) => [...all, { from: 'system', text: t("This opens your Mini App inside Telegram once the bot is published.") }]);
      return;
    }
    if (b.url) {
      openLink(b.url);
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
          b.from === 'list' ? (
            <ListBubble key={i} ref_={b.ref} items={lists[b.ref.list] ?? []} onPress={listAction} />
          ) : b.from === 'system' ? (
            <p key={i} className="text-center text-[11px] text-gray-500 px-4">{b.text}</p>
          ) : b.from === 'user' ? (
            <div key={i} className="flex justify-end">
              <p className="max-w-[80%] rounded-2xl rounded-br-sm bg-[#e1ffc7] px-3 py-1.5 text-sm whitespace-pre-wrap">{b.text}</p>
            </div>
          ) : (
            <div key={i} className="max-w-[85%] space-y-1">
              <div className="rounded-2xl rounded-bl-sm bg-white shadow-sm overflow-hidden">
                {b.imageUrl && <img src={b.imageUrl} alt="" className="w-full max-h-48 object-cover" />}
                <p className="px-3 py-1.5 text-sm whitespace-pre-wrap break-words">
                  {b.rich ? <RichText text={b.text} autolink /> : splitLinks(b.text).map((part, k) =>
                    part.href ? (
                      <a key={k} href={part.href} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline">
                        {part.text}
                      </a>
                    ) : (
                      part.text
                    ),
                  )}
                </p>
              </div>
              {b.inline &&
                b.buttons?.map((btn, j) => (
                  <button
                    key={j}
                    onClick={() => press(btn, i)}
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

function ListBubble({ ref_, items, onPress }: { ref_: ListRef; items: TestItem[]; onPress: (data: string) => void }) {
  const shown = items.slice(0, 10);
  const message = renderList(shown, items.length, { nodeId: ref_.nodeId, title: ref_.title, emptyText: ref_.emptyText });
  // Buttons that share a row number sit on one line, like under the real message
  const rows = new Map<number, typeof message.buttons>();
  message.buttons.forEach((b) => rows.set(b.row, [...(rows.get(b.row) ?? []), b]));
  return (
    <div className="max-w-[85%] space-y-1">
      <div className="rounded-2xl rounded-bl-sm bg-white shadow-sm overflow-hidden">
        <p className="px-3 py-1.5 text-sm whitespace-pre-wrap">{message.text}</p>
      </div>
      {[...rows.entries()].map(([row, buttons]) => (
        <div key={row} className="flex gap-1">
          {buttons.map((btn) => (
            <button key={btn.data} onClick={() => onPress(btn.data)} className="flex-1 rounded-lg bg-white/80 hover:bg-white px-2 py-1.5 text-sm text-sky-700 font-medium shadow-sm">
              {btn.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function render(action: Action, setKeyboard: (k: OutButton[]) => void, t: TFn): Bubble[] {
  switch (action.type) {
    case 'send':
      if (action.keyboard === 'reply') setKeyboard((action.buttons ?? []).filter((b) => !b.url || b.app || b.ownApp));
      return [
        { from: 'bot', text: action.text, rich: action.rich, imageUrl: action.imageUrl, buttons: action.buttons, inline: action.keyboard !== 'reply', oneTap: action.oneTap },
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
    case 'listAdd':
    case 'listShow':
      // Drawn by the chat itself, which keeps the lists
      return [];
    case 'request': {
      let host = action.url;
      try {
        host = new URL(action.url).host;
      } catch {
        // Shown as typed
      }
      return [{ from: 'system', text: `🌐 ${t('Calling {method} {host}…', { method: action.method, host })}` }];
    }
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
