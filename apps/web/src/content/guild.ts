import type { FlowNode } from '@hob/flow';
import {
  NAME,
  appForm,
  closeButton,
  dice,
  faq,
  field,
  form,
  header,
  list,
  listAdd,
  listShow,
  m,
  notify,
  progress,
  q,
  rows,
  setv,
  start,
  t,
  tr,
  when,
  type Larp,
  type Pair,
} from './gameKit';

// The Ashford Guild quest board: a campaign that lasts as long as the game does.
//
// Players join the guild as a Fighter, Scout, Scholar or Bard, and take quests from the board: a skill check with
// dice (a role gives +3 on its own kind of quest), a riddle, a word from a person (the game master plays the
// blacksmith), a cipher, and a boss fight of three rounds. Each quest costs stamina, which comes back when the
// game master calls a tavern code. XP raises the rank from Novice to Legend, higher ranks open harder quests,
// gold buys things in the shop, and the Mini App shows what the whole guild has done.
//
// To make your own, change the quests, the codes and the answers below.

interface Rank {
  n: number;
  name: Pair;
  /** The XP that makes a rank (a player has it once they have at least this much) */
  xp: number;
}
const RANKS: Rank[] = [
  { n: 1, name: ['🥉 Novice', '🥉 Новичок'], xp: 0 },
  { n: 2, name: ['🥈 Apprentice', '🥈 Подмастерье'], xp: 20 },
  { n: 3, name: ['🥇 Adept', '🥇 Адепт'], xp: 50 },
  { n: 4, name: ['🏅 Veteran', '🏅 Ветеран'], xp: 80 },
  { n: 5, name: ['👑 Legend', '👑 Легенда'], xp: 140 },
];
const rankName = (n: number): Pair => RANKS.find((r) => r.n === n)!.name;
/** A text without the emoji (and the space) it starts with */
const plain = (p: Pair): Pair => [p[0].replace(/^[^\p{L}\p{N}]+/u, ''), p[1].replace(/^[^\p{L}\p{N}]+/u, '')];

const ROLES = [
  { id: 'fighter', label: ['⚔️ Fighter', '⚔️ Воин'] as Pair, skill: 'might', blurb: ['+3 on quests of might', '+3 в заданиях на силу'] as Pair },
  { id: 'scout', label: ['🏹 Scout', '🏹 Разведчик'] as Pair, skill: 'stealth', blurb: ['+3 on quests of stealth', '+3 в заданиях на скрытность'] as Pair },
  { id: 'scholar', label: ['📚 Scholar', '📚 Учёный'] as Pair, skill: 'lore', blurb: ['A free hint on every riddle', 'Бесплатная подсказка к каждой загадке'] as Pair },
  { id: 'bard', label: ['🎻 Bard', '🎻 Бард'] as Pair, skill: 'charm', blurb: ['+5 gold from the blacksmith', '+5 золота от кузнеца'] as Pair },
];

type Kind = 'skill' | 'riddle' | 'seal' | 'boss';
interface Quest {
  n: number;
  emoji: string;
  title: Pair;
  rank: number;
  kind: Kind;
  xp: number;
  gold: number;
  /** For a skill check or a fight: the skill, and the number to beat */
  skill?: string;
  dc?: number;
  /** For a riddle or a seal: the answer */
  answer?: string;
  intro: Pair;
  /** For a riddle: a free hint for a Scholar */
  hint?: Pair;
  /** An item for the satchel */
  item?: Pair;
  /** The line shown on the Mini App */
  pitch: Pair;
}

