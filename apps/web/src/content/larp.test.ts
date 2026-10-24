import { describe, expect, it } from 'vitest';
import { appSchema, callbackData, flowSchema, newSession, outgoing, step, type Flow, type FlowEvent, type Session } from '@hob/flow';
import { BUNDLES } from './bundles';
import { LARP_APPS, LARP_BUNDLES } from './larp';
import { APP_TEMPLATES } from '../components/miniapp/appBlocks';
import { FLOW_TEMPLATES } from '../components/flow/templates';

const bundle = (id: string) => LARP_BUNDLES.find((b) => b.id === id)!;
const flowOf = (id: string): Flow => flowSchema.parse({ version: 1, nodes: bundle(id).flow });
// Answers are escaped so they can never become formatting; the sender removes the backslashes
const sent = (r: ReturnType<typeof step>) => r.actions.flatMap((a) => (a.type === 'send' ? [a.text.replace(/\\(.)/g, '$1')] : []));

type Move = string | [node: string, button: string];

/** Plays a flow from /start: each move is a text or a button press, with the same "random" number every time */
function play(flow: Flow, moves: Move[], random = 0.5, vars: Record<string, string> = {}) {
  let session: Session = newSession(vars);
  let last = step(flow, session, { kind: 'text', text: '/start' }, { random: () => random });
  session = last.session;
  const said: string[] = sent(last);
  const actions = [...last.actions];
  for (const move of moves) {
    const event: FlowEvent = typeof move === 'string' ? { kind: 'text', text: move } : { kind: 'callback', data: callbackData(move[0], move[1]) };
    last = step(flow, session, event, { random: () => random });
    session = last.session;
    said.push(...sent(last));
    actions.push(...last.actions);
  }
  return { said, session, actions };
}

describe('LARP templates', () => {
  it('has ten games, each a chat and a Mini App', () => {
    expect(LARP_BUNDLES).toHaveLength(10);
    expect(LARP_APPS).toHaveLength(10);
    expect(new Set(LARP_BUNDLES.map((b) => b.id)).size).toBe(10);
    for (const b of LARP_BUNDLES) {
      expect(BUNDLES.some((x) => x.id === b.id)).toBe(true);
      expect(APP_TEMPLATES.some((x) => x.id === b.id)).toBe(true);
      expect(FLOW_TEMPLATES.some((x) => x.id === `${b.id}_chat`)).toBe(true);
    }
  });

  it('are valid chats and apps, and every step leads somewhere that exists', () => {
    const problems: string[] = [];
    for (const b of LARP_BUNDLES) {
      const flow = flowSchema.safeParse({ version: 1, nodes: b.flow });
      if (!flow.success) flow.error.issues.forEach((i) => problems.push(`${b.id} chat ${i.path.join('.')}: ${i.message}`));
      const app = appSchema.safeParse(b.app);
      if (!app.success) app.error.issues.forEach((i) => problems.push(`${b.id} app ${i.path.join('.')}: ${i.message}`));
      const ids = new Set(b.flow.map((n) => n.id));
      for (const node of b.flow) for (const target of outgoing(node)) if (!ids.has(target)) problems.push(`${b.id}: ${node.id} -> ${target}`);
    }
    expect(problems).toEqual([]);
  });

  it('asks for a parent or guardian when a young person signs up for something real', () => {
    for (const id of ['larp_weekend', 'larp_club', 'tournament', 'treasure_hunt']) {
      const chatAsks = bundle(id).flow.some((n) => n.type === 'question' && n.variable === 'parent');
      const appAsks = bundle(id).app.blocks.some((blk) => blk.type === 'form' && blk.fields.some((f) => f.name === 'parent'));
      expect(chatAsks || appAsks, id).toBe(true);
    }
  });

  it('puts safety first in every real-world event', () => {
    for (const id of ['larp_weekend', 'larp_club', 'tournament']) {
      expect(JSON.stringify(bundle(id)).toLowerCase(), id).toMatch(/stop|hold|soft/);
    }
  });
});

