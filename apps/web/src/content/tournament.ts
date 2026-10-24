import type { FlowNode } from '@hob/flow';
import {
  BACK,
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

// The Shield Cup: a foam-weapon tournament for eight teams, run from the chat.
//
// Before: a captain registers a team (size 3 to 8, a parent's phone, a safety pledge) after passing a short safety
// quiz. At the gate: the weapon check, whose code the game master gives out, then each team draws a slot card from a
// hat, which sets who it fights first. Through the day: the referee hands the winners of every match a card with a
// code; typing it moves the team up the bracket (round one, the semi-finals, the final), and each step is counted
// live in the Mini App. Any time: a button for an injury (alerts the game masters at once), a way to report a foul,
// and a vote for the fairest team.
//
// To make your own, change the names, times, fields and codes below.

const WEAPONS_CODE = 'WEAPONS';
const GM_PASSWORD = 'shield';

interface Match {
  n: number;
  /** The word on the card the referee gives the winners */
  code: string;
  slots: [number, number];
  field: Pair;
  time: string;
  /** Where the winners go next */
  next: Pair;
}
const MATCHES: Match[] = [
  { n: 1, code: 'OAK', slots: [1, 2], field: ['Field A', 'Поле A'], time: '10:30', next: ['Semi-final 1 at 14:00, against the winner of match 2', 'Полуфинал 1 в 14:00, против победителя матча 2'] },
  { n: 2, code: 'ASH', slots: [3, 4], field: ['Field B', 'Поле B'], time: '10:30', next: ['Semi-final 1 at 14:00, against the winner of match 1', 'Полуфинал 1 в 14:00, против победителя матча 1'] },
  { n: 3, code: 'ELM', slots: [5, 6], field: ['Field A', 'Поле A'], time: '11:30', next: ['Semi-final 2 at 14:45, against the winner of match 4', 'Полуфинал 2 в 14:45, против победителя матча 4'] },
  { n: 4, code: 'YEW', slots: [7, 8], field: ['Field B', 'Поле B'], time: '11:30', next: ['Semi-final 2 at 14:45, against the winner of match 3', 'Полуфинал 2 в 14:45, против победителя матча 3'] },
];
const SEMIS = [
  { n: 1, code: 'FALCON', half: 'lt' as const },
  { n: 2, code: 'HERON', half: 'gt' as const },
];
const FINAL_CODE = 'GRIFFIN';
const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8];
const matchOf = (slot: number) => MATCHES.find((mt) => mt.slots.includes(slot))!;

const SCHEDULE: [Pair, Pair][] = [
  [['09:30', '09:30'], ['Weapon check and slot draw', 'Проверка оружия и жеребьёвка']],
  [['10:00', '10:00'], ['Opening and team photo', 'Открытие и фото команд']],
  [['10:30', '10:30'], ['Round one: matches 1 and 2', 'Первый раунд: матчи 1 и 2']],
  [['11:30', '11:30'], ['Round one: matches 3 and 4', 'Первый раунд: матчи 3 и 4']],
  [['13:00', '13:00'], ['Lunch', 'Обед']],
  [['14:00', '14:00'], ['Semi-final 1', 'Полуфинал 1']],
  [['14:45', '14:45'], ['Semi-final 2', 'Полуфинал 2']],
  [['16:00', '16:00'], ['The final and prizes', 'Финал и награждение']],
];
const SCHEDULE_TEXT: Pair = [SCHEDULE.map(([a, b]) => `${a[0]}  ${b[0]}`).join('\n'), SCHEDULE.map(([a, b]) => `${a[1]}  ${b[1]}`).join('\n')];

const RULES: Pair = [
  "• Teams of 3 to 8 players. Eight teams play, knockout: lose and you are out.\n• Foam or padded weapons only, checked at the gate.\n• A hit on the body counts. Head and hands are off limits.\n• When a game master calls HOLD, everyone freezes.\n• A match is won by the team with a player left standing after the referee's whistle.\n• Fair play above winning.",
  '• Команды по 3–8 игроков. Играют восемь команд, на вылет: проиграл — выбыл.\n• Только мягкое оружие, его проверяют на входе.\n• Засчитываются удары по телу. Голова и руки — запретная зона.\n• Когда мастер кричит «СТОЯТЬ», все замирают.\n• Матч выигрывает команда, у которой после свистка судьи остался игрок на ногах.\n• Честная игра важнее победы.',
];

