import type { FlowNode } from '@hob/flow';
import {
  PARENT_PHONE,
  SOON,
  appForm,
  closeButton,
  faq,
  field,
  form,
  header,
  list,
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

// The Lost Crown of Eldermoor: a treasure hunt for teams, run by a game master.
//
// Four teams (one phone each) race through five stations, each at a real place. A riddle leads to the place; a code
// on a sign there unlocks the next riddle, a letter and points. Every team follows a different route (they start
// at different stations and go round), so they don't just follow each other, and the five letters come in a
// different order for each team: at the end they must unscramble them into the name of the treasure. A hint costs
// a point. The Mini App shows how far each team has got.
//
// To make your own hunt, change the places, riddles, codes and the final word below.

interface Station {
  /** The place the code is found at */
  place: Pair;
  /** The riddle that leads to it */
  riddle: Pair;
  /** The code on a sign at the place */
  code: string;
  /** The letter of the final word it gives */
  letter: string;
  /** Two hints, the second clearer than the first */
  hints: [Pair, Pair];
}

const STATIONS: Station[] = [
  {
    place: ['the Old Oak', 'Старый дуб'],
    riddle: ['I am old and tall, my arms are wide, and children love to hide in my shade. Find my trunk and look for a sign.', 'Я стар и высок, мои руки широки, а дети любят прятаться в моей тени. Найдите мой ствол и ищите табличку.'],
    code: 'ACORN',
    letter: 'O',
    hints: [['I have leaves, not pages, but I tell the seasons.', 'У меня листья, а не страницы, но я рассказываю о временах года.'], ['Look for the biggest tree in the park.', 'Ищите самое большое дерево в парке.']],
  },
  {
    place: ['the Fountain', 'Фонтан'],
    riddle: ['I never sleep and I always sing, and coins are what my visitors bring. Find the place where water dances.', 'Я никогда не сплю и всегда пою, а гости бросают мне монетки. Найдите место, где танцует вода.'],
    code: 'RIPPLE',
    letter: 'W',
    hints: [['You can hear me before you see me.', 'Меня слышно раньше, чем видно.'], ['The sign is on the stone rim.', 'Табличка на каменном бортике.']],
  },
  {
    place: ['the Red Door', 'Красная дверь'],
    riddle: ['Knock, knock! I am the only door on the street the colour of a fox. Look beside me.', 'Тук-тук! Я единственная дверь на улице цвета лисы. Посмотрите рядом со мной.'],
    code: 'EMBER',
    letter: 'R',
    hints: [['My colour is also the colour of a fire truck.', 'Мой цвет — как у пожарной машины.'], ['The sign hangs by the door handle.', 'Табличка висит у дверной ручки.']],
  },
  {
    place: ['the Stone Bridge', 'Каменный мост'],
    riddle: ['I connect two sides but I never walk. Under me the river talks. Find me.', 'Я соединяю два берега, но никогда не хожу. Подо мной говорит река. Найдите меня.'],
    code: 'ARCH',
    letter: 'N',
    hints: [['You cross me to get over the water.', 'Через меня переходят воду.'], ['Look at the middle of the left railing.', 'Посмотрите на середину левых перил.']],
  },
  {
    place: ['the Lantern Post', 'Фонарный столб'],
    riddle: ['I stand all day and glow at night. I am a tall, thin friend of light.', 'Я стою весь день и свечу ночью. Я высокий, тонкий друг света.'],
    code: 'FLAME',
    letter: 'C',
    hints: [['I help people find their way home in the dark.', 'Я помогаю людям найти дорогу домой в темноте.'], ['The sign is tied to the post at eye level.', 'Табличка привязана к столбу на уровне глаз.']],
  },
];

const N = STATIONS.length;
const FINAL_WORD = 'CROWN';
const CHEST: Pair = ['under the bench by the north gate', 'под скамейкой у северных ворот'];
const GM_PASSWORD = 'eldermoor';

interface Team {
  id: string;
  emoji: string;
  name: Pair;
  /** The station (1 to 5) the team starts at, so teams follow different routes */
  from: number;
}
const TEAMS: Team[] = [
  { id: 'red', emoji: '🔴', name: ['Red Foxes', 'Красные лисы'], from: 1 },
  { id: 'blue', emoji: '🔵', name: ['Blue Herons', 'Синие цапли'], from: 2 },
  { id: 'green', emoji: '🟢', name: ['Green Owls', 'Зелёные совы'], from: 3 },
  { id: 'gold', emoji: '🟡', name: ['Gold Eagles', 'Золотые орлы'], from: 4 },
];
const teamLabel = (team: Team): Pair => [`${team.emoji} ${team.name[0]}`, `${team.emoji} ${team.name[1]}`];
/** Each team's own list of stations done: the chat adds a row for each, and the Mini App counts the rows */
const progressForm = (team: Team): Pair => [`${team.name[0]} progress`, `Прогресс: ${team.name[1]}`];

const ids = (prefix: string) => STATIONS.map((_, i) => `${prefix}${i + 1}`);

/** A chain of checks on the station a team is at (`<prefix>1` to `<prefix>5`), one for each station, ending at the matching target */
const byStation = (prefix: string, targets: string[], none: string): FlowNode[] =>
  targets.map((target, i) => when(`${prefix}${i + 1}`, 'cur', 'equals', String(i + 1), target, i + 1 < targets.length ? `${prefix}${i + 2}` : none));

const flow: FlowNode[] = [
  start('/start', ['Join the hunt', 'Присоединиться к охоте'], 'boot'),
  start('/riddle', ['My current riddle', 'Моя текущая загадка'], 'riddle', 'riddle_cmd'),
  start('/code', ['Enter a code', 'Ввести код'], 'code', 'code_cmd'),
  start('/hint', ['Ask for a hint', 'Попросить подсказку'], 'hint', 'hint_cmd'),
  start('/score', ['My team score', 'Очки моей команды'], 'score', 'score_cmd'),
  start('/gm', ['Game master tools', 'Для ведущего'], 'gm_ask', 'gm_cmd'),

  when('boot', 'team', 'exists', '', 'back', 'intro'),
  m('back', ['Welcome back, **{{tname}}**! Press 🧩 Riddle to see where you are.', 'С возвращением, **{{tname}}**! Нажмите 🧩 Загадка, чтобы увидеть, где вы.'], undefined, 'hud'),
  m('intro', ['🗺️ **The Lost Crown of Eldermoor**\n\nThe crown of Eldermoor has been hidden somewhere in town. Five stations, five riddles, five letters. Solve them, unscramble the letters, and find it.\n\nPlay in teams of 2 to 5 with **one phone per team**. Stay together, stay in the play area, and never run across a road.\n\nPick your team:', '🗺️ **Потерянная корона Эльдермура**\n\nКорону Эльдермура спрятали где-то в городе. Пять станций, пять загадок, пять букв. Разгадайте их, сложите буквы и найдите корону.\n\nИграйте командами по 2–5 человек, **один телефон на команду**. Держитесь вместе, не выходите за пределы игровой зоны и никогда не бегите через дорогу.\n\nВыберите команду:'], [
    ...TEAMS.map((tm) => ({ id: tm.id, label: teamLabel(tm), next: `team_${tm.id}` })),
    { id: 'app', label: ['📱 Rules and standings', '📱 Правила и положение команд'], app: true },
  ]),

  // A team: its name, where its route starts, and a clean score and set of letters
  ...TEAMS.flatMap((tm) => [
    setv(`team_${tm.id}`, 'team', 'set', tr(tm.id, tm.id), `tname_${tm.id}`),
    setv(`tname_${tm.id}`, 'tname', 'set', t(teamLabel(tm)), `from_${tm.id}`),
    setv(`from_${tm.id}`, 'cur', 'set', String(tm.from), 'reg_clear'),
  ]),
  setv('reg_clear', 'letters', 'set', '', 'reg_step'),
  setv('reg_step', 'step', 'set', '1', 'reg_points'),
  setv('reg_points', 'points', 'set', '0', 'reg_hints'),
  setv('reg_hints', 'hints', 'set', '0', 'captain'),
  q('captain', ["What is the team captain's name?", 'Как зовут капитана команды?'], 'captain', 'text', 'parent'),
  q('parent', ["A parent or guardian's phone number for the captain? We only call it if we need to.", 'Телефон родителя или опекуна капитана? Мы звоним только в случае необходимости.'], 'parent', 'phone', 'reg_form'),
  form('reg_form', ['Hunt teams', 'Команды охоты'], ['captain', 'tname', 'parent'], 'reg_notify'),
  notify('reg_notify', ['New team: {{tname}}, captain {{captain}}', 'Новая команда: {{tname}}, капитан {{captain}}'], 'go'),
  m('go', ['{{tname}} is in! 🏴\n\n**How it works**\n• A riddle leads you to a place.\n• At the place, find the sign and type the **code** on it.\n• You win points and a **letter**. Collect all five.\n• A hint costs 1 point, so use it only when you are stuck.\n• Every team goes a different way round, so do not follow the others!', '{{tname}} в игре! 🏴\n\n**Как это работает**\n• Загадка ведёт вас к месту.\n• На месте найдите табличку и введите **код** с неё.\n• Вы получаете очки и **букву**. Соберите все пять.\n• Подсказка стоит 1 очко, так что берите её, только если застряли.\n• Каждая команда идёт своим путём, так что не следуйте за другими!'], undefined, 'hud'),
  // The phone's keyboard buttons
  m('hud', ['The buttons under your keyboard are always here. Press 🧩 Riddle for your clue.', 'Кнопки под клавиатурой всегда с вами. Нажмите 🧩 Загадка, чтобы получить подсказку.'], [
    { id: 'riddle', label: ['🧩 Riddle', '🧩 Загадка'], next: 'riddle' },
    { id: 'code', label: ['🔑 Enter code', '🔑 Ввести код'], next: 'code' },
    { id: 'hint', label: ['💡 Hint', '💡 Подсказка'], next: 'hint' },
    { id: 'score', label: ['📊 Score', '📊 Очки'], next: 'score' },
  ], undefined, { keyboard: true }),

  // The riddle for the station the team is going to
  m('riddle', ['🧩 **Riddle {{step}} of 5**', '🧩 **Загадка {{step}} из 5**'], undefined, 'riddle1'),
  ...byStation('riddle', ids('rd'), 'riddle_none'),
  ...STATIONS.map((s, i) => m(`rd${i + 1}`, s.riddle)),
  m('riddle_none', ['No riddle right now. Send /start to join the hunt.', 'Сейчас загадки нет. Отправьте /start, чтобы присоединиться к охоте.']),

  // A code, checked against the station the team is at
  q('code', ['Type the code from the sign:', 'Введите код с таблички:'], 'try', 'text', 'ck1'),
  ...STATIONS.map((_, i) => when(`ck${i + 1}`, 'cur', 'equals', String(i + 1), `cm${i + 1}`, i + 1 < N ? `ck${i + 2}` : 'bad')),
  ...STATIONS.map((s, i) => when(`cm${i + 1}`, 'try', 'equals', s.code, `ok${i + 1}`, 'bad')),
  m('bad', ['That is not the code for this place. Are you at the right spot? Read the riddle again, or ask for a hint.', 'Это не код для этого места. Вы в нужном месте? Прочитайте загадку ещё раз или попросите подсказку.'], [
    { id: 'retry', label: ['🔁 Try again', '🔁 Попробовать снова'], next: 'code' },
    { id: 'hint', label: ['💡 A hint', '💡 Подсказка'], next: 'hint' },
  ]),

  // Right: the letter, the points, the team's progress, then the next riddle (or the final)
  ...STATIONS.flatMap((s, i) => [
    setv(`ok${i + 1}`, 'letters', 'set', tr(`{{letters}}${s.letter}`, `{{letters}}${s.letter}`), `okmsg${i + 1}`),
    m(`okmsg${i + 1}`, [`✅ **You found ${s.place[0]}!**\n🔤 New letter: **${s.letter}**\nLetters so far: **{{letters}}**`, `✅ **Вы нашли: ${s.place[1]}!**\n🔤 Новая буква: **${s.letter}**\nБукв пока: **{{letters}}**`], undefined, 'award'),
  ]),
  setv('award', 'gain', 'set', '5', 'award2'),
  setv('award2', 'gain', 'subtract', '{{hints}}', 'award3', undefined, { min: 1 }),
  setv('award3', 'points', 'add', '{{gain}}', 'award4', ['⭐ +{{gain}} points (total {{points}})', '⭐ +{{gain}} очков (всего {{points}})']),
  setv('award4', 'hints', 'set', '0', `pr_${TEAMS[0]!.id}`),
  ...TEAMS.flatMap((tm, i) => [
    when(`pr_${tm.id}`, 'team', 'equals', tm.id, `pf_${tm.id}`, i + 1 < TEAMS.length ? `pr_${TEAMS[i + 1]!.id}` : 'adv'),
    form(`pf_${tm.id}`, progressForm(tm), ['tname', 'step', 'points'], 'adv'),
  ]),
  setv('adv', 'step', 'add', '1', 'adv2'),
  setv('adv2', 'cur', 'add', '1', 'adv3'),
  when('adv3', 'cur', 'gt', String(N), 'adv4', 'adv5'),
  setv('adv4', 'cur', 'set', '1', 'adv5'),
  when('adv5', 'step', 'gt', String(N), 'final', 'riddle'),

  // Hints: two per station, each costs a point
  when('hint', 'hints', 'gt', '1', 'nohint', 'hint_pick1'),
  m('nohint', ['No more hints for this place. You can do it! 💪', 'Подсказок для этого места больше нет. У вас получится! 💪']),
  ...byStation('hint_pick', ids('hs'), 'riddle_none'),
  ...STATIONS.flatMap((s, i) => [
    when(`hs${i + 1}`, 'hints', 'equals', '0', `ha${i + 1}`, `hb${i + 1}`),
    setv(`ha${i + 1}`, 'hints', 'set', '1', `hta${i + 1}`),
    m(`hta${i + 1}`, [`💡 **Hint 1:** ${s.hints[0][0]}\n__(-1 point)__`, `💡 **Подсказка 1:** ${s.hints[0][1]}\n__(−1 очко)__`]),
    setv(`hb${i + 1}`, 'hints', 'set', '2', `htb${i + 1}`),
    m(`htb${i + 1}`, [`💡 **Hint 2:** ${s.hints[1][0]}\n__(-1 more point)__`, `💡 **Подсказка 2:** ${s.hints[1][1]}\n__(−1 очко ещё)__`]),
  ]),

  m('score', ['🏴 **{{tname}}**\nStation {{step}} of 5 · ⭐ {{points}} points\n🔤 Letters: {{letters}}', '🏴 **{{tname}}**\nСтанция {{step}} из 5 · ⭐ очков: {{points}}\n🔤 Буквы: {{letters}}']),

  // The end: unscramble the letters
  m('final', ['🧩 **All five stations done!**\n\nYour letters, in the order you found them: **{{letters}}**\n\nArrange them into the name of the treasure and type it.', '🧩 **Все пять станций пройдены!**\n\nВаши буквы в том порядке, в котором вы их нашли: **{{letters}}**\n\nСоставьте из них название сокровища и введите его.'], undefined, 'final_q'),
  q('final_q', ['What is the treasure? Type the word:', 'Что это за сокровище? Введите слово:'], 'answer', 'text', 'final_chk'),
  when('final_chk', 'answer', 'equals', FINAL_WORD, 'win', 'final_bad'),
  m('final_bad', ['Not yet! The letters can be arranged in another order.', 'Пока нет! Буквы можно расставить в другом порядке.'], [
    { id: 'again', label: ['🔁 Try again', '🔁 Попробовать снова'], next: 'final_q' },
    { id: 'hint', label: ['💡 A hint', '💡 Подсказка'], next: 'final_hint' },
  ]),
  m('final_hint', ['It is what a king wears on his head. 👑', 'Это то, что король носит на голове. 👑'], [{ id: 'again', label: ['🔁 Try again', '🔁 Попробовать снова'], next: 'final_q' }]),
  setv('win', 'points', 'add', '10', 'win_msg'),
  m('win_msg', [`🏆 **YOU FOUND IT!**\n\nThe Lost Crown of Eldermoor is hidden **${CHEST[0]}**. Go there together, and show this message to a game master to claim your prize.\n\n⭐ Final score: **{{points}}**`, `🏆 **ВЫ НАШЛИ ЕЁ!**\n\nПотерянная корона Эльдермура спрятана **${CHEST[1]}**. Идите туда все вместе и покажите это сообщение ведущему, чтобы получить приз.\n\n⭐ Итоговый счёт: **{{points}}**`], undefined, 'win_form'),
  form('win_form', ['Hunt finishers', 'Финишировали на охоте'], ['captain', 'tname', 'points'], 'win_notify'),
  notify('win_notify', ['🏆 {{tname}} found the crown with {{points}} points!', '🏆 {{tname}} нашла корону, набрав очков: {{points}}!'], 'win_end'),
  m('win_end', ['Well played, everyone! 🎉', 'Отлично сыграно, все! 🎉'], [{ id: 'app', label: ['📱 See the standings', '📱 Посмотреть положение команд'], app: true }]),

  // For the game master: the codes, the routes and the answer, behind a password (change it in the flow editor)
  q('gm_ask', ['Game master password:', 'Пароль ведущего:'], 'gmpass', 'text', 'gm_check'),
  when('gm_check', 'gmpass', 'equals', GM_PASSWORD, 'gm_view', 'gm_no'),
  m('gm_no', ['That is not the password.', 'Это не тот пароль.']),
  m('gm_view', [
    `🎬 **Game master**\n\n**Stations and codes** (put a sign with the code at each place):\n${STATIONS.map((s, i) => `${i + 1}. ${s.place[0]}: ${s.code} (letter ${s.letter})`).join('\n')}\n\n**Routes** (teams go round from their start):\n${TEAMS.map((tm) => `${tm.emoji} ${tm.name[0]}: starts at ${tm.from}`).join('\n')}\n\n**The answer:** ${FINAL_WORD}\n**The chest:** ${CHEST[0]}`,
    `🎬 **Ведущий**\n\n**Станции и коды** (повесьте табличку с кодом в каждом месте):\n${STATIONS.map((s, i) => `${i + 1}. ${s.place[1]}: ${s.code} (буква ${s.letter})`).join('\n')}\n\n**Маршруты** (команды идут по кругу от своей станции):\n${TEAMS.map((tm) => `${tm.emoji} ${tm.name[1]}: старт со станции ${tm.from}`).join('\n')}\n\n**Ответ:** ${FINAL_WORD}\n**Сундук:** ${CHEST[1]}`,
  ]),
];

export const TREASURE_HUNT: Larp = {
  id: 'treasure_hunt',
  name: ['Treasure hunt', 'Охота за сокровищами'],
  emoji: '🗺️',
  description: [
    'Four teams race through five real places. Riddles lead the way, codes on signs unlock letters, every team takes a different route, and the letters must be unscrambled into the name of the treasure. Hints cost points and the Mini App shows the race live.',
    'Четыре команды проходят пять настоящих мест. Загадки показывают путь, коды на табличках открывают буквы, у каждой команды свой маршрут, а буквы нужно сложить в название сокровища. Подсказки стоят очков, а Mini App показывает гонку в реальном времени.',
  ],
  appDescription: ['The race for each team, the rules, safety, prizes and a team sign-up form.', 'Ход гонки каждой команды, правила, безопасность, призы и форма записи команды.'],
  flow,
  app: (withChat) => ({
    version: 1,
    buttonText: tr('The race', 'Ход гонки'),
    accent: '#047857',
    blocks: [
      header('The Lost Crown of Eldermoor', ['Five stations. Five letters. One crown.', 'Пять станций. Пять букв. Одна корона.']),
      { id: 'cd', type: 'countdown', label: tr('The hunt starts in', 'Охота начнётся через'), until: SOON(), doneText: tr('The hunt is on! 🗺️', 'Охота началась! 🗺️') },
      ...TEAMS.map((tm) => progress(`pt_${tm.id}`, teamLabel(tm), N, progressForm(tm))),
      progress('fin', ['Teams that found the crown', 'Команды, нашедшие корону'], TEAMS.length, ['Hunt finishers', 'Финишировали на охоте']),
      list('how', ['How it works', 'Как это работает'], [
        { emoji: '🧩', title: ['A riddle leads you to a place', 'Загадка ведёт вас к месту'] },
        { emoji: '🔑', title: ['Find the sign and type its code in the chat', 'Найдите табличку и введите её код в чате'], text: ['You win points and a letter', 'Вы получаете очки и букву'] },
        { emoji: '🔀', title: ['Every team goes a different way round', 'Каждая команда идёт своим путём'], text: ['So do not follow the others!', 'Не следуйте за другими!'] },
        { emoji: '🧠', title: ['Unscramble the five letters into the treasure', 'Составьте из пяти букв название сокровища'] },
      ]),
      list('safe', ['Stay safe', 'Безопасность'], [
        { emoji: '👥', title: ['Teams of 2 to 5, one phone each', 'Команды по 2–5 человек, один телефон на команду'] },
        { emoji: '🛑', title: ['Stay in the play area and never run across a road', 'Не выходите за пределы зоны и не бегите через дорогу'] },
        { emoji: '🙅', title: ['No climbing, no digging, no private property', 'Не лазайте, не копайте и не заходите на частную территорию'] },
        { emoji: '🆘', title: ['Lost or stuck? Find a game master', 'Заблудились или застряли? Найдите ведущего'] },
      ]),
      rows('pz', ['Prizes', 'Призы'], [
        [['1st team home', '1 команда'], ['The golden chest', 'Золотой сундук']],
        [['2nd team home', '2 команда'], ['The silver chest', 'Серебряный сундук']],
        [['Everyone', 'Все участники'], ['A medal and a snack', 'Медаль и угощение']],
      ]),
      faq('fq', ['Good to know', 'Полезно знать'], [
        [['What do hints cost?', 'Сколько стоят подсказки?'], ['1 point each, two per station. A station is worth 5 points, and the final word 10.', 'По 1 очку, две на станцию. Станция стоит 5 очков, а финальное слово — 10.']],
        [['The code does not work?', 'Код не подходит?'], ['Check you are at the right place and the spelling. If it still fails, find a game master.', 'Проверьте, что вы в нужном месте, и написание. Если не получается, найдите ведущего.']],
        [['Can we use two phones?', 'Можно использовать два телефона?'], ['One phone per team keeps the race fair.', 'Один телефон на команду делает гонку честной.']],
      ]),
      appForm('f', ['Hunt teams', 'Команды охоты'], ['Register a team', 'Записать команду'], ['Team registered! See you at the start.', 'Команда записана! До встречи на старте.'], [
        field('captain', ['Captain', 'Капитан'], 'text', true),
        field('tname', ['Team name', 'Название команды'], 'text', true),
        field('parent', PARENT_PHONE, 'phone', true),
      ]),
      ...closeButton(withChat),
    ],
  }),
};