const QUESTS: Quest[] = [
  { n: 1, emoji: '🐀', title: ['Rats in the cellar', 'Крысы в погребе'], rank: 1, kind: 'skill', xp: 10, gold: 8, skill: 'might', dc: 10, intro: ["The innkeeper's cellar is crawling with giant rats. Roll to clear them out! (Fighters: +3)", 'Погреб трактирщика кишит гигантскими крысами. Бросайте кубик, чтобы их выгнать! (Воины: +3)'], pitch: ['A skill check of might. 10 XP, 8 gold.', 'Проверка силы. 10 опыта, 8 золота.'] },
  { n: 2, emoji: '🕯️', title: ["The innkeeper's riddle", 'Загадка трактирщика'], rank: 1, kind: 'riddle', xp: 12, gold: 6, answer: 'candle', intro: ['"I am tall when I am young and short when I am old. What am I?"', '«В молодости я высокая, а в старости короткая. Что я?»'], hint: ['It gives light, and it melts.', 'Она даёт свет и тает.'], pitch: ['A riddle. 12 XP, 6 gold.', 'Загадка. 12 опыта, 6 золота.'] },
  { n: 3, emoji: '⚒️', title: ['A word from the blacksmith', 'Слово от кузнеца'], rank: 1, kind: 'seal', xp: 15, gold: 10, answer: 'ANVIL', intro: ['Find the Blacksmith at the forge (a game master in an apron) and ask for the guild seal word. Then type it here. (Bards: +5 gold)', 'Найдите Кузнеца у кузницы (ведущий в фартуке) и попросите у него слово печати гильдии. Затем введите его здесь. (Барды: +5 золота)'], pitch: ['Find a person and bring back a word. 15 XP, 10 gold.', 'Найти человека и принести слово. 15 опыта, 10 золота.'] },
  { n: 4, emoji: '🗼', title: ['Past the watchtower', 'Мимо сторожевой башни'], rank: 2, kind: 'skill', xp: 20, gold: 15, skill: 'stealth', dc: 13, item: ["A watchman's badge", 'Значок стражника'], intro: ['The watchtower guards the pass. Roll to slip by unseen! (Scouts: +3)', 'Сторожевая башня охраняет перевал. Бросайте кубик, чтобы пройти незамеченным! (Разведчики: +3)'], pitch: ['A skill check of stealth. 20 XP, 15 gold and a badge.', 'Проверка скрытности. 20 опыта, 15 золота и значок.'] },
  { n: 5, emoji: '🗺️', title: ['The cipher on the old map', 'Шифр на старой карте'], rank: 3, kind: 'riddle', xp: 30, gold: 20, answer: 'castle', intro: ['A torn map has a word written on it: **FDVWOH**. Every letter is three steps ahead in the alphabet. What does it say?', 'На рваной карте написано слово: **FDVWOH**. Каждая буква сдвинута на три шага вперёд по алфавиту. Что тут написано?'], hint: ['F is three steps after C.', 'F — это на три шага после C.'], pitch: ['A cipher to crack. 30 XP, 20 gold.', 'Шифр, который нужно взломать. 30 опыта, 20 золота.'] },
  { n: 6, emoji: '🐉', title: ['The Ember Drake', 'Дракон Эмбер'], rank: 4, kind: 'boss', xp: 60, gold: 50, skill: 'might', dc: 12, item: ['A drake scale', 'Чешуя дракона'], intro: ['🐉 The Ember Drake blocks the road, smoke curling from its nose. You strike three times: **two hits** win the fight. (Fighters: +3)', '🐉 Дракон Эмбер преграждает дорогу, и из его ноздрей идёт дым. Вы наносите три удара: чтобы победить, нужно **два попадания**. (Воины: +3)'], pitch: ['A boss fight, three rounds. 60 XP, 50 gold and a scale.', 'Бой с боссом, три раунда. 60 опыта, 50 золота и чешуя.'] },
];

const MAX_STAMINA = 3;
const TAVERN = ['TAVERN1', 'TAVERN2', 'TAVERN3', 'TAVERN4'];
const TREASURE = [
  { code: 'EMBERCOIN', gold: 10 },
  { code: 'SILVERKEY', gold: 15 },
  { code: 'GOLDLEAF', gold: 20 },
];
const GM_PASSWORD = 'ashford';

/** The label of a quest on the board: its name, and the rank it asks for */
const boardLabel = (qu: Quest): Pair => [`${qu.emoji} ${qu.title[0]} · ${plain(rankName(qu.rank))[0]}`, `${qu.emoji} ${qu.title[1]} · ${plain(rankName(qu.rank))[1]}`];
const TO_BOARD = [{ id: 'board', label: ['📌 Quest board', '📌 Доска заданий'] as Pair, next: 'board' }];

const BOARD_BUTTONS = [
  ...QUESTS.map((qu) => ({ id: `q${qu.n}`, label: boardLabel(qu), next: `sel${qu.n}` })),
  { id: 'log', label: ['📜 Quest log', '📜 Журнал заданий'] as Pair, next: 'log' },
  { id: 'app', label: ['📱 Guild hall', '📱 Зал гильдии'] as Pair, app: true },
];

