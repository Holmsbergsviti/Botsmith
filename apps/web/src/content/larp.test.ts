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

/** A random number source that gives the numbers in turn, then 0.5 (for scripting a fight roll by roll) */
const rolls = (...numbers: number[]) => {
  const queue = [...numbers];
  return () => queue.shift() ?? 0.5;
};

/** One press of a button, or one message, from a given point in a game (the hero's saved values in `vars`) */
function press(flow: Flow, vars: Record<string, string>, move: Move, random: () => number = () => 0.5) {
  const event: FlowEvent = typeof move === 'string' ? { kind: 'text', text: move } : { kind: 'callback', data: callbackData(move[0], move[1]) };
  const result = step(flow, newSession(vars), event, { random });
  return { said: sent(result).join('\n'), vars: result.session.vars, actions: result.actions, nodeId: result.session.nodeId };
}

/** Plays a flow from /start: each move is a text or a button press, with the same "random" number every time */
function play(flow: Flow, moves: Move[], random: number | (() => number) = 0.5, vars: Record<string, string> = {}) {
  const rnd = typeof random === 'function' ? random : () => random;
  let session: Session = newSession(vars);
  let last = step(flow, session, { kind: 'text', text: '/start' }, { random: rnd });
  session = last.session;
  const said: string[] = sent(last);
  const actions = [...last.actions];
  for (const move of moves) {
    const event: FlowEvent = typeof move === 'string' ? { kind: 'text', text: move } : { kind: 'callback', data: callbackData(move[0], move[1]) };
    last = step(flow, session, event, { random: rnd });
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
  it('the dice roller: every die rolls within its range', () => {
    const flow = flowOf('dice_roller');
    expect(play(flow, [['menu', 'd100']], 0.999).session.vars.roll).toBe('100');
    expect(play(flow, [['menu', 'd4']], 0).session.vars.roll).toBe('1');
    expect(play(flow, ['/d20'], 0.999).said.join('\n')).toContain('d20: 20');
  });

  describe('the dungeon RPG', () => {
    const flow = () => flowOf('dungeon_rpg');
    const hero = { name: 'Rhea', class: '⚔️ Warrior', hp: '30', maxhp: '30', atk: '3', gold: '5', potions: '2', xp: '0', lvl: '1', room: '0', kills: '0' };
    const goblin = { ename: '👺 Goblin', ehp: '8', eac: '8', ebonus: '0', exp: '10', egold: '4', isboss: '0', fighting: '1' };

    it('creates a hero: class, stats, a name, and the keyboard buttons', () => {
      const run = play(flow(), [['welcome', 'mage'], 'Ilyra']);
      expect(run.session.vars).toMatchObject({ class: '🔮 Mage', maxhp: '20', hp: '20', atk: '5', gold: '5', potions: '2', xp: '0', lvl: '1', room: '0', kills: '0', name: 'Ilyra' });
      expect(run.said.join('\n')).toContain('Ilyra the 🔮 Mage');
      expect(run.session.nodeId).toBe('ready');
      expect(run.actions.some((a) => a.type === 'send' && a.keyboard === 'reply' && a.buttons?.length === 4)).toBe(true);
    });

    it('picks a hero up where they left off', () => {
      const back = step(flow(), newSession(hero), { kind: 'text', text: '/start' });
      expect(sent(back).join('\n')).toContain('Welcome back, Rhea!');
    });

    it('the keyboard buttons work from anywhere', () => {
      const result = step(flow(), { nodeId: 'fight', vars: hero }, { kind: 'text', text: '📜 Sheet' });
      expect(sent(result).join('\n')).toContain('Rhea');
    });

    it('goes deeper into a room with a monster, and shows the fight', () => {
      const run = press(flow(), { ...hero, room: '2' }, ['camp', 'go'], rolls(0, 0));
      expect(run.vars).toMatchObject({ room: '3', ename: '👺 Goblin', ehp: '8', isboss: '0' });
      expect(run.said).toContain('Room 3');
      expect(run.said).toContain('A goblin leaps');
      expect(run.nodeId).toBe('fight');
    });

    it('fights with dice: a hit takes hit points, and winning pays XP and gold', () => {
      // d20 20 (+3) beats armour 8; d6 6 (+1 for level 1) is 7 damage; the goblin has 8, so it lives, then misses (1)
      const first = press(flow(), { ...hero, ...goblin }, ['fight', 'attack'], rolls(0.95, 0.99, 0));
      expect(first.vars).toMatchObject({ ehp: '1', hp: '30' });
      expect(first.said).toContain('Hit!');
      // the second blow finishes it
      const second = press(flow(), { ...hero, ...goblin, ehp: '1' }, ['fight', 'attack'], rolls(0.95, 0.5));
      expect(second.said).toContain('Goblin defeated');
      expect(second.vars).toMatchObject({ ehp: '0', kills: '1', xp: '10', gold: '9' });
      expect(second.nodeId).toBe('camp');
    });

    it('misses when the roll does not beat the armour, and is hit back', () => {
      // d20 1 (+3 = 4) against armour 8 misses; the goblin rolls 20 and hits for d6 6
      const run = press(flow(), { ...hero, ...goblin }, ['fight', 'attack'], rolls(0, 0.99, 0.99));
      expect(run.said).toContain('You miss');
      expect(run.vars.hp).toBe('24');
    });

    it('levels up when the XP is enough, and heals fully', () => {
      const run = press(flow(), { ...hero, ...goblin, ehp: '1', xp: '25', hp: '10' }, ['fight', 'attack'], rolls(0.95, 0.5));
      expect(run.said).toContain('LEVEL UP');
      expect(run.vars).toMatchObject({ lvl: '2', maxhp: '36', atk: '4', hp: '36' });
    });

    it('does not level up twice for the same level', () => {
      const run = press(flow(), { ...hero, ...goblin, ehp: '1', xp: '60', lvl: '2' }, ['fight', 'attack'], rolls(0.95, 0.5));
      expect(run.said).not.toContain('LEVEL UP');
      expect(run.vars.lvl).toBe('2');
    });

    it('falling costs the gold and sends the hero back to camp at full health', () => {
      const run = press(flow(), { ...hero, ...goblin, eac: '30', ebonus: '3', hp: '2' }, ['fight', 'attack'], rolls(0, 0.99, 0.99));
      expect(run.said).toContain('You fall');
      expect(run.vars).toMatchObject({ gold: '0', hp: '30' });
    });

    it('drinks a potion without going above the maximum', () => {
      const run = press(flow(), { ...hero, hp: '28' }, ['ready', 'quaff']);
      expect(run.vars).toMatchObject({ hp: '30', potions: '1' });
      expect(press(flow(), { ...hero, potions: '0' }, ['ready', 'quaff']).said).toContain('No potions left');
    });

    it('shops and rests at camp', () => {
      expect(press(flow(), { ...hero, gold: '25' }, ['camp', 'buy']).vars).toMatchObject({ gold: '15', potions: '3' });
      expect(press(flow(), { ...hero, gold: '3' }, ['camp', 'buy']).said).toContain('Not enough gold');
      expect(press(flow(), { ...hero, hp: '10' }, ['camp', 'rest']).vars.hp).toBe('18');
    });

    it('meets the dragon in the last room, and the Hall of Fame takes the winner', () => {
      const dragon = press(flow(), { ...hero, room: '7' }, ['camp', 'go']);
      expect(dragon.vars).toMatchObject({ room: '8', ename: '🐉 Ashen Dragon', ehp: '45', isboss: '1' });
      const win = press(flow(), { ...hero, ename: '🐉 Ashen Dragon', ehp: '1', eac: '12', ebonus: '3', exp: '120', egold: '100', isboss: '1', room: '8', fighting: '1' }, ['fight', 'attack'], rolls(0.95, 0.5));
      expect(win.said).toContain('THE ASHEN DRAGON FALLS');
      expect(win.actions).toContainEqual({ type: 'submit', formName: 'Hall of Fame', data: expect.objectContaining({ name: 'Rhea', class: '⚔️ Warrior' }) });
    });

    it('a trap hurts on a low roll and a chest pays out', () => {
      expect(press(flow(), hero, ['trap', 'dodge'], rolls(0)).vars.hp).toBe('24');
      expect(press(flow(), hero, ['trap', 'dodge'], rolls(0.99)).vars.hp).toBe('30');
      expect(Number(press(flow(), { ...hero, gold: '0' }, '/camp').vars.gold)).toBe(0);
    });

    it('an old Attack after the fight is over pays nothing', () => {
      const won = press(flow(), { ...hero, ...goblin, ehp: '1' }, ['fight', 'attack'], rolls(0.95, 0.5));
      expect(won.vars).toMatchObject({ fighting: '0', xp: '10', kills: '1' });
      const again = press(flow(), won.vars, ['fight', 'attack'], rolls(0.95, 0.5));
      expect(again.said).toContain('That fight is over.');
      expect(again.vars).toMatchObject({ xp: '10', kills: '1', gold: '9' });
    });

    it("can't run to camp or deeper in the middle of a fight", () => {
      for (const move of ['/camp', '⛺ Camp', ['camp', 'go']] as Move[]) {
        const run = press(flow(), { ...hero, ...goblin, room: '3' }, move);
        expect(run.said).toContain("You can't rest in the middle of a fight! Win it or flee.");
        expect(run.vars.room).toBe('3');
        expect(run.nodeId).toBe('fight');
      }
    });

    it('fleeing gives the room back, so the dragon is still eight rooms away', () => {
      const run = press(flow(), { ...hero, ...goblin, room: '3' }, ['fight', 'flee'], rolls(0.99));
      expect(run.vars).toMatchObject({ room: '2', fighting: '0' });
      expect(run.said).toContain('The monster still guards that room.');
    });

    it('starts the crypt over after the dragon, with the same hero', () => {
      const win = press(flow(), { ...hero, ename: '🐉 Ashen Dragon', ehp: '1', eac: '12', ebonus: '3', exp: '120', egold: '100', isboss: '1', room: '8', fighting: '1' }, ['fight', 'attack'], rolls(0.95, 0.5));
      expect(win.vars.room).toBe('0');
      expect(press(flow(), win.vars, ['end', 'again']).said).toContain('room 0 of 8');
    });
  });

  describe('the House Cup', () => {
    const flow = () => flowOf('house_cup');
    const member = { name: 'Sam', house: '⚡ House Storm', hid: 'storm', motto: 'x', tokens: '0' };

    it('sorts a player into a house, tags them, and lists them as a member', () => {
      const run = play(flow(), [['intro', 'go'], 'Sam', ['q1', 'a'], ['q2', 'a'], ['q3', 'a']], 0.99);
      expect(run.session.vars).toMatchObject({ house: '⚡ House Storm', hid: 'storm', tokens: '0' });
      expect(run.actions).toContainEqual({ type: 'tag', add: ['storm'], remove: [] });
      expect(run.actions).toContainEqual({ type: 'submit', formName: 'House members', data: { name: 'Sam', house: '⚡ House Storm' } });
      expect(run.said.join('\n')).toContain('you belong to **⚡ House Storm**');
      expect(run.session.nodeId).toBe('menu');
    });

    it('gives a point to the right house for a code, once per player', () => {
      const first = press(flow(), member, 'lantern', undefined);
      // /code asks first; the code is the next message
      const asked = step(flow(), newSession(member), { kind: 'text', text: '/code' });
      const redeemed = step(flow(), asked.session, { kind: 'text', text: 'lantern' });
      expect(first.said).toBe('');
      expect(redeemed.actions).toContainEqual({ type: 'submit', formName: 'Storm tokens', data: { name: 'Sam', house: '⚡ House Storm' } });
      expect(redeemed.session.vars).toMatchObject({ tokens: '1', used_0: '1' });
      expect(sent(redeemed).join('\n')).toContain('Token accepted');

      // the same code again does nothing
      const again = step(flow(), step(flow(), redeemed.session, { kind: 'text', text: '/code' }).session, { kind: 'text', text: 'LANTERN' });
      expect(sent(again).join('\n')).toContain('already found');
      expect(again.actions.some((a) => a.type === 'submit')).toBe(false);
      expect(again.session.vars.tokens).toBe('1');
    });

    it('sends each house to its own list', () => {
      for (const [hid, house, formName] of [['ember', '🔥 House Ember', 'Ember tokens'], ['tide', '🌊 House Tide', 'Tide tokens'], ['thorn', '🌿 House Thorn', 'Thorn tokens']]) {
        const asked = step(flow(), newSession({ ...member, hid: hid!, house: house! }), { kind: 'text', text: '/code' });
        const done = step(flow(), asked.session, { kind: 'text', text: 'raven' });
        expect(done.actions.find((a) => a.type === 'submit'), hid).toMatchObject({ formName });
      }
    });

    it('turns away a code that does not exist', () => {
      const asked = step(flow(), newSession(member), { kind: 'text', text: '/code' });
      const wrong = step(flow(), asked.session, { kind: 'text', text: 'banana' });
      expect(sent(wrong).join('\n')).toContain("doesn't exist");
      expect(wrong.actions.some((a) => a.type === 'submit')).toBe(false);
    });

    it('feeds a scoreboard that counts each house list', () => {
      const bars = bundle('house_cup').app.blocks.filter((b) => b.type === 'progress');
      expect(bars.map((b) => (b.type === 'progress' ? b.formName : ''))).toEqual(['Ember tokens', 'Tide tokens', 'Thorn tokens', 'Storm tokens']);
    });
  });

  describe('the murder mystery', () => {
    const flow = () => flowOf('murder_mystery');
    /** Sends a code, as one message after /code */
    const enter = (session: Session, word: string, random: () => number = () => 0.5) => {
      const asked = step(flow(), session, { kind: 'text', text: '/code' }, { random });
      return step(flow(), asked.session, { kind: 'text', text: word }, { random });
    };
    const guest = (word = 'THOMAS') => enter(newSession({ first_name: 'Ana' }), word).session;

    it('hands out a character from a card code, with everything the player needs', () => {
      const result = enter(newSession({ first_name: 'Ana' }), 'grey');
      expect(result.session.vars).toMatchObject({ role: 'grey', rname: 'Cassian Grey', killer: '1', found: '0', score: '0' });
      const said = sent(result).join('\n');
      expect(said).toContain('Cassian Grey');
      expect(said).toContain('YOU DID IT');
      expect(result.actions.some((a) => a.type === 'send' && a.keyboard === 'reply')).toBe(true);
    });

    it('makes exactly one of the six the killer', () => {
      const killers = ['VIVIENNE', 'THOMAS', 'ALDER', 'VOSS', 'ROSA', 'GREY'].filter((code) => enter(newSession({ first_name: 'Ana' }), code).session.vars.killer === '1');
      expect(killers).toEqual(['GREY']);
    });

    it('does not give a second character to someone who already has one', () => {
      const again = enter(guest('THOMAS'), 'GREY');
      expect(sent(again).join('\n')).toContain('already have a character');
      expect(again.session.vars.role).toBe('thomas');
    });

    it('needs a character before a clue', () => {
      expect(sent(enter(newSession({ first_name: 'Ana' }), 'GLOVE')).join('\n')).toContain('character card first');
    });

    it('adds a clue to the notebook and the score, once', () => {
      const first = enter(guest(), 'glove');
      expect(first.actions).toContainEqual({ type: 'listAdd', list: 'Case notebook', text: 'A grey glove under the desk' });
      expect(first.session.vars).toMatchObject({ found: '1', score: '1' });
      expect(sent(first).join('\n')).toContain('The glove');
      const again = enter(first.session, 'GLOVE');
      expect(sent(again).join('\n')).toContain('already used');
      expect(again.session.vars).toMatchObject({ found: '1', score: '1' });
      expect(enter(first.session, 'LEDGER').session.vars).toMatchObject({ found: '2', score: '2' });
    });

    it('gives each player their own twist in a round', () => {
      expect(sent(enter(guest('THOMAS'), 'LIGHTS')).join('\n')).toContain('smelled smoke');
      expect(sent(enter(guest('GREY'), 'LIGHTS')).join('\n')).toContain('You left a glove');
      expect(sent(enter(guest('ROSA'), 'THUNDER')).join('\n')).toContain('grey coat asking about the wine cellar');
    });

    it('takes one final accusation, tells the game master, and does not take another', () => {
      const asked = step(flow(), guest('ROSA'), { kind: 'text', text: '🕵️ Accuse' });
      expect(asked.session.nodeId).toBe('acc_pick');
      const accused = step(flow(), asked.session, { kind: 'callback', data: callbackData('acc_pick', 'grey') });
      expect(accused.session.vars).toMatchObject({ accused: 'grey', accused_name: 'Cassian Grey' });
      expect(accused.actions).toContainEqual({ type: 'submit', formName: 'Accusations', data: expect.objectContaining({ first_name: 'Ana', accused_name: 'Cassian Grey' }) });
      expect(accused.actions.some((a) => a.type === 'notify')).toBe(true);
      const second = step(flow(), accused.session, { kind: 'text', text: '🕵️ Accuse' });
      expect(sent(second).join('\n')).toContain('already accused');
    });

    it('reveals the solution, scores the right accusation, and records the score', () => {
      const accused = (who: string) => {
        const picked = step(flow(), enter(newSession({ first_name: 'Ana' }), 'ROSA').session, { kind: 'callback', data: callbackData('acc_pick', who) });
        return enter(picked.session, 'GAVEL');
      };
      const right = accused('grey');
      expect(sent(right).join('\n')).toContain('The killer was **Cassian Grey**');
      expect(sent(right).join('\n')).toContain('You named the killer');
      expect(right.session.vars.score).toBe('5');
      expect(right.actions).toContainEqual({ type: 'submit', formName: 'Detective scores', data: expect.objectContaining({ score: '5', rname: 'Chef Rosa' }) });
      const wrong = accused('thomas');
      expect(sent(wrong).join('\n')).toContain('accusation was wrong');
      expect(wrong.session.vars.score).toBe('0');
      expect(sent(enter(guest(), 'GAVEL')).join('\n')).toContain('did not accuse anyone');
    });

    it('shows the game master every code, but only with the password', () => {
      const asked = step(flow(), newSession(), { kind: 'text', text: '/gm' });
      const wrong = step(flow(), asked.session, { kind: 'text', text: 'letmein' });
      expect(sent(wrong).join('\n')).toContain('not the password');
      const right = step(flow(), asked.session, { kind: 'text', text: 'Blackwood' });
      const said = sent(right).join('\n');
      for (const code of ['VIVIENNE', 'GREY', 'DECANTER', 'LETTER', 'LIGHTS', 'THUNDER', 'GAVEL']) expect(said).toContain(code);
      expect(said).toContain('The killer is Cassian Grey');
    });

    it('lets a practice player deal themselves a role', () => {
      const run = play(flow(), [['intro', 'deal']], 0);
      expect(run.session.vars.role).toBe('vivienne');
    });
  });

  describe('the treasure hunt', () => {
    const flow = () => flowOf('treasure_hunt');
    const CODES = ['ACORN', 'RIPPLE', 'EMBER', 'ARCH', 'FLAME'];
    const TEAMS = [
      { id: 'red', from: 1, name: '🔴 Red Foxes', form: 'Red Foxes progress' },
      { id: 'blue', from: 2, name: '🔵 Blue Herons', form: 'Blue Herons progress' },
      { id: 'green', from: 3, name: '🟢 Green Owls', form: 'Green Owls progress' },
      { id: 'gold', from: 4, name: '🟡 Gold Eagles', form: 'Gold Eagles progress' },
    ];
    const team = (id: string): Session => {
      const t = TEAMS.find((x) => x.id === id)!;
      return newSession({ team: id, tname: t.name, cur: String(t.from), step: '1', points: '0', hints: '0', letters: '', captain: 'Mia' });
    };
    const enter = (session: Session, word: string) => step(flow(), step(flow(), session, { kind: 'text', text: '/code' }).session, { kind: 'text', text: word });
    const ask = (session: Session, command: string) => step(flow(), session, { kind: 'text', text: command });

    it('registers a team: its colour, where its route starts, and the captain with a parent contact', () => {
      const run = play(flow(), [['intro', 'blue'], 'Mia', '+15550100']);
      expect(run.session.vars).toMatchObject({ team: 'blue', tname: '🔵 Blue Herons', cur: '2', step: '1', points: '0', letters: '', captain: 'Mia' });
      expect(run.actions).toContainEqual({ type: 'submit', formName: 'Hunt teams', data: { captain: 'Mia', tname: '🔵 Blue Herons', parent: '+15550100' } });
      expect(run.actions.some((a) => a.type === 'send' && a.keyboard === 'reply' && a.buttons?.length === 4)).toBe(true);
    });

    it('gives each team the riddle for the place its route starts at', () => {
      expect(sent(ask(team('red'), '/riddle')).join('\n')).toContain('Riddle 1 of 5');
      expect(sent(ask(team('red'), '/riddle')).join('\n')).toContain('I am old and tall');
      expect(sent(ask(team('blue'), '/riddle')).join('\n')).toContain('I never sleep');
      expect(sent(ask(team('gold'), '/riddle')).join('\n')).toContain('I connect two sides');
    });

    it('turns away a wrong code and keeps the team where it is', () => {
      const wrong = enter(team('red'), 'RIPPLE');
      expect(sent(wrong).join('\n')).toContain('not the code for this place');
      expect(wrong.session.vars).toMatchObject({ points: '0', step: '1', letters: '' });
    });

    it('accepts the right code in any case: a letter, points, the team\'s progress, and the next riddle', () => {
      const done = enter(team('red'), 'acorn');
      expect(done.session.vars).toMatchObject({ letters: 'O', points: '5', step: '2', cur: '2', hints: '0' });
      const said = sent(done).join('\n');
      expect(said).toContain('You found the Old Oak');
      expect(said).toContain('New letter: **O**');
      expect(said).toContain('Riddle 2 of 5');
      expect(said).toContain('I never sleep');
      expect(done.actions).toContainEqual({ type: 'submit', formName: 'Red Foxes progress', data: { tname: '🔴 Red Foxes', step: '1', points: '5' } });
    });

    it('adds each team\'s progress to its own list', () => {
      for (const t of TEAMS) {
        const done = enter(team(t.id), CODES[t.from - 1]!);
        expect(done.actions.find((a) => a.type === 'submit'), t.id).toMatchObject({ formName: t.form });
      }
    });

    it('charges a point for each hint, two at most per place, and never takes a station below one point', () => {
      const first = ask(team('red'), '/hint');
      expect(sent(first).join('\n')).toContain('Hint 1');
      expect(first.session.vars.hints).toBe('1');
      const second = ask(first.session, '/hint');
      expect(sent(second).join('\n')).toContain('Hint 2');
      expect(sent(ask(second.session, '/hint')).join('\n')).toContain('No more hints');
      const done = enter(second.session, 'ACORN');
      expect(done.session.vars).toMatchObject({ points: '3', hints: '0' });
    });

    it('sends each team round the circle, so the letters come in a different order', () => {
      const orders: Record<string, string> = {};
      for (const t of TEAMS) {
        let session = team(t.id);
        for (let k = 0; k < 5; k++) session = enter(session, CODES[(t.from - 1 + k) % 5]!).session;
        orders[t.id] = session.vars.letters!;
        expect(session.vars).toMatchObject({ step: '6', points: '25' });
      }
      expect(orders).toEqual({ red: 'OWRNC', blue: 'WRNCO', green: 'RNCOW', gold: 'NCOWR' });
      expect(Object.values(orders)).not.toContain('CROWN');
    });

    it('asks for the word once all five letters are in, and wraps the route round', () => {
      let session = team('gold');
      session = enter(session, 'ARCH').session;
      expect(session.vars.cur).toBe('5');
      session = enter(session, 'FLAME').session;
      expect(session.vars.cur).toBe('1');
      const end = Array.from({ length: 3 }).reduce<Session>((s, _, k) => enter(s, CODES[k]!).session, session);
      expect(end.nodeId).toBe('final_q');
      expect(end.vars.letters).toBe('NCOWR');
    });

    it('finishes with the right word: bonus points, the hiding place, and the finish list', () => {
      let session = team('red');
      for (let k = 0; k < 5; k++) session = enter(session, CODES[k]!).session;
      const wrong = step(flow(), session, { kind: 'text', text: 'OWRNC' });
      expect(sent(wrong).join('\n')).toContain('Not yet');
      const win = step(flow(), session, { kind: 'text', text: 'Crown' });
      expect(win.session.vars.points).toBe('35');
      expect(sent(win).join('\n')).toContain('under the bench by the north gate');
      expect(win.actions).toContainEqual({ type: 'submit', formName: 'Hunt finishers', data: { captain: 'Mia', tname: '🔴 Red Foxes', points: '35' } });
      expect(win.actions.some((a) => a.type === 'notify')).toBe(true);
    });

    it('feeds a race board with one bar per team, and one for the finishers', () => {
      const bars = bundle('treasure_hunt').app.blocks.filter((b) => b.type === 'progress').map((b) => (b.type === 'progress' ? b.formName : ''));
      expect(bars).toEqual(['Red Foxes progress', 'Blue Herons progress', 'Green Owls progress', 'Gold Eagles progress', 'Hunt finishers']);
    });

    it('shows the game master the codes, routes and answer, but only with the password', () => {
      const asked = ask(newSession(), '/gm');
      expect(sent(step(flow(), asked.session, { kind: 'text', text: 'letmein' })).join('\n')).toContain('not the password');
      const said = sent(step(flow(), asked.session, { kind: 'text', text: 'Eldermoor' })).join('\n');
      for (const word of [...CODES, 'CROWN', 'north gate']) expect(said).toContain(word);
    });
  });

  describe('the guild quest board', () => {
    const flow = () => flowOf('quest_board');
    const hero = (overrides: Record<string, string> = {}): Session =>
      newSession({ name: 'Ana', role: 'fighter', rolelabel: '⚔️ Fighter', skill: 'might', xp: '0', gold: '5', rank: '1', rankname: '🥉 Novice', stamina: '3', luck: '0', done: '0', ...overrides });
    /** One move from a session: a button press (node, button) or a message */
    const go = (session: Session, move: Move, random: () => number = () => 0.5) =>
      step(flow(), session, typeof move === 'string' ? { kind: 'text', text: move } : { kind: 'callback', data: callbackData(move[0], move[1]) }, { random });
    const said = (r: ReturnType<typeof step>) => sent(r).join('\n');

    it('joins the guild: a role sets the skill, and the stats start fresh', () => {
      const run = play(flow(), [['intro', 'join'], 'Ana', ['pick_role', 'scout']]);
      expect(run.session.vars).toMatchObject({ name: 'Ana', role: 'scout', rolelabel: '🏹 Scout', skill: 'stealth', xp: '0', gold: '5', rank: '1', rankname: '🥉 Novice', stamina: '3', luck: '0', done: '0' });
      expect(run.actions).toContainEqual({ type: 'submit', formName: 'Guild members', data: { name: 'Ana', rolelabel: '🏹 Scout' } });
      expect(run.actions.some((a) => a.type === 'send' && a.keyboard === 'reply' && a.buttons?.length === 4)).toBe(true);
    });

    it('picks a member up where they left off', () => {
      expect(said(step(flow(), hero(), { kind: 'text', text: '/start' }))).toContain('Welcome back, **Ana**');
    });

    it('keeps a quest closed until the rank is high enough, until it is done, and while out of stamina', () => {
      expect(said(go(hero(), ['board', 'q4']))).toContain('needs the rank **🥈 Apprentice**');
      expect(said(go(hero(), ['board', 'q6']))).toContain('needs the rank **🏅 Veteran**');
      expect(said(go(hero({ q1done: '1' }), ['board', 'q1']))).toContain('already finished');
      expect(said(go(hero({ stamina: '0' }), ['board', 'q1']))).toContain('out of stamina');
      expect(go(hero(), ['board', 'q1']).session.vars.stamina).toBe('2');
    });

    it('a skill check adds +3 for the right role, and luck', () => {
      // d20 at 0.3 is 7: a Fighter has 10, which does not beat 10; with a lucky charm (+2) it does
      const start = go(hero(), ['board', 'q1']);
      expect(start.session.vars).toMatchObject({ qid: '1', qskill: 'might', dc: '10' });
      const miss = go(start.session, ['go1d', 'roll'], () => 0.3);
      expect(said(miss)).toContain('You roll **10**');
      expect(said(miss)).toContain('You fail');
      const lucky = go(go(hero({ luck: '2' }), ['board', 'q1']).session, ['go1d', 'roll'], () => 0.3);
      expect(said(lucky)).toContain('You roll **12**');
      expect(said(lucky)).toContain('Quest complete: Rats in the cellar');
      // d20 at 0.5 is 11: a Scout, with no bonus on a quest of might, just beats 10
      const scout = go(go(hero({ role: 'scout', skill: 'stealth' }), ['board', 'q1']).session, ['go1d', 'roll'], () => 0.5);
      expect(said(scout)).toContain('You roll **11**');
      // the same 11 fails the tower for a Fighter (needs more than 13) and passes it for a Scout (+3)
      const tower = hero({ rank: '2', xp: '20', rankname: '🥈 Apprentice' });
      expect(said(go(go(tower, ['board', 'q4']).session, ['go4d', 'roll'], () => 0.5))).toContain('You fail');
      expect(said(go(go({ ...tower, vars: { ...tower.vars, role: 'scout', skill: 'stealth' } }, ['board', 'q4']).session, ['go4d', 'roll'], () => 0.5))).toContain('Quest complete');
    });

    it('pays XP and gold, writes the quest log and the guild list when a quest is done', () => {
      const done = go(go(hero(), ['board', 'q1']).session, ['go1d', 'roll'], () => 0.5);
      expect(done.session.vars).toMatchObject({ xp: '10', gold: '13', done: '1', q1done: '1', stamina: '2' });
      expect(done.actions).toContainEqual({ type: 'listAdd', list: 'Quest log', text: '✅ Rats in the cellar' });
      expect(done.actions).toContainEqual({ type: 'submit', formName: 'Quest completions', data: { name: 'Ana', rtitle: 'Rats in the cellar', rx: '10' } });
    });

    it('a riddle takes the right answer in any case, a Scholar gets a free hint, and a wrong answer can be tried again', () => {
      const plain = go(hero(), ['board', 'q2']);
      expect(said(plain)).toContain('I am tall when I am young');
      expect(said(plain)).not.toContain('free hint');
      expect(said(go(hero({ role: 'scholar', skill: 'lore' }), ['board', 'q2']))).toContain('free hint');
      const wrong = go(plain.session, 'a tree');
      expect(said(wrong)).toContain('Not quite');
      const right = go(wrong.session, ['pzw2', 'again']);
      expect(right.session.nodeId).toBe('ask2');
      const done = go(right.session, 'CANDLE');
      expect(done.session.vars).toMatchObject({ xp: '12', gold: '11', q2done: '1' });
    });

    it('the blacksmith\'s seal word pays a Bard five more gold', () => {
      const ask = (vars: Record<string, string> = {}) => go(go(hero(vars), ['board', 'q3']).session, 'anvil');
      expect(ask().session.vars).toMatchObject({ xp: '15', gold: '15' });
      const bard = ask({ role: 'bard', skill: 'charm' });
      expect(bard.session.vars).toMatchObject({ xp: '15', gold: '20' });
      expect(said(bard)).toContain('+5 🪙 bonus');
      expect(said(go(go(hero(), ['board', 'q3']).session, 'hammer'))).toContain('not the word');
    });

    it('a cipher needs the rank of an Adept', () => {
      expect(said(go(hero({ rank: '2' }), ['board', 'q5']))).toContain('needs the rank **🥇 Adept**');
      const adept = hero({ rank: '3', xp: '50', rankname: '🥇 Adept' });
      const start = go(adept, ['board', 'q5']);
      expect(said(start)).toContain('FDVWOH');
      expect(go(start.session, 'Castle').session.vars).toMatchObject({ xp: '80', gold: '25', q5done: '1' });
    });

    it('raises the rank at the right XP and says so', () => {
      const win = (xp: string, rank: string) => go(go(hero({ xp, rank }), ['board', 'q2']).session, 'candle');
      const promoted = win('15', '1');
      expect(promoted.session.vars).toMatchObject({ xp: '27', rank: '2', rankname: '🥈 Apprentice' });
      expect(said(promoted)).toContain('Promoted to 🥈 Apprentice');
      // 12 more XP: 37 is still an Apprentice, 38 and over 50 is not reached yet; 40 + 12 = 52 is an Adept
      expect(win('25', '2').session.vars.rank).toBe('2');
      expect(win('40', '2').session.vars).toMatchObject({ rank: '3', rankname: '🥇 Adept' });
      expect(said(win('5', '1'))).not.toContain('Promoted');
    });

    it('the boss falls to two hits out of three, and a loss costs ten gold', () => {
      const veteran = hero({ rank: '4', xp: '80', rankname: '🏅 Veteran', gold: '20' });
      const start = go(veteran, ['board', 'q6']);
      expect(start.session.vars).toMatchObject({ qid: '6', wins: '0', round: '1', dc: '12' });
      // hit, miss, hit: d20 at 0.9 is 19 (+3), at 0 is 1 (+3 = 4)
      let r = go(start.session, ['go6d', 'roll'], () => 0.9);
      expect(r.session.vars.wins).toBe('1');
      r = go(r.session, ['boss_prompt', 'roll'], () => 0);
      expect(said(r)).toContain('The drake dodges');
      r = go(r.session, ['boss_prompt', 'roll'], () => 0.9);
      expect(said(r)).toContain('Quest complete: The Ember Drake');
      expect(r.session.vars).toMatchObject({ xp: '140', gold: '70', rank: '5', rankname: '👑 Legend' });
      expect(r.actions).toContainEqual({ type: 'listAdd', list: 'Satchel', text: 'A drake scale' });
      expect(r.actions.some((a) => a.type === 'submit' && a.formName === 'Guild legends')).toBe(true);
      // three misses
      let lost = go(start.session, ['go6d', 'roll'], () => 0);
      lost = go(lost.session, ['boss_prompt', 'roll'], () => 0);
      lost = go(lost.session, ['boss_prompt', 'roll'], () => 0);
      expect(said(lost)).toContain('The drake wins this fight');
      expect(lost.session.vars.gold).toBe('10');
    });

    it('a tavern code refills stamina once, and a treasure code pays once', () => {
      const tavern = (session: Session) => go(go(session, '/code').session, 'tavern1');
      const rested = tavern(hero({ stamina: '0' }));
      expect(rested.session.vars.stamina).toBe('3');
      expect(said(tavern({ ...rested.session, vars: { ...rested.session.vars, stamina: '0' } }))).toContain('already used');
      expect(tavern(hero({ stamina: '1' })).session.vars.stamina).toBe('3');
      const treasure = go(go(hero(), '/code').session, 'EMBERCOIN');
      expect(treasure.session.vars.gold).toBe('15');
      expect(said(go(go(treasure.session, '/code').session, 'embercoin'))).toContain('already used');
      expect(said(go(go(hero(), '/code').session, 'nonsense'))).toContain("doesn't exist");
    });

    it('sells a lucky charm once, a tonic that adds stamina up to five, and a cloak', () => {
      const rich = hero({ gold: '100' });
      const luck = go(rich, ['shop', 'luck']);
      expect(luck.session.vars).toMatchObject({ luck: '2', gold: '80' });
      expect(said(go(luck.session, ['shop', 'luck']))).toContain('already have that');
      expect(go(rich, ['shop', 'tonic']).session.vars).toMatchObject({ stamina: '4', gold: '88' });
      expect(go(hero({ gold: '100', stamina: '5' }), ['shop', 'tonic']).session.vars.stamina).toBe('5');
      const cloak = go(rich, ['shop', 'cloak']);
      expect(cloak.actions).toContainEqual({ type: 'listAdd', list: 'Satchel', text: 'A guild cloak' });
      expect(said(go(hero({ gold: '3' }), ['shop', 'luck']))).toContain('Not enough gold');
    });

    it('shows the game master the answers and codes, but only with the password', () => {
      const asked = step(flow(), newSession(), { kind: 'text', text: '/gm' });
      expect(said(step(flow(), asked.session, { kind: 'text', text: 'letmein' }))).toContain('not the password');
      const text = said(step(flow(), asked.session, { kind: 'text', text: 'Ashford' }));
      for (const word of ['ANVIL', 'candle', 'castle', 'TAVERN1', 'TAVERN4', 'EMBERCOIN', 'GOLDLEAF']) expect(text).toContain(word);
    });

    it('shows what the whole guild has done', () => {
      const bars = bundle('quest_board').app.blocks.filter((b) => b.type === 'progress').map((b) => (b.type === 'progress' ? b.formName : ''));
      expect(bars).toEqual(['Quest completions', 'Guild legends']);
    });
  });

  describe('the hero forge', () => {
    const flow = () => flowOf('character_creator');
    const hero = (overrides: Record<string, string> = {}): Session =>
      newSession({ name: 'Mira', emoji: '🗡️', racelabel: '🧝 Elf', classlabel: '🗡️ Rogue', motto: 'Never open the door twice', level: '1', hp: '10', maxhp: '10', might: '0', agility: '5', wits: '3', spirit: '0', power: 'Shadow step', traitlabel: '🔭 Curious', traitline: 'Has to open every door.', petlabel: '🦉 Owl', ...overrides });
    const go = (session: Session, move: Move, random: () => number = () => 0.5) =>
      step(flow(), session, typeof move === 'string' ? { kind: 'text', text: move } : { kind: 'callback', data: callbackData(move[0], move[1]) }, { random });
    const said = (r: ReturnType<typeof step>) => sent(r).join('\n');
    /** The dice that give Might -2, Agility 4, Wits 2 and Spirit 0 (each stat is 2d4 minus 4) */
    const STATS_ROLL = [0, 0, 0.99, 0.99, 0.5, 0.5, 0.25, 0.25];

    it('rolls the stats from dice: 2d4 minus 4 each', () => {
      const run = play(flow(), [['intro', 'forge'], 'Mira'], rolls(...STATS_ROLL));
      expect(run.session.vars).toMatchObject({ might: '-2', agility: '4', wits: '2', spirit: '0' });
      expect(run.session.nodeId).toBe('stats_msg');
      expect(run.said.join('\n')).toContain('Might **-2**');
    });

    it('allows one reroll and no more', () => {
      const dice = rolls(...STATS_ROLL, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99, 0.99);
      const first = play(flow(), [['intro', 'forge'], 'Mira', ['stats_msg', 'reroll']], dice);
      expect(first.session.vars).toMatchObject({ might: '4', agility: '4', wits: '4', spirit: '4', rerolled: '1' });
      const again = go(first.session, ['stats_msg', 'reroll']);
      expect(said(again)).toContain('already used your reroll');
      expect(again.session.vars.might).toBe('4');
    });

    it('forges a hero: race and class add to the stats, set the hit points, and give a starting kit', () => {
      const run = play(flow(), [['intro', 'forge'], 'Mira', ['stats_msg', 'keep'], ['pick_race', 'elf'], ['pick_class', 'rogue'], ['pick_trait', 'curious'], ['pick_pet', 'owl'], 'Never open the door twice'], rolls(...STATS_ROLL));
      expect(run.session.vars).toMatchObject({
        name: 'Mira', race: 'elf', class: 'rogue', racelabel: '🧝 Elf', classlabel: '🗡️ Rogue', emoji: '🗡️',
        // Agility 4 +1 from the elf, Wits 2 +1 from the rogue
        might: '-2', agility: '5', wits: '3', spirit: '0',
        // a rogue's 8, plus Might -2
        maxhp: '6', hp: '6', level: '1', traitlabel: '🔭 Curious', petlabel: '🦉 Owl', motto: 'Never open the door twice',
      });
      const gear = run.actions.filter((a) => a.type === 'listAdd').map((a) => (a.type === 'listAdd' ? a.text : ''));
      expect(gear).toEqual(['A dagger', 'Lockpicks', 'A dark cloak']);
      expect(run.actions).toContainEqual({ type: 'submit', formName: 'Characters', data: expect.objectContaining({ name: 'Mira', racelabel: '🧝 Elf', classlabel: '🗡️ Rogue', agility: '5', maxhp: '6' }) });
      expect(run.actions.some((a) => a.type === 'notify')).toBe(true);
      const sheet = run.said.join('\n');
      expect(sheet).toContain('Mira');
      expect(sheet).toContain('HP **6/6**');
      expect(run.actions.some((a) => a.type === 'send' && a.keyboard === 'reply' && a.buttons?.length === 5)).toBe(true);
    });

    it('a dwarf is sturdier, and a hero never has fewer than four hit points', () => {
      const dwarfWarrior = play(flow(), [['intro', 'forge'], 'Dorn', ['stats_msg', 'keep'], ['pick_race', 'dwarf'], ['pick_class', 'warrior'], ['pick_trait', 'brave'], ['pick_pet', 'wolf'], 'Hold the line'], rolls(...STATS_ROLL));
      // Might -2 +1 dwarf +1 warrior = 0; a warrior's 12 + 0 + the dwarf's 3
      expect(dwarfWarrior.session.vars).toMatchObject({ might: '0', maxhp: '15', hp: '15' });
      const frailMage = play(flow(), [['intro', 'forge'], 'Pip', ['stats_msg', 'keep'], ['pick_race', 'human'], ['pick_class', 'mage'], ['pick_trait', 'kind'], ['pick_pet', 'cat'], 'Be gentle'], rolls(...STATS_ROLL));
      // a mage's 6 plus Might -2 is 4
      expect(frailMage.session.vars.maxhp).toBe('4');
      expect(play(flow(), [['intro', 'forge'], 'Pip', ['stats_msg', 'keep'], ['pick_race', 'human'], ['pick_class', 'mage'], ['pick_trait', 'kind'], ['pick_pet', 'cat'], 'Be gentle'], rolls(0.25, 0.25, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5)).session.vars.maxhp).toBe('6');
    });

    it('picks a hero up where they left off, and asks before forging a new one', () => {
      expect(said(step(flow(), hero(), { kind: 'text', text: '/start' }))).toContain('Welcome back, **Mira**');
      const ask = go(hero(), '/new');
      expect(said(ask)).toContain('replaces your current one');
      expect(said(go(ask.session, ['new_ask', 'no']))).toContain('Your hero stays');
    });

    it('rolls an ability check with the right stat, and tells a natural 20 and a natural 1', () => {
      const normal = go(hero(), ['check', 'agility'], () => 0.5);
      expect(said(normal)).toContain('d20 **11** + Agility 5 = **16**');
      expect(said(normal)).not.toContain('Natural');
      expect(said(go(hero(), ['check', 'wits'], () => 0.999))).toContain('Natural 20');
      expect(said(go(hero(), ['check', 'might'], () => 0))).toContain('Natural 1');
      expect(said(go(hero({ might: '-1' }), ['check', 'might'], () => 0.5))).toContain('= **10**');
    });

    it('tracks hit points: damage stops at zero, healing at the maximum, a rest fills it', () => {
      const damaged = go(go(hero(), ['hp', 'dmg']).session, '4');
      expect(damaged.session.vars.hp).toBe('6');
      const down = go(go(damaged.session, ['hp', 'dmg']).session, '50');
      expect(down.session.vars.hp).toBe('0');
      expect(said(down)).toContain('You are down');
      const healed = go(go(damaged.session, ['hp', 'heal']).session, '100');
      expect(healed.session.vars.hp).toBe('10');
      expect(go(damaged.session, ['hp', 'rest']).session.vars.hp).toBe('10');
    });

    it('shows the gear and adds an item to the shared list', () => {
      const shown = go(hero(), '/gear');
      expect(shown.actions.find((a) => a.type === 'listShow')).toMatchObject({ list: 'Gear' });
      const added = go(go(shown.session, ['gear_more', 'add']).session, 'a glowing stone');
      expect(added.actions).toContainEqual({ type: 'listAdd', list: 'Gear', text: 'a glowing stone' });
    });

    it('levels up only with the game master\'s code for the next level', () => {
      const asked = go(hero(), '/levelup');
      expect(asked.session.nodeId).toBe('lv_q');
      expect(said(go(asked.session, 'LEVEL3'))).toContain('not the code for your next level');
      const right = go(asked.session, 'level2');
      expect(right.session.nodeId).toBe('lv_pick');
      const done = go(right.session, ['lv_pick', 'might']);
      expect(done.session.vars).toMatchObject({ level: '2', might: '1', maxhp: '14', hp: '14' });
      expect(said(done)).toContain('Level 2!');
      expect(said(go(hero({ level: '5' }), '/levelup'))).toContain('top level');
    });

    it('shows the game master the level-up codes, but only with the password', () => {
      const asked = go(newSession(), '/gm');
      expect(said(go(asked.session, 'letmein'))).toContain('not the password');
      const text = said(go(asked.session, 'Forge'));
      for (const code of ['LEVEL2', 'LEVEL3', 'LEVEL4', 'LEVEL5']) expect(text).toContain(code);
    });

    it('counts the heroes forged in the Mini App', () => {
      const bars = bundle('character_creator').app.blocks.filter((b) => b.type === 'progress').map((b) => (b.type === 'progress' ? b.formName : ''));
      expect(bars).toEqual(['Characters']);
    });
  });

  describe('the LARP weekend', () => {
    const flow = () => flowOf('larp_weekend');
    const player = (overrides: Record<string, string> = {}): Session =>
      newSession({ registered: '1', name: 'Ana', age: '14', character: 'Mira', faction: 'eagles', factionlabel: '🦅 Silver Eagles', mypts: '0', checkstatus: '⬜', m1s: '⬜', m2s: '⬜', m3s: '⬜', m4s: '⬜', ...overrides });
    const go = (session: Session, move: Move) =>
      step(flow(), session, typeof move === 'string' ? { kind: 'text', text: move } : { kind: 'callback', data: callbackData(move[0], move[1]) });
    const said = (r: ReturnType<typeof step>) => sent(r).join('\n');
    /** Types a code, as a player would, from the start of a "Enter a code" */
    const code = (session: Session, word: string) => go(go(session, '/code').session, word);

    it('signs a player up: age checked, parent asked, consent needed, then logged and the game master told', () => {
      const run = play(flow(), [['intro', 'join'], 'Ana', '14', 'Mira', ['pick_faction', 'wolves'], 'peanut allergy', 'Maria', '+3725551234', ['consent', 'yes']]);
      expect(run.session.vars).toMatchObject({ name: 'Ana', age: '14', character: 'Mira', faction: 'wolves', factionlabel: '🐺 Iron Wolves', guardian: 'Maria', registered: '1', mypts: '0', m1s: '⬜', m4s: '⬜' });
      expect(run.actions).toContainEqual({
        type: 'submit',
        formName: 'LARP sign-ups',
        data: { name: 'Ana', age: '14', character: 'Mira', factionlabel: '🐺 Iron Wolves', medical: 'peanut allergy', guardian: 'Maria', parent: '+3725551234' },
      });
      expect(run.actions.some((a) => a.type === 'notify' && /peanut allergy/.test(a.text))).toBe(true);
    });

    it('turns away players outside 12 to 17, and does not sign up without consent', () => {
      expect(play(flow(), [['intro', 'join'], 'Tim', '9']).said.join('\n')).toContain('for ages 12 to 17');
      expect(play(flow(), [['intro', 'join'], 'Tim', '30']).said.join('\n')).toContain('for ages 12 to 17');
      const unsure = play(flow(), [['intro', 'join'], 'Ana', '14', 'Mira', ['pick_faction', 'eagles'], 'none', 'Maria', '+3725551234', ['consent', 'no']]);
      expect(unsure.session.vars.registered).toBeUndefined();
      expect(unsure.actions.some((a) => a.type === 'submit')).toBe(false);
    });

    it('welcomes a signed-up player back', () => {
      expect(said(go(player(), '/start'))).toContain('Welcome back, **Mira**');
    });

    it('checks a player in at the gate, once', () => {
      const first = code(player(), 'gate');
      expect(first.session.vars).toMatchObject({ checked: '1', checkstatus: '✅' });
      expect(first.actions).toContainEqual({ type: 'submit', formName: 'Check-ins', data: { name: 'Ana', factionlabel: '🦅 Silver Eagles' } });
      expect(said(code(first.session, 'GATE'))).toContain('already used');
    });

    it('gives each faction its own briefing when a mission starts', () => {
      const eagles = code(player(), 'ember');
      expect(eagles.session.vars).toMatchObject({ m1s: '🟡', m1u: '1' });
      expect(said(eagles)).toContain("Eagles' scouts");
      const wolves = code(player({ faction: 'wolves', factionlabel: '🐺 Iron Wolves' }), 'EMBER');
      expect(said(wolves)).toContain('The Wolves want the beacon');
      expect(said(code(eagles.session, 'EMBER'))).toContain('already used');
    });

    it('keeps a mission closed until it has been started', () => {
      const early = code(player(), 'SPARK');
      expect(said(early)).toContain('has not started');
      expect(early.actions.some((a) => a.type === 'submit')).toBe(false);
    });

    it('finishing a mission wins points for the faction, one row per point, and only once', () => {
      const started = code(player(), 'RITUAL');
      const done = code(started.session, 'dawn');
      expect(done.session.vars).toMatchObject({ m4s: '✅', mypts: '3' });
      expect(done.actions.filter((a) => a.type === 'submit' && a.formName === 'Eagles points')).toHaveLength(3);
      expect(done.actions.some((a) => a.type === 'submit' && a.formName === 'Wolves points')).toBe(false);
      expect(said(done)).toContain('+3 points for 🦅 Silver Eagles');
      const again = code(done.session, 'DAWN');
      expect(said(again)).toContain('already used');
      expect(again.actions.some((a) => a.type === 'submit')).toBe(false);
    });

    it('scores a Wolf for the Wolves', () => {
      const wolf = player({ faction: 'wolves', factionlabel: '🐺 Iron Wolves' });
      const done = code(code(wolf, 'RAVEN').session, 'SEALED');
      expect(done.actions.filter((a) => a.type === 'submit' && a.formName === 'Wolves points')).toHaveLength(1);
      expect(done.actions.some((a) => a.type === 'submit' && a.formName === 'Eagles points')).toBe(false);
      expect(done.session.vars.mypts).toBe('1');
    });

    it('shows the player card with progress', () => {
      const text = said(go(code(code(player(), 'BRIDGE').session, 'HOLD').session, '/card'));
      expect(text).toContain('Mira');
      expect(text).toContain('Missions: ⬜ ⬜ ✅ ⬜');
      expect(text).toContain('won for your faction: 2');
    });

    it('rejects unknown codes, and asks strangers to sign up first', () => {
      expect(said(code(player(), 'XYZZY'))).toContain("doesn't exist");
      expect(said(code(newSession(), 'GATE'))).toContain('Sign up first');
    });

    it('lists the packing list once, then shows it', () => {
      const first = go(player(), ['hud', 'pack']);
      expect(first.actions.filter((a) => a.type === 'listAdd')).toHaveLength(8);
      expect(first.actions.some((a) => a.type === 'listShow')).toBe(true);
      const second = go(first.session, ['hud', 'pack']);
      expect(second.actions.filter((a) => a.type === 'listAdd')).toHaveLength(0);
      expect(second.actions.some((a) => a.type === 'listShow')).toBe(true);
    });

    it('the help button alerts the game masters at once, with the parent to call', () => {
      const run = go(go(player({ guardian: 'Maria', parent: '+3725551234' }), '/help').session, ['help', 'sos']);
      const note = run.actions.find((a) => a.type === 'notify');
      expect(note).toMatchObject({ type: 'notify' });
      expect(note && note.type === 'notify' && note.text).toContain('Maria');
      expect(run.actions).toContainEqual({ type: 'submit', formName: 'Safety reports', data: { name: 'Ana', character: 'Mira', concern: '🚨' } });
    });

    it('takes a private report, logs it and tells the game masters', () => {
      const asked = go(go(player(), '/help').session, ['help', 'report']);
      const sentIn = go(asked.session, 'someone keeps following me');
      expect(sentIn.actions).toContainEqual({ type: 'submit', formName: 'Safety reports', data: { name: 'Ana', character: 'Mira', concern: 'someone keeps following me' } });
      expect(sentIn.actions.some((a) => a.type === 'notify' && /following me/.test(a.text))).toBe(true);
    });

    it('asks for feedback after the goodbye code', () => {
      const asked = code(player(), 'goodbye');
      const rated = go(asked.session, ['fb', 's4']);
      expect(rated.session.vars.rating).toBe('⭐⭐⭐⭐');
      const done = go(rated.session, 'the bridge fight');
      expect(done.actions).toContainEqual({ type: 'submit', formName: 'Weekend feedback', data: { name: 'Ana', character: 'Mira', rating: '⭐⭐⭐⭐', fav: 'the bridge fight' } });
    });

    it('shows the game master the codes, but only with the password', () => {
      const asked = go(newSession(), '/gm');
      expect(said(go(asked.session, 'letmein'))).toContain('not the password');
      const text = said(go(asked.session, 'Emberfall'));
      for (const word of ['GATE', 'EMBER', 'SPARK', 'RAVEN', 'SEALED', 'BRIDGE', 'HOLD', 'RITUAL', 'DAWN', 'GOODBYE']) expect(text).toContain(word);
    });

    it('shows the scoreboards live in the Mini App', () => {
      const bars = bundle('larp_weekend').app.blocks.filter((b) => b.type === 'progress').map((b) => (b.type === 'progress' ? b.formName : ''));
      expect(bars).toEqual(['Check-ins', 'Eagles points', 'Wolves points']);
    });
  });

  describe('the Shield Cup tournament', () => {
    const flow = () => flowOf('tournament');
    const team = (overrides: Record<string, string> = {}): Session =>
      newSession({ team: 'Red Foxes', captain: 'Ana', capage: '14', size: '5', parent: '+3725551234', wst: '⬜', r1: '⬜', r2: '⬜', r3: '⬜', slot: '❔', ...overrides });
    const go = (session: Session, move: Move) =>
      step(flow(), session, typeof move === 'string' ? { kind: 'text', text: move } : { kind: 'callback', data: callbackData(move[0], move[1]) });
    const said = (r: ReturnType<typeof step>) => sent(r).join('\n');
    const code = (session: Session, word: string) => go(go(session, '/code').session, word);
    const submits = (r: ReturnType<typeof step>, formName: string) => r.actions.filter((a) => a.type === 'submit' && a.formName === formName);

    it('registers a team after the safety quiz and a pledge, then logs it and tells the game masters', () => {
      const run = play(flow(), [['intro', 'reg'], 'Red Foxes', 'Ana', '14', '5', ['qz0', 'go'], ['qz1', 'right'], ['qz2', 'right'], ['qz3', 'right'], ['pledge', 'yes'], '+3725551234']);
      expect(run.session.vars).toMatchObject({ team: 'Red Foxes', captain: 'Ana', size: '5', wst: '⬜', r1: '⬜', slot: '❔' });
      expect(run.actions).toContainEqual({ type: 'submit', formName: 'Tournament teams', data: { team: 'Red Foxes', captain: 'Ana', capage: '14', size: '5', parent: '+3725551234' } });
      expect(run.actions.some((a) => a.type === 'notify' && /Red Foxes/.test(a.text))).toBe(true);
    });

    it('turns away teams that are too small, too big, or whose captain is too young', () => {
      expect(play(flow(), [['intro', 'reg'], 'Foxes', 'Ana', '14', '2']).said.join('\n')).toContain('at least 3 players');
      expect(play(flow(), [['intro', 'reg'], 'Foxes', 'Ana', '14', '9']).said.join('\n')).toContain('8 players at most');
      expect(play(flow(), [['intro', 'reg'], 'Foxes', 'Ana', '10']).said.join('\n')).toContain('12 and up');
    });

    it('explains a wrong quiz answer and asks again, and does not register without passing', () => {
      const wrong = go(team({ team: '' }), ['qz1', 'w0']);
      expect(said(wrong)).toContain('never counts');
      expect(wrong.session.nodeId).toBe('qz1x');
      const run = play(flow(), [['intro', 'reg'], 'Foxes', 'Ana', '14', '5', ['qz0', 'go'], ['qz1', 'w0']]);
      expect(run.actions.some((a) => a.type === 'submit')).toBe(false);
    });

    it('welcomes a registered team back', () => {
      expect(said(go(team(), '/start'))).toContain('captain of **Red Foxes**');
    });

    it('needs the weapon check before a slot can be drawn, then draws it once and says who is first', () => {
      expect(said(code(team(), 'SLOT3'))).toContain('weapon check first');
      const checked = code(team(), 'weapons');
      expect(checked.session.vars.wst).toBe('✅');
      expect(submits(checked, 'Weapon checks')).toHaveLength(1);
      const drawn = code(checked.session, 'SLOT3');
      expect(drawn.session.vars).toMatchObject({ slot: '3' });
      expect(said(drawn)).toContain('Match 2 on Field B at 10:30, against slot 4');
      expect(submits(drawn, 'Bracket slots')).toHaveLength(1);
      expect(said(code(drawn.session, 'SLOT5'))).toContain('already drew a slot');
      expect(said(code(checked.session, 'WEAPONS'))).toContain('already used');
    });

    it('moves the winners of a match up the bracket, but not teams from another match', () => {
      const t = team({ wst: '✅', slot: '3' });
      expect(said(code(t, 'OAK'))).toContain("isn't for your match");
      const won = code(t, 'ash');
      expect(won.session.vars.r1).toBe('✅');
      expect(submits(won, 'Round one winners')).toHaveLength(1);
      expect(said(won)).toContain('against the winner of match 1');
      expect(said(code(won.session, 'ASH'))).toContain('already used');
      expect(said(code(team({ wst: '✅' }), 'ASH'))).toContain('Draw a slot first');
    });

    it('keeps the semi-final closed until round one is won, and each half to its own teams', () => {
      expect(said(code(team({ wst: '✅', slot: '3' }), 'FALCON'))).toContain("hasn't won the round before");
      const through = team({ wst: '✅', slot: '3', r1: '✅' });
      expect(said(code(through, 'HERON'))).toContain("isn't for your match");
      const semi = code(through, 'falcon');
      expect(semi.session.vars.r2).toBe('✅');
      expect(submits(semi, 'Semi-final winners')).toHaveLength(1);
      const other = code(team({ wst: '✅', slot: '7', r1: '✅' }), 'HERON');
      expect(other.session.vars.r2).toBe('✅');
    });

    it('crowns the champion after the final, and tells the game masters', () => {
      expect(said(code(team({ wst: '✅', slot: '3', r1: '✅' }), 'GRIFFIN'))).toContain("hasn't won the round before");
      const final = code(team({ wst: '✅', slot: '3', r1: '✅', r2: '✅' }), 'griffin');
      expect(final.session.vars.r3).toBe('✅');
      expect(submits(final, 'Champions')).toHaveLength(1);
      expect(final.actions.some((a) => a.type === 'notify' && /won the Shield Cup/.test(a.text))).toBe(true);
      expect(said(final)).toContain('champions of the Shield Cup');
      expect(said(code(final.session, 'GRIFFIN'))).toContain('already used');
    });

    it('shows the team card with progress', () => {
      const text = said(go(team({ wst: '✅', slot: '3', r1: '✅' }), '/team'));
      expect(text).toContain('Red Foxes');
      expect(text).toContain('Weapon check: ✅');
      expect(text).toContain('Slot: 3');
      expect(text).toContain('Round one ✅ · Semi-final ⬜ · Final ⬜');
    });

    it('rejects unknown codes, and asks strangers to register first', () => {
      expect(said(code(team(), 'XYZZY'))).toContain("doesn't exist");
      expect(said(code(newSession(), 'OAK'))).toContain('Register a team first');
    });

    it('the injury button alerts the game masters at once with the parent to call', () => {
      const run = go(go(team(), '/help').session, ['help', 'hurt']);
      const note = run.actions.find((a) => a.type === 'notify');
      expect(note && note.type === 'notify' && note.text).toContain('+3725551234');
      expect(run.actions).toContainEqual({ type: 'submit', formName: 'Incident reports', data: { team: 'Red Foxes', captain: 'Ana', concern: '🩹 injury' } });
    });

    it('takes a foul report, logs it and tells the game masters', () => {
      const asked = go(go(team(), '/help').session, ['help', 'foul']);
      const sentIn = go(asked.session, 'Blue Bears hit our head');
      expect(submits(sentIn, 'Incident reports')).toHaveLength(1);
      expect(sentIn.actions.some((a) => a.type === 'notify' && /Blue Bears hit our head/.test(a.text))).toBe(true);
    });

    it('lets a team vote for fair play once', () => {
      const asked = go(team(), '/vote');
      const voted = go(asked.session, 'Blue Bears');
      expect(submits(voted, 'Fair play votes')[0]).toMatchObject({ data: { team: 'Red Foxes', votefor: 'Blue Bears' } });
      expect(voted.session.vars.voted).toBe('1');
      expect(said(go(voted.session, '/vote'))).toContain('already voted');
    });

    it('shows the game master the codes, but only with the password', () => {
      const asked = go(newSession(), '/gm');
      expect(said(go(asked.session, 'letmein'))).toContain('not the password');
      const text = said(go(asked.session, 'Shield'));
      for (const word of ['WEAPONS', 'SLOT1', 'SLOT8', 'OAK', 'ASH', 'ELM', 'YEW', 'FALCON', 'HERON', 'GRIFFIN']) expect(text).toContain(word);
    });

    it('shows the whole bracket live in the Mini App', () => {
      const bars = bundle('tournament').app.blocks.filter((b) => b.type === 'progress').map((b) => (b.type === 'progress' ? b.formName : ''));
      expect(bars).toEqual(['Tournament teams', 'Weapon checks', 'Bracket slots', 'Round one winners', 'Semi-final winners', 'Champions']);
    });
  });
});