describe('playing the games', () => {
  it('the dungeon: a good roll wins gold, a bad one costs hit points until you fall', () => {
    const flow = flowOf('text_adventure');
    const toSkeleton: Move[] = [['intro', 'go'], ['entrance', 'stairs']];
    const win = play(flow, [...toSkeleton, ['skeleton', 'attack']], 0.99);
    expect(win.said.join('\n')).toContain('You rolled 20');
    expect(win.said.join('\n')).toContain('15 gold');
    expect(win.session.vars).toMatchObject({ gold: '15', hp: '10' });

    // Rolls of 1 until the hit points run out: 10, 6, 2, 0
    const lose = play(flow, [...toSkeleton, ['skeleton', 'attack'], ['skeleton', 'attack'], ['skeleton', 'attack']], 0);
    expect(lose.said.join('\n')).toContain('The skeleton wins');
    expect(lose.session.vars.hp).toBe('0');
  });

  it('the dungeon: the ghost gives gold for the right answer and takes hit points for a wrong one', () => {
    const flow = flowOf('text_adventure');
    const toGhost: Move[] = [['intro', 'go'], ['entrance', 'door']];
    expect(play(flow, [...toGhost, 'Piano']).session.vars).toMatchObject({ gold: '10', hp: '10' });
    expect(play(flow, [...toGhost, 'a banana']).session.vars).toMatchObject({ gold: '0', hp: '8' });
  });

  it('the character creator: picks a class, rolls the stats and shows the sheet', () => {
    const run = play(flowOf('character_creator'), [['intro', 'mage'], 'Elara'], 0.5);
    const said = run.said.join('\n');
    expect(said).toContain('Elara, the 🔮 Mage');
    expect(said).toContain('Hit points: 14');
    // Two six-sided dice at 0.5 are 4 and 4
    expect(said).toContain('Strength: 8');
    expect(run.session.vars).toMatchObject({ class: '🔮 Mage', name: 'Elara', hp: '14', str: '8', mag: '8', luck: '8' });
  });

  it('the dice roller: every die rolls within its range', () => {
    const flow = flowOf('dice_roller');
    expect(play(flow, [['menu', 'd100']], 0.999).session.vars.roll).toBe('100');
    expect(play(flow, [['menu', 'd4']], 0).session.vars.roll).toBe('1');
    expect(play(flow, ['/d20'], 0.999).said.join('\n')).toContain('d20: 20');
  });

  it('the faction sorting: fate picks a house and tags the player, so one house can be messaged on its own', () => {
    const flow = flowOf('faction_sorting');
    const run = play(flow, ['Sam', ['q1', 'a'], ['q2', 'a'], ['q3', 'a']], 0.99);
    expect(run.session.vars.faction).toBe('⚡ House Storm');
    expect(run.actions).toContainEqual({ type: 'tag', add: ['storm'], remove: [] });
    expect(run.said.join('\n')).toContain('you belong to ⚡ House Storm');
  });

  it('the treasure hunt: a wrong word gives a hint, the right one moves on to the next clue', () => {
    const flow = flowOf('treasure_hunt');
    const start: Move[] = [['intro', 'go'], 'Dragon Slayers'];
    const wrong = play(flow, [...start, 'cat']);
    expect(wrong.said.join('\n')).toContain('Not quite');
    expect(wrong.session.nodeId).toBe('wrong1');
    const right = play(flow, [...start, 'Dragon']);
    expect(right.said.join('\n')).toContain('Clue 2');
    expect(right.session.nodeId).toBe('a2');
    const finish = play(flow, [...start, 'dragon', 'lantern', 'crown']);
    expect(finish.said.join('\n')).toContain('You found it, Dragon Slayers');
  });

  it('the murder mystery: a role is dealt and the card can be read again', () => {
    const run = play(flowOf('murder_mystery'), [['intro', 'go'], ['hub', 'card']], 0);
    expect(run.said.join('\n')).toContain('You are the Butler');
    expect(run.said.join('\n')).toContain('Your secret');
    expect(run.session.vars.role).toBe('the Butler');
  });

  it('the quest board: an accepted quest lands in the quest log', () => {
    const flow = flowOf('quest_board');
    const board = step(flow, newSession(), { kind: 'text', text: '/start' });
    const accepted = step(flow, board.session, { kind: 'callback', data: callbackData('read_herbs', 'take') });
    expect(accepted.actions.find((a) => a.type === 'listAdd')).toMatchObject({ list: 'Quest log', text: 'Quest: gather the moon herbs' });
  });
});