/** The blocks that start a quest: remember which it is, spend a point of stamina, set up the roll or the fight, and tell the story */
function startNodes(qu: Quest): FlowNode[] {
  const p = `go${qu.n}`;
  const story: Pair = [`${qu.emoji} **${qu.title[0]}**\n\n${qu.intro[0]}`, `${qu.emoji} **${qu.title[1]}**\n\n${qu.intro[1]}`];
  const steps: FlowNode[] = [setv(p, 'qid', 'set', String(qu.n), `${p}b`)];
  const roll = qu.kind === 'skill' || qu.kind === 'boss';
  steps.push(setv(`${p}b`, 'stamina', 'subtract', '1', roll ? `${p}c` : `${p}d`, undefined, { min: 0 }));
  if (roll) {
    steps.push(setv(`${p}c`, 'qskill', 'set', tr(qu.skill!, qu.skill!), `${p}e`));
    steps.push(setv(`${p}e`, 'dc', 'set', String(qu.dc), qu.kind === 'boss' ? `${p}f` : `${p}d`));
  }
  if (qu.kind === 'boss') {
    steps.push(setv(`${p}f`, 'wins', 'set', '0', `${p}g`));
    steps.push(setv(`${p}g`, 'round', 'set', '1', `${p}d`));
  }
  if (qu.kind === 'skill') {
    steps.push(m(`${p}d`, story, [{ id: 'roll', label: ['🎲 Roll', '🎲 Бросить кубик'], next: 'chk_roll' }]));
  } else if (qu.kind === 'boss') {
    steps.push(m(`${p}d`, story, [{ id: 'roll', label: ['⚔️ Strike', '⚔️ Ударить'], next: 'chk_roll' }]));
  } else {
    const ask = `ask${qu.n}`;
    if (qu.kind === 'riddle') {
      // A Scholar gets a hint for free
      steps.push(m(`${p}d`, story, undefined, `lh${qu.n}`));
      steps.push(when(`lh${qu.n}`, 'skill', 'equals', 'lore', `lhm${qu.n}`, ask));
      steps.push(m(`lhm${qu.n}`, [`📚 As a Scholar you get a free hint: ${qu.hint![0]}`, `📚 Как Учёный вы получаете бесплатную подсказку: ${qu.hint![1]}`], undefined, ask));
      steps.push(q(ask, ['Your answer?', 'Ваш ответ?'], 'ans', 'text', `pz${qu.n}`));
    } else {
      steps.push(m(`${p}d`, story, undefined, ask));
      steps.push(q(ask, ['Type the seal word:', 'Введите слово печати:'], 'ans', 'text', `pz${qu.n}`));
    }
    steps.push(when(`pz${qu.n}`, 'ans', 'equals', qu.answer!, `rw${qu.n}`, `pzw${qu.n}`));
    steps.push(m(`pzw${qu.n}`, qu.kind === 'riddle' ? ['Not quite! Think again.', 'Не совсем! Подумайте ещё.'] : ['That is not the word. Ask the blacksmith again, and listen closely.', 'Это не то слово. Спросите кузнеца ещё раз и слушайте внимательно.'], [
      { id: 'again', label: ['🔁 Try again', '🔁 Попробовать снова'], next: ask },
      ...TO_BOARD,
    ]));
  }
  return steps;
}

/** The blocks that pay out a quest: what it gives, an item, a line in the quest log, then the common reward */
function rewardNodes(qu: Quest): FlowNode[] {
  const p = `rw${qu.n}`;
  const nodes: FlowNode[] = [setv(p, 'rx', 'set', String(qu.xp), `${p}b`), setv(`${p}b`, 'rg', 'set', String(qu.gold), qu.n === 3 ? `${p}bard` : `${p}c`)];
  if (qu.n === 3) {
    nodes.push(when(`${p}bard`, 'skill', 'equals', 'charm', `${p}bonus`, `${p}c`));
    nodes.push(setv(`${p}bonus`, 'rg', 'add', '5', `${p}c`, ['🎻 The blacksmith loves your song: +5 🪙 bonus!', '🎻 Кузнецу нравится ваша песня: бонус +5 🪙!']));
  }
  nodes.push(setv(`${p}c`, 'rtitle', 'set', t(qu.title), `${p}d`));
  nodes.push(setv(`${p}d`, `q${qu.n}done`, 'set', '1', qu.item ? `${p}item` : `${p}log`));
  if (qu.item) {
    nodes.push(listAdd(`${p}item`, ['Satchel', 'Satchel'], qu.item, [`🎒 You get: ${qu.item[0].toLowerCase()}. It goes in your satchel.`, `🎒 Вы получаете: ${qu.item[1].toLowerCase()}. Это отправляется в сумку.`], `${p}log`));
  }
  nodes.push(listAdd(`${p}log`, ['Quest log', 'Quest log'], [`✅ ${qu.title[0]}`, `✅ ${qu.title[1]}`], ['📜 Added to your quest log.', '📜 Записано в журнал заданий.'], 'reward'));
  return nodes;
}

/** The rank for the XP, from the top: Legend at 140 and up, down to Novice */
const rankNodes = (): FlowNode[] => {
  const nodes: FlowNode[] = [];
  const top = [...RANKS].reverse();
  top.forEach((r, i) => {
    const check = r.n === 5 ? 'rk' : `rk${r.n}c`;
    if (r.n > 1) nodes.push(when(check, 'xp', 'gt', String(r.xp - 1), `rank${r.n}`, r.n === 2 ? 'rank1' : `rk${r.n - 1}c`));
    nodes.push(setv(`rank${r.n}`, 'rank', 'set', String(r.n), `rname${r.n}`));
    nodes.push(setv(`rname${r.n}`, 'rankname', 'set', t(r.name), 'r_msg'));
    void i;
  });
  return nodes;
};