/** The safety quiz: every question must be answered right to register. Wrong answers explain why, and ask again. */
const QUIZ: { q: Pair; right: Pair; wrong: Pair[]; why: Pair }[] = [
  {
    q: ["🛡️ **Safety quiz 1 of 3**\n\nYour opponent's head is wide open. What do you do?", '🛡️ **Тест по безопасности 1 из 3**\n\nГолова соперника совсем открыта. Что вы сделаете?'],
    right: ['🚫 Hold back: the head is off limits', '🚫 Не ударю: голова под запретом'],
    wrong: [['⚔️ Strike it, it is open', '⚔️ Ударю, она открыта']],
    why: ['Not quite: a hit to the head or hands never counts, and it can hurt. Aim for the body only.', 'Не совсем: удары по голове и рукам не засчитываются и могут навредить. Бейте только по корпусу.'],
  },
  {
    q: ['🛡️ **Safety quiz 2 of 3**\n\nThe referee shouts HOLD in the middle of a fight. What do you do?', '🛡️ **Тест по безопасности 2 из 3**\n\nСудья кричит «СТОЯТЬ» посреди боя. Что вы сделаете?'],
    right: ['✋ Freeze where I am at once', '✋ Сразу замру на месте'],
    wrong: [
      ['⚔️ Finish my swing first', '⚔️ Сначала закончу удар'],
      ['🏃 Run to a better spot', '🏃 Убегу на лучшее место'],
    ],
    why: ['Not quite: HOLD means everybody freezes right away, even in the middle of a swing. That is how people stay safe.', 'Не совсем: «СТОЯТЬ» значит, что все замирают сразу, даже посреди удара. Так все остаются в безопасности.'],
  },
  {
    q: ['🛡️ **Safety quiz 3 of 3**\n\nYour foam sword has a tear and you can see the hard core inside. What do you do?', '🛡️ **Тест по безопасности 3 из 3**\n\nУ вашего меча порвалась обивка, и виден твёрдый сердечник. Что вы сделаете?'],
    right: ['🔧 Stop using it and get it fixed or checked', '🔧 Перестану им пользоваться и починю или покажу мастеру'],
    wrong: [
      ['🤫 Keep using it, nobody will see', '🤫 Продолжу, никто не заметит'],
      ['🩹 Tape over it and say nothing', '🩹 Заклею лентой и промолчу'],
    ],
    why: ['Not quite: a torn weapon can hurt someone. Stop using it and show a game master before you play again.', 'Не совсем: порванное оружие может ранить. Перестаньте им пользоваться и покажите мастеру, прежде чем играть снова.'],
  },
];

