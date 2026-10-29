import { describe, expect, it } from 'vitest';
import { flowSchema, newSession, step, type Action, type Flow, type FlowEvent, type Session } from '@hob/flow';
import { FLOW_TEMPLATES } from '../components/flow/templates';
import { BUNDLES } from './bundles';
import { LARP_BUNDLES } from './larp';

// Plays every chat template the way a curious person would: random taps, answers and commands, a few hundred
// times each, and checks what comes back. It finds the dead buttons, broken texts and loops that a test of
// one path misses.

/** The same "random" numbers on every run, so a failure can be replayed */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const ANSWERS: Record<string, string[]> = { text: ['Alex', 'hello'], number: ['3', '17'], email: ['a@b.co'], phone: ['+15551234567'] };
// The engine's limit on blocks in one go; a press that reaches it stops in the middle
const STEP_LIMIT = 50;
// What counts as winning something in a game
const SCORE = /gold|xp|score|point|kills|coins|tokens|lvl|level|wins/i;

interface Report {
  problems: Set<string>;
  /** Old buttons that paid out again or sent a form or a note again when tapped later */
  replays: Set<string>;
}

function explore(flow: Flow, walks: number): Report {
  const problems = new Set<string>();
  const replays = new Set<string>();
  const starts = flow.nodes.flatMap((n) => (n.type === 'start' ? [n.trigger] : []));
  // Secret codes and passwords the flow checks for, so the walks get past them
  const codes = [...new Set(flow.nodes.flatMap((n) => (n.type === 'condition' && n.value && !n.value.includes('{{') ? [n.value] : [])))];

  for (let walk = 0; walk < walks; walk++) {
    const random = seeded(walk * 7919 + 1);
    const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!;
    let session: Session = newSession({ first_name: 'Sam' });
    let shown: Action[] = [];
    const old: { event: FlowEvent; label: string }[] = [];

    const go = (event: FlowEvent, label: string) => {
      const result = step(flow, session, event, { random });
      const where = `${label} at ${session.nodeId}`;
      const human = flow.nodes.find((n) => n.id === session.nodeId)?.type === 'human';
      if (!result.handled) problems.add(`nothing answers ${where}`);
      else if (!result.actions.length && !human) problems.add(`no reply to ${where}`);
      if ((result.visited?.length ?? 0) >= STEP_LIMIT) problems.add(`${where} runs into the step limit: …${result.visited!.slice(-4).join(' > ')}`);
      for (const a of result.actions) {
        if (a.type !== 'send') continue;
        if (/NaN|undefined|\{\{/.test(a.text)) problems.add(`broken text after ${where}: ${a.text.slice(0, 80)}`);
        if (!a.text.trim()) problems.add(`empty text after ${where}`);
        for (const b of a.buttons ?? []) if (b.data && new TextEncoder().encode(b.data).length > 64) problems.add(`button data over Telegram's 64 bytes: ${b.data}`);
      }
      session = result.session;
      if (result.handled) shown = result.actions;
    };

    go({ kind: 'text', text: '/start' }, '/start');
    for (let i = 0; i < 40; i++) {
      const moves: { event: FlowEvent; label: string }[] = [];
      for (const a of shown) {
        if (a.type !== 'send') continue;
        for (const b of a.buttons ?? []) {
          if (b.data) moves.push({ event: { kind: 'callback', data: b.data }, label: `"${b.label}"` });
          else if (!b.url && !b.ownApp) moves.push({ event: { kind: 'text', text: b.label }, label: `"${b.label}"` });
        }
      }
      const at = flow.nodes.find((n) => n.id === session.nodeId);
      if (at?.type === 'question') for (const text of [...(ANSWERS[at.inputType] ?? ['x']), ...codes]) moves.push({ event: { kind: 'text', text }, label: `answer to ${at.id}` });
      if (at?.type === 'payment') moves.push({ event: { kind: 'payment', payload: `p:${at.id}` }, label: 'payment' });
      if (at?.type === 'membership') moves.push({ event: { kind: 'payment', payload: `m:${at.id}` }, label: 'membership' });
      if (at?.type === 'wait') moves.push({ event: { kind: 'resume', nodeId: at.id }, label: 'end of the wait' });
      if (at?.type === 'subscribe') moves.push({ event: { kind: 'joined', nodeId: at.id, member: true }, label: 'joined' });
      if (at?.type === 'request') moves.push({ event: { kind: 'response', nodeId: at.id, ok: random() < 0.5, status: 200, values: {} }, label: 'API answer' });

      if (!moves.length || random() < 0.05) {
        if (!moves.length && random() < 0.3) break;
        const command = pick(starts);
        go({ kind: 'text', text: command }, command);
        continue;
      }

      // Now and then, tap a button of an older message instead (one-tap messages can't be tapped twice)
      if (old.length > 3 && random() < 0.15) {
        const { event, label } = pick(old);
        const stillShown = shown.some((a) => a.type === 'send' && a.buttons?.some((b) => event.kind === 'callback' && b.data === event.data));
        if (!stillShown && event.kind === 'callback') {
          const before = session.vars;
          const result = step(flow, session, event, { random });
          const won = Object.keys(result.session.vars).filter((k) => SCORE.test(k) && Number(result.session.vars[k]) > Number(before[k] ?? 0));
          const sent = result.actions.some((a) => a.type === 'submit' || a.type === 'notify');
          if (won.length || sent) replays.add(`${label} (${event.data})${won.length ? ` adds to ${won.join(', ')}` : ''}${sent ? ' sends again' : ''}`);
        }
      }
      for (const a of shown) if (a.type === 'send' && !a.oneTap) for (const b of a.buttons ?? []) if (b.data) old.push({ event: { kind: 'callback', data: b.data }, label: `"${b.label}"` });

      const move = pick(moves);
      go(move.event, move.label);
    }
  }
  return { problems, replays };
}

describe('every chat template, played', () => {
  it('answers every button and message, with whole texts and no endless loops', () => {
    const found: string[] = [];
    for (const tpl of FLOW_TEMPLATES) {
      const { problems } = explore(flowSchema.parse({ version: 1, nodes: tpl.nodes }), 60);
      for (const p of problems) found.push(`${tpl.id}: ${p}`);
    }
    expect(found).toEqual([]);
  }, 60_000);

  it("games can't be won twice by tapping old buttons", () => {
    const found: string[] = [];
    for (const game of LARP_BUNDLES) {
      const { problems, replays } = explore(flowSchema.parse({ version: 1, nodes: game.flow }), 250);
      for (const p of problems) found.push(`${game.id}: ${p}`);
      // Help menus keep working on purpose: someone may need a game master more than once
      for (const r of replays) if (!r.includes('(b:help:')) found.push(`${game.id}: ${r}`);
    }
    expect(found).toEqual([]);
  }, 60_000);

  it('makes the choices of in-chat games one-tap, and leaves help menus and plain menus working', () => {
    const flow = (id: string) => BUNDLES.find((b) => b.id === id)!.flow;
    const message = (id: string, node: string) => flow(id).find((n) => n.id === node);
    const fight = message('dungeon_rpg', 'fight');
    expect(fight?.type === 'message' && fight.oneTap).toBe(true);
    const help = message('larp_weekend', 'help');
    expect(help?.type === 'message' && help.oneTap).toBeFalsy();
    const consent = message('larp_weekend', 'consent');
    expect(consent?.type === 'message' && consent.oneTap).toBe(true);
    // A business bot's menu keeps working, so people can scroll up and tap it again
    expect(BUNDLES.filter((b) => !LARP_BUNDLES.some((g) => g.id === b.id)).some((b) => b.flow.some((n) => n.type === 'message' && n.oneTap))).toBe(false);
  });
});