const flow: FlowNode[] = [
  start('/start', ['Enter the guild hall', 'Войти в зал гильдии'], 'boot'),
  start('/board', ['Open the quest board', 'Открыть доску заданий'], 'board', 'board_cmd'),
  start('/sheet', ['My guild card', 'Моя карточка гильдии'], 'sheet', 'sheet_cmd'),
  start('/shop', ['The guild shop', 'Лавка гильдии'], 'shop', 'shop_cmd'),
  start('/log', ['My quest log', 'Мой журнал заданий'], 'log', 'log_cmd'),
  start('/code', ['Enter a code', 'Ввести код'], 'code', 'code_cmd'),
  start('/gm', ['Game master tools', 'Для ведущего'], 'gm_ask', 'gm_cmd'),

  when('boot', 'name', 'exists', '', 'back', 'intro'),
  m('back', ['Welcome back, **{{name}}** the {{rolelabel}}! {{rankname}} · ✨ {{xp}} XP · 🪙 {{gold}}', 'С возвращением, **{{name}}**, {{rolelabel}}! {{rankname}} · ✨ {{xp}} опыта · 🪙 {{gold}}'], undefined, 'hud'),
  m('intro', ['📌 **The Ashford Guild**\n\nThe quest board is full. Take quests, earn XP and gold, and rise from Novice to **Legend**.\n\nEvery quest costs ⚡ stamina, which comes back when the game master calls a tavern code. Some quests are done with dice, some with your head, and some with real people in the play area, so stay in the play area and stay with your group.\n\nReady to join?', '📌 **Гильдия Эшфорда**\n\nДоска заданий полна. Берите задания, зарабатывайте опыт и золото и поднимайтесь от Новичка до **Легенды**.\n\nКаждое задание стоит ⚡ силы, которые возвращаются, когда ведущий называет код таверны. Одни задания решаются кубиками, другие головой, а третьи — с живыми людьми на игровой площадке, так что не выходите за пределы площадки и держитесь своей группы.\n\nГотовы вступить?'], [
    { id: 'join', label: ['🧭 Join the guild', '🧭 Вступить в гильдию'], next: 'ask_name' },
    { id: 'app', label: ['📱 The guild hall', '📱 Зал гильдии'], app: true },
  ]),
  q('ask_name', ['What name will you go by?', 'Каким именем вас называть?'], 'name', 'text', 'pick_role'),
  m('pick_role', ['Welcome, {{name}}! Choose your role:\n\n⚔️ Fighter: +3 on quests of might\n🏹 Scout: +3 on quests of stealth\n📚 Scholar: a free hint on every riddle\n🎻 Bard: +5 gold from the blacksmith', 'Добро пожаловать, {{name}}! Выберите роль:\n\n⚔️ Воин: +3 в заданиях на силу\n🏹 Разведчик: +3 в заданиях на скрытность\n📚 Учёный: бесплатная подсказка к каждой загадке\n🎻 Бард: +5 золота от кузнеца'], ROLES.map((r) => ({ id: r.id, label: r.label, next: `role_${r.id}` }))),
  ...ROLES.flatMap((r) => [
    setv(`role_${r.id}`, 'role', 'set', tr(r.id, r.id), `rlabel_${r.id}`),
    setv(`rlabel_${r.id}`, 'rolelabel', 'set', '{{last_choice}}', `skill_${r.id}`),
    setv(`skill_${r.id}`, 'skill', 'set', tr(r.skill, r.skill), 'init1'),
  ]),
  setv('init1', 'xp', 'set', '0', 'init2'),
  setv('init2', 'gold', 'set', '5', 'init3'),
  setv('init3', 'rank', 'set', '1', 'init4'),
  setv('init4', 'rankname', 'set', t(rankName(1)), 'init5'),
  setv('init5', 'stamina', 'set', String(MAX_STAMINA), 'init6'),
  setv('init6', 'luck', 'set', '0', 'init7'),
  setv('init7', 'done', 'set', '0', 'join_form'),
  form('join_form', ['Guild members', 'Участники гильдии'], ['name', 'rolelabel'], 'join_notify'),
  notify('join_notify', ['New guild member: {{name}}, {{rolelabel}}', 'Новый член гильдии: {{name}}, {{rolelabel}}'], 'joined'),
  m('joined', ['You are in the guild, **{{name}}**! 🎉\n\nYou start with ⚡ {{stamina}} stamina and 🪙 {{gold}} gold. Press 📌 Board to take your first quest.', 'Вы в гильдии, **{{name}}**! 🎉\n\nУ вас ⚡ силы: {{stamina}} и 🪙 золота: {{gold}}. Нажмите 📌 Доска, чтобы взять первое задание.'], undefined, 'hud'),
  // The phone's keyboard buttons
  m('hud', ['The buttons under your keyboard are always here.', 'Кнопки под клавиатурой всегда с вами.'], [
    { id: 'board', label: ['📌 Board', '📌 Доска'], next: 'board' },
    { id: 'sheet', label: ['📜 Card', '📜 Карточка'], next: 'sheet' },
    { id: 'shop', label: ['🛒 Shop', '🛒 Лавка'], next: 'shop' },
    { id: 'code', label: ['🔑 Code', '🔑 Код'], next: 'code' },
  ], undefined, { keyboard: true }),

  m('sheet', ['📜 **{{name}}** · {{rolelabel}}\n{{rankname}} · ✨ {{xp}} XP · 🪙 {{gold}}\n⚡ Stamina {{stamina}}/3 · 🍀 Luck +{{luck}} · ✅ Quests {{done}}/6', '📜 **{{name}}** · {{rolelabel}}\n{{rankname}} · ✨ {{xp}} опыта · 🪙 {{gold}}\n⚡ Сила {{stamina}}/3 · 🍀 Удача +{{luck}} · ✅ Заданий {{done}}/6']),
  listShow('log', ['Quest log', 'Quest log'], ['📜 Your quest log', '📜 Ваш журнал заданий'], ['No quests yet. Pick one from the board!', 'Заданий пока нет. Выберите на доске!']),

  // The board, and what happens when a quest is picked
  m('board', ['📌 **The quest board**\n⚡ Stamina {{stamina}}   {{rankname}}\n\nPick a quest:', '📌 **Доска заданий**\n⚡ Сила {{stamina}}   {{rankname}}\n\nВыберите задание:'], BOARD_BUTTONS),
  ...QUESTS.flatMap((qu) => [
    when(`sel${qu.n}`, `q${qu.n}done`, 'exists', '', 'qdone', qu.rank > 1 ? `rk${qu.n}` : `st${qu.n}`),
    ...(qu.rank > 1 ? [when(`rk${qu.n}`, 'rank', 'gt', String(qu.rank - 1), `st${qu.n}`, `lock${qu.n}`)] : []),
    when(`st${qu.n}`, 'stamina', 'gt', '0', `go${qu.n}`, 'tired'),
    ...(qu.rank > 1 ? [m(`lock${qu.n}`, [`🔒 This quest needs the rank **${rankName(qu.rank)[0]}**. Complete other quests to earn XP.`, `🔒 Для этого задания нужен ранг **${rankName(qu.rank)[1]}**. Выполняйте другие задания, чтобы заработать опыт.`], TO_BOARD)] : []),
  ]),
  m('qdone', ['You already finished that quest. ✅', 'Вы уже выполнили это задание. ✅'], TO_BOARD),
  m('tired', ['😮‍💨 You are out of stamina. Rest at the tavern: the game master calls a tavern code from time to time. Or buy an energy tonic.', '😮‍💨 У вас закончились силы. Отдохните в таверне: ведущий время от времени называет код таверны. Или купите тоник энергии.'], [
    { id: 'code', label: ['🔑 Enter a tavern code', '🔑 Ввести код таверны'], next: 'code' },
    { id: 'shop', label: ['🛒 Shop', '🛒 Лавка'], next: 'shop' },
  ]),

  ...QUESTS.flatMap(startNodes),

  // A skill check: roll a d20, add +3 if the role fits, add luck, beat the number
  dice('chk_roll', 1, 20, 'roll', null, 'chk_skill'),
  when('chk_skill', 'skill', 'equals', '{{qskill}}', 'chk_bonus', 'chk_luck'),
  setv('chk_bonus', 'roll', 'add', '3', 'chk_luck'),
  setv('chk_luck', 'roll', 'add', '{{luck}}', 'chk_cmp', ['🎲 You roll **{{roll}}** (to succeed, beat {{dc}})', '🎲 Вы бросаете: **{{roll}}** (чтобы справиться, нужно больше {{dc}})']),
  when('chk_cmp', 'roll', 'gt', '{{dc}}', 'chk_win', 'chk_lose'),
  when('chk_win', 'qid', 'equals', '6', 'boss_hit', 'chk_win2'),
  when('chk_win2', 'qid', 'equals', '4', 'rw4', 'rw1'),
  when('chk_lose', 'qid', 'equals', '6', 'boss_miss', 'lose'),
  m('lose', ['💥 You fail! This time the task wins. You can try again if you have stamina.', '💥 Неудача! В этот раз задание победило. Можно попробовать снова, если хватит сил.'], TO_BOARD),

  // The boss: three strikes, two hits win
  setv('boss_hit', 'wins', 'add', '1', 'boss_next', ['⚔️ **A hit!**', '⚔️ **Попадание!**']),
  m('boss_miss', ['💨 The drake dodges.', '💨 Дракон уворачивается.'], undefined, 'boss_next'),
  setv('boss_next', 'round', 'add', '1', 'boss_check'),
  when('boss_check', 'round', 'gt', '3', 'boss_end', 'boss_prompt'),
  m('boss_prompt', ['🐉 Round {{round}} of 3. Strike again!', '🐉 Раунд {{round}} из 3. Бейте снова!'], [{ id: 'roll', label: ['⚔️ Strike', '⚔️ Ударить'], next: 'chk_roll' }]),
  when('boss_end', 'wins', 'gt', '1', 'rw6', 'boss_fail'),
  setv('boss_fail', 'gold', 'subtract', '10', 'boss_fail2', ['🐉 The drake wins this fight and you drop some coins. 🪙 −10', '🐉 Дракон побеждает в этом бою, и вы роняете несколько монет. 🪙 −10'], { min: 0 }),
  m('boss_fail2', ['Come back stronger. 💪', 'Возвращайтесь сильнее. 💪'], TO_BOARD),

  // Winning a quest: what it gives, noted in the log, then the XP, the gold and the rank
  ...QUESTS.flatMap(rewardNodes),
  setv('reward', 'oldrank', 'set', '{{rank}}', 'reward2'),
  setv('reward2', 'xp', 'add', '{{rx}}', 'reward3'),
  setv('reward3', 'gold', 'add', '{{rg}}', 'reward4'),
  setv('reward4', 'done', 'add', '1', 'reward_form'),
  form('reward_form', ['Quest completions', 'Выполненные задания'], ['name', 'rtitle', 'rx'], 'rk'),
  ...rankNodes(),
  m('r_msg', ['🏆 **Quest complete: {{rtitle}}**\n+{{rx}} XP · +{{rg}} 🪙   ✨ {{xp}} XP in all', '🏆 **Задание выполнено: {{rtitle}}**\n+{{rx}} опыта · +{{rg}} 🪙   ✨ всего опыта: {{xp}}'], undefined, 'promo'),
  when('promo', 'rank', 'gt', '{{oldrank}}', 'promo_msg', 'r_after'),
  m('promo_msg', ['🎉 **Promoted to {{rankname}}!** New quests may be open to you.', '🎉 **Повышение: {{rankname}}!** Возможно, вам открылись новые задания.'], undefined, 'legend'),
  when('legend', 'rank', 'equals', '5', 'legend_form', 'r_after'),
  form('legend_form', ['Guild legends', 'Легенды гильдии'], ['name', 'rankname'], 'legend_notify'),
  notify('legend_notify', ['👑 {{name}} became a Legend of the guild!', '👑 {{name}} стал(а) Легендой гильдии!'], 'r_after'),
  m('r_after', ['What next?', 'Что дальше?'], [...TO_BOARD, { id: 'shop', label: ['🛒 Shop', '🛒 Лавка'], next: 'shop' }]),

  // The shop: a lucky charm, an energy tonic, a cloak
  m('shop', ['🛒 **The guild shop** · 🪙 {{gold}}\n\n🍀 Lucky charm · 20 🪙: +2 on every roll, for good\n🧪 Energy tonic · 12 🪙: +1 ⚡ stamina (up to 5)\n🧥 Guild cloak · 30 🪙: look the part', '🛒 **Лавка гильдии** · 🪙 {{gold}}\n\n🍀 Талисман удачи · 20 🪙: +2 к каждому броску, навсегда\n🧪 Тоник энергии · 12 🪙: +1 ⚡ силы (до 5)\n🧥 Плащ гильдии · 30 🪙: выглядеть по-настоящему'], [
    { id: 'luck', label: ['🍀 Lucky charm · 20 🪙', '🍀 Талисман удачи · 20 🪙'], next: 'buy_luck' },
    { id: 'tonic', label: ['🧪 Energy tonic · 12 🪙', '🧪 Тоник энергии · 12 🪙'], next: 'buy_tonic' },
    { id: 'cloak', label: ['🧥 Guild cloak · 30 🪙', '🧥 Плащ гильдии · 30 🪙'], next: 'buy_cloak' },
    ...TO_BOARD,
  ]),
  m('broke', ['Not enough gold for that. Finish more quests! 🪙', 'Не хватает золота. Выполняйте больше заданий! 🪙'], undefined, 'shop'),
  m('owned', ['You already have that. 🙂', 'Это у вас уже есть. 🙂'], undefined, 'shop'),
  when('buy_luck', 'luck', 'gt', '0', 'owned', 'buy_luck2'),
  when('buy_luck2', 'gold', 'gt', '19', 'buy_luck3', 'broke'),
  setv('buy_luck3', 'gold', 'subtract', '20', 'buy_luck4'),
  setv('buy_luck4', 'luck', 'set', '2', 'shop', ['🍀 The lucky charm is yours: +2 on every roll!', '🍀 Талисман удачи ваш: +2 к каждому броску!']),
  when('buy_tonic', 'gold', 'gt', '11', 'buy_tonic2', 'broke'),
  setv('buy_tonic2', 'gold', 'subtract', '12', 'buy_tonic3'),
  setv('buy_tonic3', 'stamina', 'add', '1', 'shop', ['🧪 You drink the tonic. ⚡ Stamina {{stamina}}', '🧪 Вы пьёте тоник. ⚡ Сила: {{stamina}}'], { max: 5 }),
  when('buy_cloak', 'cloak', 'exists', '', 'owned', 'buy_cloak2'),
  when('buy_cloak2', 'gold', 'gt', '29', 'buy_cloak3', 'broke'),
  setv('buy_cloak3', 'gold', 'subtract', '30', 'buy_cloak4'),
  setv('buy_cloak4', 'cloak', 'set', '1', 'buy_cloak5'),
  listAdd('buy_cloak5', ['Satchel', 'Satchel'], ['A guild cloak', 'Плащ гильдии'], ['🧥 You put on the guild cloak. It goes in your satchel.', '🧥 Вы надеваете плащ гильдии. Он отправляется в сумку.'], 'shop'),

  // Codes the game master calls: a rest at the tavern, or a hidden treasure
  q('code', ['Type the code:', 'Введите код:'], 'code', 'text', 'c0'),
  ...[...TAVERN.map((word, i) => ({ word, to: `tav${i}` })), ...TREASURE.map((tre, i) => ({ word: tre.code, to: `tre${i}` }))].map((entry, i, all) =>
    when(`c${i}`, 'code', 'equals', entry.word, entry.to, i + 1 < all.length ? `c${i + 1}` : 'nocode'),
  ),
  m('nocode', ["That code doesn't exist. Check the spelling and try again.", 'Такого кода нет. Проверьте написание и попробуйте снова.']),
  m('dupe', ['You already used that code. 🙂', 'Этот код вы уже вводили. 🙂']),
  ...TAVERN.flatMap((_, i) => [
    when(`tav${i}`, `used_t${i}`, 'exists', '', 'dupe', `tavm${i}`),
    setv(`tavm${i}`, `used_t${i}`, 'set', '1', `tavs${i}`),
    setv(`tavs${i}`, 'stamina', 'set', String(MAX_STAMINA), undefined, ['🍺 You rest at the tavern. ⚡ Stamina is full again!', '🍺 Вы отдыхаете в таверне. ⚡ Сила снова полная!']),
  ]),
  ...TREASURE.flatMap((tre, i) => [
    when(`tre${i}`, `used_g${i}`, 'exists', '', 'dupe', `trem${i}`),
    setv(`trem${i}`, `used_g${i}`, 'set', '1', `tres${i}`),
    setv(`tres${i}`, 'gold', 'add', String(tre.gold), undefined, [`💰 You found hidden treasure: +${tre.gold} 🪙!`, `💰 Вы нашли спрятанное сокровище: +${tre.gold} 🪙!`]),
  ]),

  // For the game master: every code and answer, behind a password (change it in the flow editor)
  q('gm_ask', ['Game master password:', 'Пароль ведущего:'], 'gmpass', 'text', 'gm_check'),
  when('gm_check', 'gmpass', 'equals', GM_PASSWORD, 'gm_view', 'gm_no'),
  m('gm_no', ['That is not the password.', 'Это не тот пароль.']),
  m('gm_view', [
    `🎬 **Game master**\n\n**The blacksmith** (a person at the forge) gives the seal word: ${QUESTS.find((qu) => qu.kind === 'seal')!.answer}\n**Riddle answers:** ${QUESTS.filter((qu) => qu.kind === 'riddle').map((qu) => `${qu.title[0]}: ${qu.answer}`).join('; ')}\n\n**Tavern codes** (call one now and then to refill stamina): ${TAVERN.join(', ')}\n**Treasure codes** (hide them in the play area): ${TREASURE.map((tre) => `${tre.code} (+${tre.gold} 🪙)`).join(', ')}\n\n**Ranks:** ${RANKS.map((r) => `${plain(r.name)[0]} from ${r.xp} XP`).join(', ')}`,
    `🎬 **Ведущий**\n\n**Кузнец** (человек у кузницы) называет слово печати: ${QUESTS.find((qu) => qu.kind === 'seal')!.answer}\n**Ответы на загадки:** ${QUESTS.filter((qu) => qu.kind === 'riddle').map((qu) => `${qu.title[1]}: ${qu.answer}`).join('; ')}\n\n**Коды таверны** (называйте их время от времени, чтобы вернуть силы): ${TAVERN.join(', ')}\n**Коды сокровищ** (спрячьте их на площадке): ${TREASURE.map((tre) => `${tre.code} (+${tre.gold} 🪙)`).join(', ')}\n\n**Ранги:** ${RANKS.map((r) => `${plain(r.name)[1]} от ${r.xp} опыта`).join(', ')}`,
  ]),
];