const flow: FlowNode[] = [
  start('/start', ['Open the tournament menu', 'Открыть меню турнира'], 'boot'),
  start('/team', ['My team', 'Моя команда'], 'card', 'team_cmd'),
  start('/code', ['Enter a code', 'Ввести код'], 'code', 'code_cmd'),
  start('/help', ['Injury or foul', 'Травма или нарушение'], 'help', 'help_cmd'),
  start('/vote', ['Vote for fair play', 'Голос за честную игру'], 'vote', 'vote_cmd'),
  start('/gm', ['Game master tools', 'Для ведущего'], 'gm_ask', 'gm_cmd'),

  when('boot', 'team', 'exists', '', 'back', 'intro'),
  m('back', ['Welcome back, captain of **{{team}}**! 🛡️', 'С возвращением, капитан **{{team}}**! 🛡️'], undefined, 'hud'),
  m('intro', ['🛡️ **The Shield Cup**\n\nA foam-weapon tournament for eight teams. Register your team, pass the weapon check, draw a slot, and fight your way up the bracket to the final.', '🛡️ **Кубок щита**\n\nТурнир на мягком оружии для восьми команд. Зарегистрируйте команду, пройдите проверку оружия, вытяните жребий и пробейтесь по сетке к финалу.'], [
    { id: 'reg', label: ['📝 Register a team', '📝 Зарегистрировать команду'], next: 'team' },
    { id: 'rules', label: ['📋 Rules', '📋 Правила'], next: 'rules' },
    { id: 'when', label: ['🗓 Schedule', '🗓 Расписание'], next: 'schedule' },
    { id: 'app', label: ['📱 The tournament page', '📱 Страница турнира'], app: true },
  ]),
  m('rules', RULES, BACK('intro')),
  m('schedule', SCHEDULE_TEXT, BACK('intro')),

  // Registering a team: the details, a safety quiz, a pledge, and a parent's phone
  q('team', ['What is your team name?', 'Как называется ваша команда?'], 'team', 'text', 'captain'),
  q('captain', ['Who is the captain? Your name, please.', 'Кто капитан? Напишите ваше имя.'], 'captain', 'text', 'capage'),
  q('capage', ['How old are you, captain?', 'Сколько вам лет, капитан?'], 'capage', 'number', 'agecheck'),
  when('agecheck', 'capage', 'lt', '12', 'tooyoung', 'size'),
  m('tooyoung', ['The Shield Cup is for players aged 12 and up. Ask the organisers about a day for younger players.', 'Кубок щита для игроков от 12 лет. Спросите организаторов о дне для младших.']),
  q('size', ['How many players are in your team?', 'Сколько игроков в вашей команде?'], 'size', 'number', 'sizesmall'),
  when('sizesmall', 'size', 'lt', '3', 'toosmall', 'sizebig'),
  when('sizebig', 'size', 'gt', '8', 'toobig', 'qz0'),
  m('toosmall', ['A team needs at least 3 players. Find more team mates, or join another team.', 'В команде должно быть хотя бы 3 игрока. Найдите ещё игроков или присоединитесь к другой команде.'], [{ id: 'again', label: ['🔁 Register again', '🔁 Зарегистрировать снова'], next: 'team' }]),
  m('toobig', ['Teams can have 8 players at most. Please split into two teams and register each.', 'В команде может быть не больше 8 игроков. Разделитесь на две команды и зарегистрируйте каждую.'], [{ id: 'again', label: ['🔁 Register again', '🔁 Зарегистрировать снова'], next: 'team' }]),
  m('qz0', ['Before the pledge, a quick safety quiz. Three questions, and every answer has to be right.', 'Перед обещанием короткий тест по безопасности. Три вопроса, и все ответы должны быть верными.'], [{ id: 'go', label: ["▶️ Let's go", '▶️ Начнём'], next: 'qz1' }]),
  ...QUIZ.flatMap((item, i) => {
    const n = i + 1;
    const after = n < QUIZ.length ? `qz${n + 1}` : 'pledge';
    return [
      m(`qz${n}`, item.q, [{ id: 'right', label: item.right, next: after }, ...item.wrong.map((w, k) => ({ id: `w${k}`, label: w, next: `qz${n}x` }))]),
      m(`qz${n}x`, item.why, [
        { id: 'again', label: ['🔁 Try again', '🔁 Попробовать снова'], next: `qz${n}` },
        { id: 'rules', label: ['📋 Read the rules', '📋 Прочитать правила'], next: 'rules_q' },
      ]),
    ];
  }),
  m('rules_q', RULES, [{ id: 'back', label: ['⬅️ Back to the quiz', '⬅️ Вернуться к тесту'], next: 'qz1' }]),
  m('pledge', ['✅ Quiz passed! One last thing: do you promise to play safe, follow the rules and stop the moment someone shouts HOLD?', '✅ Тест пройден! И последнее: вы обещаете играть безопасно, соблюдать правила и замирать, как только кто-то крикнет «СТОЯТЬ»?'], [
    { id: 'yes', label: ['✅ We promise', '✅ Обещаем'], next: 'parent' },
    { id: 'no', label: ['📋 Read the rules again', '📋 Прочитать правила ещё раз'], next: 'rules' },
  ]),
  q('parent', ["A parent or guardian's phone number for the captain? We only call it if we need to.", 'Телефон родителя или опекуна капитана? Мы звоним только в случае необходимости.'], 'parent', 'phone', 'save'),
  form('save', ['Tournament teams', 'Команды турнира'], ['team', 'captain', 'capage', 'size', 'parent'], 'notify'),
  notify('notify', ['New team: {{team}} ({{size}} players), captain {{captain}}, {{capage}}. Parent: {{parent}}', 'Новая команда: {{team}} ({{size}} игроков), капитан {{captain}}, {{capage}}. Родитель: {{parent}}'], 'init1'),
  setv('init1', 'wst', 'set', '⬜', 'init2'),
  setv('init2', 'r1', 'set', '⬜', 'init3'),
  setv('init3', 'r2', 'set', '⬜', 'init4'),
  setv('init4', 'r3', 'set', '⬜', 'init5'),
  setv('init5', 'slot', 'set', '❔', 'done'),
  m('done', ["**{{team}}** is registered! 🛡️\n\nAt 09:30 bring your weapons to the check. The game master gives you a code when they pass, and you type it with 🔑 Enter a code. The buttons under your keyboard are always here.", 'Команда **{{team}}** зарегистрирована! 🛡️\n\nВ 09:30 принесите оружие на проверку. Когда оно пройдёт, мастер даст вам код, и вы введёте его через 🔑 Ввести код. Кнопки под клавиатурой всегда с вами.'], undefined, 'hud'),
  m('hud', ['What do you need?', 'Что вам нужно?'], [
    { id: 'card', label: ['🛡️ My team', '🛡️ Моя команда'], next: 'card' },
    { id: 'code', label: ['🔑 Enter a code', '🔑 Ввести код'], next: 'code' },
    { id: 'sched', label: ['🗓 Schedule', '🗓 Расписание'], next: 'schedule' },
    { id: 'help', label: ['🩹 Injury or foul', '🩹 Травма или нарушение'], next: 'help' },
    { id: 'vote', label: ['🗳 Fair play vote', '🗳 Голос за честную игру'], next: 'vote' },
  ], undefined, { keyboard: true }),

  m('card', ['🛡️ **{{team}}**\nCaptain {{captain}}, {{size}} players\n\n⚖️ Weapon check: {{wst}}\n🎲 Slot: {{slot}}\n⚔️ Round one {{r1}} · Semi-final {{r2}} · Final {{r3}}', '🛡️ **{{team}}**\nКапитан {{captain}}, игроков: {{size}}\n\n⚖️ Проверка оружия: {{wst}}\n🎲 Жребий: {{slot}}\n⚔️ Первый раунд {{r1}} · Полуфинал {{r2}} · Финал {{r3}}']),

  // Codes: the weapon check, the slot cards from the hat, and the cards the referee gives the winners
  q('code', ['Type the code:', 'Введите код:'], 'code', 'text', 'reg_chk'),
  when('reg_chk', 'team', 'exists', '', 'k0', 'needreg'),
  m('needreg', ['Register a team first: send /start.', 'Сначала зарегистрируйте команду: отправьте /start.']),
  ...[
    { word: WEAPONS_CODE, to: 'wp' },
    ...SLOTS.map((n) => ({ word: `SLOT${n}`, to: `s${n}` })),
    ...MATCHES.map((mt) => ({ word: mt.code, to: `w${mt.n}` })),
    ...SEMIS.map((s) => ({ word: s.code, to: `sf${s.n}` })),
    { word: FINAL_CODE, to: 'fin' },
  ].map((entry, i, all) => when(`k${i}`, 'code', 'equals', entry.word, entry.to, i + 1 < all.length ? `k${i + 1}` : 'nocode')),
  m('nocode', ["That code doesn't exist. Check the spelling and try again.", 'Такого кода нет. Проверьте написание и попробуйте снова.']),
  m('dupe', ['You already used that code. 🙂', 'Этот код вы уже вводили. 🙂']),
  m('notyours', ["That card isn't for your match. Only the winners of a match get its card.", 'Эта карточка не для вашего матча. Карточку матча получают только его победители.']),
  m('locked', ["Not yet: your team hasn't won the round before. Win it, and the referee hands you the card.", 'Пока нельзя: ваша команда не выиграла предыдущий раунд. Победите, и судья вручит вам карточку.']),

  // The weapon check
  when('wp', 'wst', 'equals', '✅', 'dupe', 'wp1'),
  setv('wp1', 'wst', 'set', '✅', 'wp_form'),
  form('wp_form', ['Weapon checks', 'Проверки оружия'], ['team', 'captain'], 'wp_msg'),
  m('wp_msg', ['⚖️ **Weapons passed!** {{team}} is ready.\n\nNow draw a slot card from the hat and type its code (SLOT1 to SLOT8) with 🔑 Enter a code.', '⚖️ **Оружие прошло проверку!** {{team}} готова.\n\nТеперь вытяните из шляпы карточку жребия и введите её код (SLOT1–SLOT8) через 🔑 Ввести код.']),

  // The slot draw: who you fight first
  ...SLOTS.flatMap((n) => {
    const mt = matchOf(n);
    const opp = mt.slots[0] === n ? mt.slots[1] : mt.slots[0];
    const info: Pair = [`Match ${mt.n} on ${mt.field[0]} at ${mt.time}, against slot ${opp}`, `Матч ${mt.n}, ${mt.field[1]}, ${mt.time}, против жребия ${opp}`];
    return [
      when(`s${n}`, 'wst', 'equals', '✅', `s${n}a`, 'needweapons'),
      when(`s${n}a`, 'slot', 'equals', '❔', `s${n}b`, 'drawn'),
      setv(`s${n}b`, 'slot', 'set', String(n), `s${n}c`),
      setv(`s${n}c`, 'slotinfo', 'set', t(info), `s${n}d`),
      form(`s${n}d`, ['Bracket slots', 'Жребий сетки'], ['team', 'slot'], `s${n}e`),
      m(`s${n}e`, [`🎲 **Slot ${n}!**\n\nRound one: {{slotinfo}}. Find that team and say hello. Win, and the referee gives you a card.`, `🎲 **Жребий ${n}!**\n\nПервый раунд: {{slotinfo}}. Найдите ту команду и поздоровайтесь. Победите, и судья даст вам карточку.`]),
    ];
  }),
  m('needweapons', ['Pass the weapon check first: the game master gives you the code when your weapons are checked.', 'Сначала пройдите проверку оружия: мастер даст вам код, когда оружие проверят.']),
  m('drawn', ['Your team already drew a slot. Check it with 🛡️ My team.', 'Ваша команда уже вытянула жребий. Посмотрите его через 🛡️ Моя команда.']),

  // Winning round one
  ...MATCHES.flatMap((mt) => [
    when(`w${mt.n}`, 'slot', 'equals', '❔', 'needslot', `w${mt.n}a`),
    when(`w${mt.n}a`, 'r1', 'equals', '✅', 'dupe', `w${mt.n}b`),
    when(`w${mt.n}b`, 'slot', 'equals', String(mt.slots[0]), `w${mt.n}win`, `w${mt.n}c`),
    when(`w${mt.n}c`, 'slot', 'equals', String(mt.slots[1]), `w${mt.n}win`, 'notyours'),
    setv(`w${mt.n}win`, 'r1', 'set', '✅', `w${mt.n}form`),
    form(`w${mt.n}form`, ['Round one winners', 'Победители первого раунда'], ['team', 'slot'], `w${mt.n}msg`),
    m(`w${mt.n}msg`, [`⚔️ **Round one won!** {{team}} is through to the semi-finals.\n\nNext: ${mt.next[0]}.`, `⚔️ **Первый раунд выигран!** {{team}} проходит в полуфинал.\n\nДальше: ${mt.next[1]}.`]),
  ]),
  m('needslot', ['Draw a slot first: type your slot card code (SLOT1 to SLOT8).', 'Сначала вытяните жребий: введите код карточки (SLOT1–SLOT8).']),

  // The semi-finals
  ...SEMIS.flatMap((s) => [
    when(`sf${s.n}`, 'r1', 'equals', '✅', `sf${s.n}a`, 'locked'),
    when(`sf${s.n}a`, 'r2', 'equals', '✅', 'dupe', `sf${s.n}b`),
    when(`sf${s.n}b`, 'slot', s.half, '5', `sf${s.n}win`, 'notyours'),
    setv(`sf${s.n}win`, 'r2', 'set', '✅', `sf${s.n}form`),
    form(`sf${s.n}form`, ['Semi-final winners', 'Победители полуфиналов'], ['team', 'slot'], `sf${s.n}msg`),
    m(`sf${s.n}msg`, ['🏅 **Semi-final won!** {{team}} is in the final at 16:00 on the main field.\n\nTake a breath, check your weapons, and drink some water.', '🏅 **Полуфинал выигран!** {{team}} в финале в 16:00 на главном поле.\n\nПереведите дух, проверьте оружие и выпейте воды.']),
  ]),

  // The final
  when('fin', 'r2', 'equals', '✅', 'fin_a', 'locked'),
  when('fin_a', 'r3', 'equals', '✅', 'dupe', 'fin_win'),
  setv('fin_win', 'r3', 'set', '✅', 'fin_form'),
  form('fin_form', ['Champions', 'Чемпионы'], ['team', 'captain'], 'fin_notify'),
  notify('fin_notify', ['🏆 {{team}} won the Shield Cup! Captain {{captain}}', '🏆 {{team}} выиграла Кубок щита! Капитан {{captain}}'], 'fin_msg'),
  m('fin_msg', ["🏆 **{{team}} are the champions of the Shield Cup!**\n\nCome up for the prizes. And don't forget your 🗳 vote for the fairest team.", '🏆 **{{team}} — чемпионы Кубка щита!**\n\nПодходите за наградами. И не забудьте 🗳 проголосовать за самую честную команду.']),

  // An injury or a foul
  m('help', ['🩹 **What happened?**', '🩹 **Что случилось?**'], [
    { id: 'hurt', label: ['🩹 Someone is hurt', '🩹 Кто-то ранен'], next: 'hurt' },
    { id: 'foul', label: ['⚖️ Report a foul', '⚖️ Сообщить о нарушении'], next: 'foul' },
    { id: 'rules', label: ['📋 Rules', '📋 Правила'], next: 'rules' },
  ]),
  notify('hurt', ['🩹 {{team}} reports an INJURY! Captain {{captain}}, parent: {{parent}}', '🩹 {{team}} сообщает о ТРАВМЕ! Капитан {{captain}}, родитель: {{parent}}'], 'hurt_c'),
  setv('hurt_c', 'concern', 'set', tr('🩹 injury', '🩹 травма'), 'hurt_log'),
  form('hurt_log', ['Incident reports', 'Сообщения об инцидентах'], ['team', 'captain', 'concern'], 'hurt_msg'),
  m('hurt_msg', ['A game master has been told and is on the way. Call HOLD so everybody stops, and stay with the person who is hurt. 🧡', 'Мастеру сообщили, и он уже идёт. Крикните «СТОЯТЬ», чтобы все остановились, и оставайтесь рядом с пострадавшим. 🧡']),
  q('foul', ['What happened? Say which team and what they did.', 'Что произошло? Назовите команду и что она сделала.'], 'concern', 'text', 'foul_log'),
  form('foul_log', ['Incident reports', 'Сообщения об инцидентах'], ['team', 'captain', 'concern'], 'foul_notify'),
  notify('foul_notify', ['⚖️ Foul reported by {{team}}: {{concern}}', '⚖️ Нарушение, о котором сообщила {{team}}: {{concern}}'], 'foul_msg'),
  m('foul_msg', ['Thank you. A referee will look into it and talk to both teams. 🧡', 'Спасибо. Судья разберётся и поговорит с обеими командами. 🧡']),

  // The fair play vote
  when('vote', 'team', 'exists', '', 'vote_a', 'needreg'),
  when('vote_a', 'voted', 'exists', '', 'voted_already', 'vote_q'),
  m('voted_already', ['You already voted. Thank you! 🙂', 'Вы уже проголосовали. Спасибо! 🙂']),
  q('vote_q', ['🗳 Which other team showed the best fair play today? Type their name.', '🗳 Какая другая команда показала сегодня самую честную игру? Напишите её название.'], 'votefor', 'text', 'vote_form'),
  form('vote_form', ['Fair play votes', 'Голоса за честную игру'], ['team', 'votefor'], 'vote_set'),
  setv('vote_set', 'voted', 'set', '1', 'vote_msg'),
  m('vote_msg', ['Thanks for voting! The fair play prize goes to the team with the most votes. 🤝', 'Спасибо за голос! Приз за честную игру получит команда с наибольшим числом голосов. 🤝']),

  // For the game master
  q('gm_ask', ['Game master password:', 'Пароль ведущего:'], 'gmpass', 'text', 'gm_check'),
  when('gm_check', 'gmpass', 'equals', GM_PASSWORD, 'gm_view', 'gm_no'),
  m('gm_no', ['That is not the password.', 'Это не тот пароль.']),
  m('gm_view', [
    `🎬 **Game master**\n\n**Weapon check** (give the code when the weapons pass): ${WEAPONS_CODE}\n**Slot cards** (put in the hat): ${SLOTS.map((n) => `SLOT${n}`).join(', ')}\n**Round one** (give the card to the winners of the match):\n${MATCHES.map((mt) => `Match ${mt.n}, slots ${mt.slots.join(' and ')}, ${mt.field[0]} ${mt.time}: ${mt.code}`).join('\n')}\n**Semi-finals:** 1 (slots 1 to 4): ${SEMIS[0]!.code}, 2 (slots 5 to 8): ${SEMIS[1]!.code}\n**Final:** ${FINAL_CODE}\n\nTeams, weapon checks, results, incident reports and fair play votes are under Submissions, and every new team, injury and foul alerts you.`,
    `🎬 **Ведущий**\n\n**Проверка оружия** (назовите код, когда оружие прошло): ${WEAPONS_CODE}\n**Карточки жребия** (в шляпу): ${SLOTS.map((n) => `SLOT${n}`).join(', ')}\n**Первый раунд** (вручите карточку победителям матча):\n${MATCHES.map((mt) => `Матч ${mt.n}, жребии ${mt.slots.join(' и ')}, ${mt.field[1]} ${mt.time}: ${mt.code}`).join('\n')}\n**Полуфиналы:** 1 (жребии 1–4): ${SEMIS[0]!.code}, 2 (жребии 5–8): ${SEMIS[1]!.code}\n**Финал:** ${FINAL_CODE}\n\nКоманды, проверки оружия, результаты, сообщения об инцидентах и голоса за честную игру лежат в «Заявках», а каждая новая команда, травма и нарушение присылают вам уведомление.`,
  ]),
];