export const GUILD_BOARD: Larp = {
  id: 'quest_board',
  name: ['Guild quest board', 'Гильдейская доска заданий'],
  emoji: '📌',
  description: [
    'A campaign that lasts all game: join as a Fighter, Scout, Scholar or Bard, take six quests (dice, riddles, a cipher, a person to find and a boss), earn XP and gold, climb from Novice to Legend, and shop. Stamina is refilled by tavern codes the game master calls.',
    'Кампания на всю игру: вступайте как Воин, Разведчик, Учёный или Бард, берите шесть заданий (кубики, загадки, шифр, человек, которого нужно найти, и босс), зарабатывайте опыт и золото, поднимайтесь от Новичка до Легенды и покупайте в лавке. Силы возвращают коды таверны, которые называет ведущий.',
  ],
  appDescription: ['The quests on offer, the ranks, the shop, your quest log and satchel, and what the whole guild has done.', 'Доступные задания, ранги, лавка, ваш журнал заданий и сумка, а также всё, что сделала вся гильдия.'],
  flow,
  app: (withChat) => ({
    version: 1,
    buttonText: tr('The guild hall', 'Зал гильдии'),
    accent: '#92400E',
    blocks: [
      header('The Ashford Guild', ['Take a quest. Finish it. Earn glory.', 'Возьмите задание. Выполните. Заслужите славу.']),
      progress('qc', ['Quests the guild has completed', 'Заданий выполнено гильдией'], 40, ['Quest completions', 'Выполненные задания']),
      progress('lg', ['Legends of the guild', 'Легенды гильдии'], 5, ['Guild legends', 'Легенды гильдии']),
      list('qs', ['The quests', 'Задания'], QUESTS.map((qu) => ({ emoji: qu.emoji, title: qu.title, text: [`${plain(rankName(qu.rank))[0]}. ${qu.pitch[0]}`, `${plain(rankName(qu.rank))[1]}. ${qu.pitch[1]}`] as Pair }))),
      rows('rk', ['The ranks', 'Ранги'], RANKS.map((r) => [r.name, [`${r.xp} XP`, `${r.xp} опыта`]] as [Pair, Pair])),
      list('rl', ['The roles', 'Роли'], ROLES.map((r) => ({ emoji: r.label[0].split(' ')[0]!, title: plain(r.label), text: r.blurb }))),
      rows('sh', ['The shop', 'Лавка'], [
        [['🍀 Lucky charm', '🍀 Талисман удачи'], ['20 🪙', '20 🪙']],
        [['🧪 Energy tonic', '🧪 Тоник энергии'], ['12 🪙', '12 🪙']],
        [['🧥 Guild cloak', '🧥 Плащ гильдии'], ['30 🪙', '30 🪙']],
      ]),
      { id: 'ql', type: 'mylist', title: tr('Your quest log', 'Ваш журнал заданий'), list: 'Quest log', placeholder: tr('Add a note…', 'Добавьте заметку…') },
      { id: 'sa', type: 'mylist', title: tr('Your satchel', 'Ваша сумка'), list: 'Satchel', placeholder: tr('Add an item…', 'Добавьте предмет…') },
      list('safe', ['Stay safe', 'Безопасность'], [
        { emoji: '🛑', title: ['Stay in the play area, with your group', 'Оставайтесь на игровой площадке, со своей группой'] },
        { emoji: '🙅', title: ['Never leave with someone you do not know', 'Никогда не уходите с незнакомцами'] },
        { emoji: '🆘', title: ['Say STOP any time. A game master will help', 'Скажите «СТОП» в любой момент. Ведущий поможет'] },
      ]),
      faq('fq', ['Good to know', 'Полезно знать'], [
        [['What is stamina?', 'Что такое сила?'], ['Every quest costs 1 ⚡. You start with 3. The game master calls a tavern code now and then to refill it, or you can buy a tonic.', 'Каждое задание стоит 1 ⚡. В начале у вас 3. Ведущий время от времени называет код таверны, чтобы вернуть её, или можно купить тоник.']],
        [['How do skill checks work?', 'Как работают проверки навыков?'], ['You roll a d20 and add +3 if your role fits, and your luck. Beat the number and you succeed.', 'Вы бросаете d20 и прибавляете +3, если роль подходит, и вашу удачу. Выше нужного числа — успех.']],
        [['Where are the treasure codes?', 'Где коды сокровищ?'], ['Hidden in the play area. Keep your eyes open!', 'Спрятаны на игровой площадке. Смотрите внимательно!']],
      ]),
      appForm('gm', ['Guild members', 'Участники гильдии'], ['Join the guild', 'Вступить в гильдию'], ['Welcome to the guild!', 'Добро пожаловать в гильдию!'], [field('name', NAME, 'text', true), field('rolelabel', ['Your role', 'Ваша роль'], 'text', true)]),
      ...closeButton(withChat),
    ],
  }),
};