export const TOURNAMENT: Larp = {
  id: 'tournament',
  name: ['Battle tournament', 'Турнир'],
  emoji: '🛡️',
  description: [
    'A foam-weapon tournament for eight teams: registration after a safety quiz and a pledge, the weapon check, a slot draw, a knockout bracket that teams climb with codes from the referee, an injury button, foul reports and a fair play vote.',
    'Турнир на мягком оружии для восьми команд: регистрация после теста по безопасности и обещания, проверка оружия, жеребьёвка, сетка на вылет, по которой команды поднимаются с кодами от судьи, кнопка травмы, сообщения о нарушениях и голосование за честную игру.',
  ],
  appDescription: ['The countdown, the live bracket progress, the schedule, the safety rules, a weapons FAQ and the team, incident and vote forms.', 'Обратный отсчёт, живой ход сетки, расписание, правила безопасности, вопросы об оружии и формы команды, инцидентов и голосования.'],
  flow,
  app: (withChat) => ({
    version: 1,
    buttonText: tr('The tournament page', 'Страница турнира'),
    accent: '#1D4ED8',
    blocks: [
      header('Shield Cup', ['A foam-weapon team tournament', 'Командный турнир на мягком оружии']),
      { id: 'cd', type: 'countdown', label: tr('The first round starts in', 'Первый раунд начнётся через'), until: SOON(), doneText: tr("It's on! 🛡️", 'Турнир идёт! 🛡️') },
      progress('p_teams', ['Teams registered', 'Команд зарегистрировано'], 8, ['Tournament teams', 'Команды турнира']),
      progress('p_weapons', ['Weapons checked', 'Оружие проверено'], 8, ['Weapon checks', 'Проверки оружия']),
      progress('p_slots', ['Slots drawn', 'Жребиев вытянуто'], 8, ['Bracket slots', 'Жребий сетки']),
      progress('p_r1', ['Round one winners', 'Победители первого раунда'], 4, ['Round one winners', 'Победители первого раунда']),
      progress('p_r2', ['Semi-final winners', 'Победители полуфиналов'], 2, ['Semi-final winners', 'Победители полуфиналов']),
      progress('p_r3', ['The champion', 'Чемпион'], 1, ['Champions', 'Чемпионы']),
      rows('b', ['The bracket', 'Сетка'], [
        ...MATCHES.map((mt): [Pair, Pair] => [
          [`Match ${mt.n}: ${mt.field[0]} ${mt.time}`, `Матч ${mt.n}: ${mt.field[1]} ${mt.time}`],
          [`Slot ${mt.slots[0]} vs slot ${mt.slots[1]}`, `Жребий ${mt.slots[0]} против ${mt.slots[1]}`],
        ]),
        [['Semi-final 1: 14:00', 'Полуфинал 1: 14:00'], ['Winners of matches 1 and 2', 'Победители матчей 1 и 2']],
        [['Semi-final 2: 14:45', 'Полуфинал 2: 14:45'], ['Winners of matches 3 and 4', 'Победители матчей 3 и 4']],
        [['The final: 16:00', 'Финал: 16:00'], ['Winners of both semi-finals', 'Победители обоих полуфиналов']],
      ]),
      rows('s', ['Schedule', 'Расписание'], SCHEDULE),
      list('sf', ['Safety rules', 'Правила безопасности'], [
        { emoji: '🛡️', title: ['Foam or padded weapons only', 'Только мягкое оружие'] },
        { emoji: '🚫', title: ['No hits to the head or hands', 'Не бить по голове и рукам'] },
        { emoji: '✋', title: ['When you hear HOLD, freeze', 'Услышали «СТОЯТЬ» — замрите'] },
        { emoji: '🩹', title: ['Hurt? Use the injury button in the chat', 'Травма? Нажмите кнопку травмы в чате'] },
      ]),
      faq('fq', ['Good to know', 'Полезно знать'], [
        [['Can I bring my own weapon?', 'Можно принести своё оружие?'], ['Yes, if it is soft and passes the check at 09:30. A torn weapon is never allowed.', 'Да, если оно мягкое и проходит проверку в 09:30. Порванное оружие нельзя никогда.']],
        [['How do we move up the bracket?', 'Как нам продвигаться по сетке?'], ['Draw a slot card after the weapon check. When you win a match, the referee gives you its card. Type the code in the chat and your team is through.', 'После проверки оружия вытяните карточку жребия. Выиграв матч, вы получите от судьи его карточку. Введите код в чате, и ваша команда проходит дальше.']],
        [['What if someone is hurt?', 'Что делать, если кто-то ранен?'], ['Call HOLD so everybody stops, then press the injury button in the chat. A game master comes straight away.', 'Крикните «СТОЯТЬ», чтобы все остановились, и нажмите кнопку травмы в чате. Мастер придёт сразу.']],
      ]),
      appForm('f', ['Tournament teams', 'Команды турнира'], ['Register team', 'Зарегистрировать команду'], ['Team registered! See you at the check.', 'Команда зарегистрирована! До встречи на проверке.'], [
        field('team', ['Team name', 'Название команды'], 'text', true),
        field('captain', ['Captain, name and age', 'Капитан: имя и возраст'], 'text', true),
        field('size', ['Players (3 to 8)', 'Игроков (3–8)'], 'text', true),
        field('parent', PARENT_PHONE, 'phone', true),
      ]),
      appForm('ir', ['Incident reports', 'Сообщения об инцидентах'], ['Tell a game master', 'Сообщить ведущему'], ['Thank you. A game master will look into it.', 'Спасибо. Мастер разберётся.'], [
        field('team', ['Your team', 'Ваша команда'], 'text', true),
        field('concern', ['What happened?', 'Что произошло?'], 'longtext', true),
      ]),
      appForm('fp', ['Fair play votes', 'Голоса за честную игру'], ['Vote', 'Проголосовать'], ['Thanks for voting!', 'Спасибо за голос!'], [
        field('team', ['Your team', 'Ваша команда'], 'text', true),
        field('votefor', ['The fairest other team', 'Самая честная другая команда'], 'text', true),
      ]),
      ...closeButton(withChat),
    ],
  }),
};
