import type { FlowNode } from '@hob/flow';
import {
  AGE,
  BACK,
  NAME,
  PARENT_PHONE,
  SAFETY_POINTS,
  SOON,
  appForm,
  closeButton,
  faq,
  field,
  form,
  header,
  list,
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

// The Emberfall weekend: everything a LARP weekend for ages 12 to 17 needs, from signing up to the last goodbye.
//
// Before: a sign-up that checks the age, asks for the parent's details and their agreement, and logs it for the
// organisers; a packing list that each player ticks off; the schedule; the safety rules. During: a check-in code
// at the gate; two factions, the Silver Eagles and the Iron Wolves, and four missions the game master unlocks
// with a code (each faction gets its own briefing); a code found in the field completes a mission and wins
// points for the faction, shown live on a scoreboard; a help button that tells the game masters straight away, and
// a private way to report a concern. After: a goodbye code that asks for feedback.
//
// To make your own, change the dates, places, missions and codes below.

const FACTIONS = [
  { id: 'eagles', label: ['🦅 Silver Eagles', '🦅 Серебряные орлы'] as Pair, form: ['Eagles points', 'Очки орлов'] as Pair },
  { id: 'wolves', label: ['🐺 Iron Wolves', '🐺 Железные волки'] as Pair, form: ['Wolves points', 'Очки волков'] as Pair },
];

interface Mission {
  n: number;
  title: Pair;
  when: Pair;
  /** The word the game master announces to start it, and the word found in the field to finish it */
  unlock: string;
  done: string;
  points: number;
  eagles: Pair;
  wolves: Pair;
}
const MISSIONS: Mission[] = [
  {
    n: 1,
    title: ['🔥 Light the beacon', '🔥 Зажечь маяк'],
    when: ['Friday night', 'Вечер пятницы'],
    unlock: 'EMBER',
    done: 'SPARK',
    points: 1,
    eagles: ["The Eagles' scouts say the old beacon on the hill must be lit before midnight, or the valley falls dark. Find the beacon, and bring back the word carved into its stone.", 'Разведчики орлов говорят, что старый маяк на холме нужно зажечь до полуночи, иначе долина погрузится во тьму. Найдите маяк и принесите слово, вырезанное на его камне.'],
    wolves: ['The Wolves want the beacon lit first: whoever holds the light holds the hill. Find the beacon, and bring back the word carved into its stone.', 'Волки хотят зажечь маяк первыми: кто владеет светом, тот владеет холмом. Найдите маяк и принесите слово, вырезанное на его камне.'],
  },
  {
    n: 2,
    title: ['📨 The lost messenger', '📨 Пропавший гонец'],
    when: ['Saturday morning', 'Утро субботы'],
    unlock: 'RAVEN',
    done: 'SEALED',
    points: 1,
    eagles: ["A messenger carrying the Eagles' secret orders has gone missing in the woods. Find them (look for a red scarf) and bring back the word on the seal.", 'Гонец с тайными приказами орлов пропал в лесу. Найдите его (ищите красный шарф) и принесите слово с печати.'],
    wolves: ['An Eagle messenger carries orders the Wolves need to read. Find them in the woods (look for a red scarf) and bring back the word on the seal.', 'Гонец орлов везёт приказы, которые должны прочитать волки. Найдите его в лесу (ищите красный шарф) и принесите слово с печати.'],
  },
  {
    n: 3,
    title: ['🌉 Hold the bridge', '🌉 Удержать мост'],
    when: ['Saturday afternoon', 'День субботы'],
    unlock: 'BRIDGE',
    done: 'HOLD',
    points: 2,
    eagles: ['The old bridge is the only way across the river. Hold it for your faction, and bring back the word painted on the middle plank.', 'Старый мост — единственный путь через реку. Удержите его для своей фракции и принесите слово, нарисованное на средней доске.'],
    wolves: ['The old bridge is the only way across the river. Take it for the Wolves, and bring back the word painted on the middle plank.', 'Старый мост — единственный путь через реку. Захватите его для волков и принесите слово, нарисованное на средней доске.'],
  },
  {
    n: 4,
    title: ['🌅 The dawn ritual', '🌅 Ритуал рассвета'],
    when: ['Saturday night', 'Вечер субботы'],
    unlock: 'RITUAL',
    done: 'DAWN',
    points: 3,
    eagles: ['The ritual that decides the weekend begins at the old oak. Gather your faction, stay together, and bring back the word whispered by the keeper.', 'Ритуал, который решает исход игры, начинается у старого дуба. Соберите свою фракцию, держитесь вместе и принесите слово, которое прошепчет хранитель.'],
    wolves: ['The ritual that decides the weekend begins at the old oak. Gather your pack, stay together, and bring back the word whispered by the keeper.', 'Ритуал, который решает исход игры, начинается у старого дуба. Соберите свою стаю, держитесь вместе и принесите слово, которое прошепчет хранитель.'],
  },
];

const GATE_CODE = 'GATE';
const GOODBYE_CODE = 'GOODBYE';
const GM_PASSWORD = 'emberfall';
const PACKING: Pair[] = [
  ['Costume and props (soft and padded only)', 'Костюм и реквизит (только мягкий)'],
  ['Water bottle and snacks', 'Бутылка воды и перекус'],
  ['Warm clothes and a rain jacket', 'Тёплая одежда и дождевик'],
  ['Sleeping bag and a mat', 'Спальник и коврик'],
  ['Toiletries and a towel', 'Умывальные принадлежности и полотенце'],
  ['Any medicines you take', 'Лекарства, которые вы принимаете'],
  ['The signed permission note', 'Подписанное разрешение'],
  ['A torch and spare batteries', 'Фонарик и запасные батарейки'],
];

const statusVar = (n: number) => `m${n}s`;

const SCHEDULE: [Pair, Pair][] = [
  [['Fri 18:00', 'Пт 18:00'], ['Arrival, check-in and the opening campfire', 'Приезд, регистрация и вечерний костёр']],
  [['Fri 20:00', 'Пт 20:00'], ['Mission 1: light the beacon', 'Миссия 1: зажечь маяк']],
  [['Sat 10:00', 'Сб 10:00'], ['Breakfast and the morning briefing', 'Завтрак и утренний брифинг']],
  [['Sat 11:00', 'Сб 11:00'], ['Mission 2: the lost messenger', 'Миссия 2: пропавший гонец']],
  [['Sat 15:00', 'Сб 15:00'], ['Mission 3: hold the bridge', 'Миссия 3: удержать мост']],
  [['Sat 19:00', 'Сб 19:00'], ['Mission 4: the dawn ritual', 'Миссия 4: ритуал рассвета']],
  [['Sat 21:00', 'Сб 21:00'], ['The great battle', 'Великая битва']],
  [['Sun 11:00', 'Вс 11:00'], ['Closing ceremony and goodbyes', 'Закрытие и прощание']],
];
const SCHEDULE_TEXT: Pair = [SCHEDULE.map(([a, b]) => `${a[0]}  ${b[0]}`).join('\n'), SCHEDULE.map(([a, b]) => `${a[1]}  ${b[1]}`).join('\n')];

const flow: FlowNode[] = [
  start('/start', ['Open the Emberfall weekend', 'Открыть уик-энд «Эмберфолл»'], 'boot'),
  start('/card', ['My player card', 'Моя карточка игрока'], 'card', 'card_cmd'),
  start('/missions', ['My missions', 'Мои миссии'], 'missions', 'missions_cmd'),
  start('/code', ['Enter a code', 'Ввести код'], 'code', 'code_cmd'),
  start('/help', ['I need help', 'Мне нужна помощь'], 'help', 'help_cmd'),
  start('/gm', ['Game master tools', 'Для ведущего'], 'gm_ask', 'gm_cmd'),

  when('boot', 'registered', 'exists', '', 'back', 'intro'),
  m('back', ['Welcome back, **{{character}}**! {{factionlabel}}', 'С возвращением, **{{character}}**! {{factionlabel}}'], undefined, 'hud'),
  m('intro', ['🏕️ **The Emberfall Weekend**\n\nA fantasy LARP for ages 12 to 17. Friday 18:00 to Sunday 11:00. Two factions, four missions, one great battle.\n\nHere you sign up, tick off your packing list, check in at the gate, and take your missions.', '🏕️ **Уик-энд «Эмберфолл»**\n\nФэнтезийная ролёвка для 12–17 лет. С пятницы 18:00 до воскресенья 11:00. Две фракции, четыре миссии, одна великая битва.\n\nЗдесь вы запишетесь, отметите вещи из списка, зарегистрируетесь у ворот и получите миссии.'], [
    { id: 'join', label: ['✍️ Sign up', '✍️ Записаться'], next: 'reg_name' },
    { id: 'when', label: ['🗓 Schedule', '🗓 Расписание'], next: 'schedule' },
    { id: 'rules', label: ['🛡 Safety rules', '🛡 Правила безопасности'], next: 'rules' },
    { id: 'app', label: ['📱 The event page', '📱 Страница события'], app: true },
  ]),
  m('schedule', SCHEDULE_TEXT, BACK('intro')),
  m('rules', SAFETY_POINTS, BACK('intro')),

  // Signing up: the age is checked, the parent is asked, and so is their agreement
  q('reg_name', ['Your name?', 'Ваше имя?'], 'name', 'text', 'reg_age'),
  q('reg_age', ['How old are you?', 'Сколько вам лет?'], 'age', 'number', 'age_young'),
  when('age_young', 'age', 'lt', '12', 'too_young', 'age_old'),
  when('age_old', 'age', 'gt', '17', 'too_old', 'reg_char'),
  m('too_young', ['This weekend is for ages 12 to 17. Ask the organisers about a day for younger players.', 'Этот уик-энд для 12–17 лет. Спросите организаторов о дне для младших игроков.']),
  m('too_old', ['This weekend is for ages 12 to 17. If you would like to help as a game master, ask the organisers!', 'Этот уик-энд для 12–17 лет. Если хотите помогать как ведущий, спросите организаторов!']),
  q('reg_char', ["What is your character's name?", 'Как зовут вашего персонажа?'], 'character', 'text', 'pick_faction'),
  m('pick_faction', ['Choose your faction. Each has its own briefings and its own score:\n\n🦅 **Silver Eagles**: scouts and guardians of the valley\n🐺 **Iron Wolves**: raiders and hunters of the hills', 'Выберите фракцию. У каждой свои брифинги и свой счёт:\n\n🦅 **Серебряные орлы**: разведчики и стражи долины\n🐺 **Железные волки**: налётчики и охотники холмов'], FACTIONS.map((f) => ({ id: f.id, label: f.label, next: `fac_${f.id}` }))),
  ...FACTIONS.flatMap((f) => [setv(`fac_${f.id}`, 'faction', 'set', tr(f.id, f.id), `facl_${f.id}`), setv(`facl_${f.id}`, 'factionlabel', 'set', '{{last_choice}}', 'reg_medical')]),
  q('reg_medical', ['Any allergies, medicines or health notes we should know about? Type none if there are none.', 'Есть ли аллергии, лекарства или особенности здоровья, о которых нужно знать? Если нет, напишите «нет».'], 'medical', 'text', 'reg_guardian'),
  q('reg_guardian', ["Your parent or guardian's name?", 'Как зовут вашего родителя или опекуна?'], 'guardian', 'text', 'reg_phone'),
  q('reg_phone', ['Their phone number? We only call it if we need to.', 'Их номер телефона? Мы звоним только в случае необходимости.'], 'parent', 'phone', 'consent'),
  m('consent', ['📋 **Parent permission**\n\nYour parent or guardian must sign the permission note, and you bring it on Friday. By pressing Confirm you say they know about the weekend, the place, the dates and the safety rules.', '📋 **Разрешение родителей**\n\nВаши родители или опекун должны подписать разрешение, а вы приносите его в пятницу. Нажимая «Подтверждаю», вы говорите, что они знают об уик-энде, месте, датах и правилах безопасности.'], [
    { id: 'yes', label: ['✅ Confirm', '✅ Подтверждаю'], next: 'reg_form' },
    { id: 'no', label: ['⏳ Not yet', '⏳ Пока нет'], next: 'consent_no' },
  ]),
  m('consent_no', ['No problem. Ask them, and send /start to carry on. Your place is not held until you confirm.', 'Ничего страшного. Спросите их и отправьте /start, чтобы продолжить. Место не закрепляется, пока вы не подтвердите.']),
  form('reg_form', ['LARP sign-ups', 'Записи на игру'], ['name', 'age', 'character', 'factionlabel', 'medical', 'guardian', 'parent'], 'reg_notify'),
  notify('reg_notify', ['New sign-up: {{name}} ({{age}}) as {{character}}, {{factionlabel}}. Health: {{medical}}. Parent: {{guardian}} {{parent}}', 'Новая запись: {{name}} ({{age}}), персонаж {{character}}, {{factionlabel}}. Здоровье: {{medical}}. Родитель: {{guardian}} {{parent}}'], 'init1'),
  setv('init1', 'registered', 'set', '1', 'init2'),
  setv('init2', 'mypts', 'set', '0', 'init3'),
  setv('init3', 'checkstatus', 'set', '⬜', `init_m${MISSIONS[0]!.n}`),
  ...MISSIONS.map((mi, i) => setv(`init_m${mi.n}`, statusVar(mi.n), 'set', '⬜', i + 1 < MISSIONS.length ? `init_m${MISSIONS[i + 1]!.n}` : 'reg_done')),
  m('reg_done', ["You're in, **{{character}}**! 🗡️\n\nNext: tick off your packing list, and remember the signed permission note. On Friday, type the code at the gate to check in. The buttons under your keyboard are always here.", 'Вы в игре, **{{character}}**! 🗡️\n\nДальше: отметьте вещи в списке и не забудьте подписанное разрешение. В пятницу введите код у ворот, чтобы зарегистрироваться. Кнопки под клавиатурой всегда с вами.'], undefined, 'hud'),
  // The phone's keyboard buttons
  m('hud', ['What do you need?', 'Что вам нужно?'], [
    { id: 'card', label: ['🎭 My card', '🎭 Моя карточка'], next: 'card' },
    { id: 'missions', label: ['🎯 Missions', '🎯 Миссии'], next: 'missions' },
    { id: 'code', label: ['🔑 Enter a code', '🔑 Ввести код'], next: 'code' },
    { id: 'pack', label: ['🎒 Packing list', '🎒 Список вещей'], next: 'pack' },
    { id: 'help', label: ['🆘 Help', '🆘 Помощь'], next: 'help' },
  ], undefined, { keyboard: true }),

  m('card', ['🎭 **{{character}}** ({{name}}, {{age}})\n{{factionlabel}}\n📍 Checked in: {{checkstatus}}\n🎯 Missions: {{m1s}} {{m2s}} {{m3s}} {{m4s}}\n⭐ Points you won for your faction: {{mypts}}', '🎭 **{{character}}** ({{name}}, {{age}})\n{{factionlabel}}\n📍 Регистрация: {{checkstatus}}\n🎯 Миссии: {{m1s}} {{m2s}} {{m3s}} {{m4s}}\n⭐ Очков, которые вы принесли фракции: {{mypts}}']),
  m('missions', ["🎯 **Missions** {{m1s}} {{m2s}} {{m3s}} {{m4s}}\n\n1. 🔥 Light the beacon: Friday night\n2. 📨 The lost messenger: Saturday morning\n3. 🌉 Hold the bridge: Saturday afternoon\n4. 🌅 The dawn ritual: Saturday night\n\nThe game master calls the word that starts each mission. Type it with 🔑 Enter a code, read your faction's briefing, and find the word that finishes it.\n⬜ not started · 🟡 under way · ✅ done", '🎯 **Миссии** {{m1s}} {{m2s}} {{m3s}} {{m4s}}\n\n1. 🔥 Зажечь маяк: вечер пятницы\n2. 📨 Пропавший гонец: утро субботы\n3. 🌉 Удержать мост: день субботы\n4. 🌅 Ритуал рассвета: вечер субботы\n\nВедущий называет слово, которое начинает каждую миссию. Введите его через 🔑 Ввести код, прочитайте брифинг своей фракции и найдите слово, которое её завершает.\n⬜ не начата · 🟡 в процессе · ✅ выполнена']),

  // The packing list: filled in once, then ticked off
  when('pack', 'packed', 'exists', '', 'pack_show', 'pack_0'),
  ...PACKING.map((item, i): FlowNode => ({ id: `pack_${i}`, type: 'listAdd', list: tr('Packing list', 'Packing list'), text: t(item), next: i + 1 < PACKING.length ? `pack_${i + 1}` : 'pack_set' })),
  setv('pack_set', 'packed', 'set', '1', 'pack_show'),
  listShow('pack_show', ['Packing list', 'Packing list'], ['🎒 Your packing list. Tick things off as you pack them.', '🎒 Ваш список вещей. Отмечайте то, что уже собрали.'], ['Nothing on the list.', 'Список пуст.']),

  // Codes: the gate, the missions, and the goodbye
  q('code', ['Type the code:', 'Введите код:'], 'code', 'text', 'reg_chk'),
  when('reg_chk', 'registered', 'exists', '', 'k0', 'needreg'),
  m('needreg', ['Sign up first: send /start.', 'Сначала запишитесь: отправьте /start.']),
  ...[
    { word: GATE_CODE, to: 'gate' },
    ...MISSIONS.map((mi) => ({ word: mi.unlock, to: `u${mi.n}` })),
    ...MISSIONS.map((mi) => ({ word: mi.done, to: `d${mi.n}` })),
    { word: GOODBYE_CODE, to: 'fb' },
  ].map((entry, i, all) => when(`k${i}`, 'code', 'equals', entry.word, entry.to, i + 1 < all.length ? `k${i + 1}` : 'nocode')),
  m('nocode', ["That code doesn't exist. Check the spelling and try again.", 'Такого кода нет. Проверьте написание и попробуйте снова.']),
  m('dupe', ['You already used that code. 🙂', 'Этот код вы уже вводили. 🙂']),

  // The gate
  when('gate', 'checked', 'exists', '', 'dupe', 'gate1'),
  setv('gate1', 'checked', 'set', '1', 'gate2'),
  setv('gate2', 'checkstatus', 'set', '✅', 'gate_form'),
  form('gate_form', ['Check-ins', 'Регистрации на входе'], ['name', 'factionlabel'], 'gate_msg'),
  m('gate_msg', ['🏕️ **Welcome to Emberfall, {{character}}!**\n\nYou are checked in for {{factionlabel}}. Find your faction at the campfire. Remember: soft props only, stay in the play area, and say STOP if you ever need to.', '🏕️ **Добро пожаловать в «Эмберфолл», {{character}}!**\n\nВы зарегистрированы за {{factionlabel}}. Найдите свою фракцию у костра. Помните: только мягкий реквизит, не выходите за пределы площадки и скажите «СТОП», если понадобится.']),

  // The missions: a word to start (a briefing for your faction), a word to finish (points for your faction)
  ...MISSIONS.flatMap((mi) => [
    when(`u${mi.n}`, `m${mi.n}u`, 'exists', '', 'dupe', `u${mi.n}a`),
    setv(`u${mi.n}a`, `m${mi.n}u`, 'set', '1', `u${mi.n}b`),
    setv(`u${mi.n}b`, statusVar(mi.n), 'set', '🟡', `u${mi.n}c`),
    when(`u${mi.n}c`, 'faction', 'equals', 'eagles', `b${mi.n}e`, `b${mi.n}w`),
    m(`b${mi.n}e`, [`${mi.title[0]}\n\n${mi.eagles[0]}`, `${mi.title[1]}\n\n${mi.eagles[1]}`]),
    m(`b${mi.n}w`, [`${mi.title[0]}\n\n${mi.wolves[0]}`, `${mi.title[1]}\n\n${mi.wolves[1]}`]),
    when(`d${mi.n}`, `m${mi.n}u`, 'exists', '', `d${mi.n}a`, 'locked'),
    when(`d${mi.n}a`, `m${mi.n}d`, 'exists', '', 'dupe', `d${mi.n}b`),
    setv(`d${mi.n}b`, `m${mi.n}d`, 'set', '1', `d${mi.n}c`),
    setv(`d${mi.n}c`, statusVar(mi.n), 'set', '✅', `d${mi.n}d`),
    setv(`d${mi.n}d`, 'mp', 'set', String(mi.points), `d${mi.n}e`),
    setv(`d${mi.n}e`, 'mtitle', 'set', t(mi.title), 'award'),
  ]),
  m('locked', ['That mission has not started for you. The game master announces the word that starts it.', 'Эта миссия для вас ещё не началась. Слово, которое её начинает, объявляет ведущий.']),
  setv('award', 'mypts', 'add', '{{mp}}', 'award_gain'),
  setv('award_gain', 'gain', 'set', '{{mp}}', 'award_loop'),
  when('award_loop', 'gain', 'gt', '0', 'award_pick', 'award_done'),
  when('award_pick', 'faction', 'equals', 'eagles', 'af_eagles', 'af_wolves'),
  ...FACTIONS.map((f) => form(`af_${f.id}`, f.form, ['name', 'character'], 'award_dec')),
  setv('award_dec', 'gain', 'subtract', '1', 'award_loop'),
  m('award_done', ['🎯 **Mission complete: {{mtitle}}**\n+{{mp}} points for {{factionlabel}}! ⭐ You have won {{mypts}} for your faction so far.', '🎯 **Миссия выполнена: {{mtitle}}**\n+{{mp}} очков для {{factionlabel}}! ⭐ Всего вы принесли фракции: {{mypts}}.']),

  // Help: an alert to the game masters, or a private report
  m('help', ['🆘 **Do you need help?**', '🆘 **Вам нужна помощь?**'], [
    { id: 'sos', label: ['🚨 I need a game master now', '🚨 Мне срочно нужен ведущий'], next: 'sos' },
    { id: 'report', label: ['💬 Tell a game master privately', '💬 Сообщить ведущему лично'], next: 'report' },
    { id: 'rules', label: ['🛡 Safety rules', '🛡 Правила безопасности'], next: 'rules' },
  ]),
  notify('sos', ['🚨 {{name}} ({{character}}) needs a game master NOW. Parent: {{guardian}} {{parent}}', '🚨 {{name}} ({{character}}) срочно нужен ведущий. Родитель: {{guardian}} {{parent}}'], 'sos_form'),
  setv('sos_form', 'concern', 'set', '🚨', 'sos_log'),
  form('sos_log', ['Safety reports', 'Сообщения о безопасности'], ['name', 'character', 'concern'], 'sos_msg'),
  m('sos_msg', ['A game master has been told and is on the way. Stay where you are, and stay with someone you trust. 🧡', 'Ведущему сообщили, и он уже идёт. Оставайтесь на месте и рядом с тем, кому доверяете. 🧡']),
  q('report', ['What happened, or what worries you? Only the game masters read this, and they will talk to you privately.', 'Что произошло или что вас беспокоит? Это читают только ведущие, и они поговорят с вами лично.'], 'concern', 'text', 'report_log'),
  form('report_log', ['Safety reports', 'Сообщения о безопасности'], ['name', 'character', 'concern'], 'report_notify'),
  notify('report_notify', ['⚠️ Safety report from {{name}} ({{character}}): {{concern}}', '⚠️ Сообщение о безопасности от {{name}} ({{character}}): {{concern}}'], 'report_msg'),
  m('report_msg', ['Thank you for telling us. A game master will find you soon. 🧡', 'Спасибо, что рассказали. Ведущий скоро вас найдёт. 🧡']),

  // After the weekend
  m('fb', ['Thank you for playing, **{{character}}**! How was the weekend?', 'Спасибо за игру, **{{character}}**! Как вам уик-энд?'], [1, 2, 3, 4, 5].map((n) => ({ id: `s${n}`, label: ['⭐'.repeat(n), '⭐'.repeat(n)] as Pair, next: 'fb_rate' }))),
  setv('fb_rate', 'rating', 'set', '{{last_choice}}', 'fb_fav'),
  q('fb_fav', ['What was your favourite moment?', 'Какой момент вам понравился больше всего?'], 'fav', 'text', 'fb_form'),
  form('fb_form', ['Weekend feedback', 'Отзывы об уик-энде'], ['name', 'character', 'rating', 'fav'], 'fb_done'),
  m('fb_done', ['See you at the next one! 🏕️', 'До встречи на следующем! 🏕️']),

  // For the game master
  q('gm_ask', ['Game master password:', 'Пароль ведущего:'], 'gmpass', 'text', 'gm_check'),
  when('gm_check', 'gmpass', 'equals', GM_PASSWORD, 'gm_view', 'gm_no'),
  m('gm_no', ['That is not the password.', 'Это не тот пароль.']),
  m('gm_view', [
    `🎬 **Game master**\n\n**Gate code** (on a sign at the gate): ${GATE_CODE}\n**Missions** (say the first word aloud at the time; hide the second in the field):\n${MISSIONS.map((mi) => `${mi.n}. ${mi.title[0]}: ${mi.unlock} → ${mi.done} (${mi.points} point${mi.points > 1 ? 's' : ''})`).join('\n')}\n**Goodbye code** (Sunday, asks for feedback): ${GOODBYE_CODE}\n\nSign-ups, check-ins, safety reports and feedback are under Submissions, and every sign-up and help request alerts you.`,
    `🎬 **Ведущий**\n\n**Код у ворот** (на табличке): ${GATE_CODE}\n**Миссии** (первое слово произнесите вслух в нужное время, второе спрячьте на площадке):\n${MISSIONS.map((mi) => `${mi.n}. ${mi.title[1]}: ${mi.unlock} → ${mi.done} (очков: ${mi.points})`).join('\n')}\n**Код прощания** (воскресенье, просит отзыв): ${GOODBYE_CODE}\n\nЗаписи, регистрации, сообщения о безопасности и отзывы лежат в «Заявках», а каждая запись и просьба о помощи присылает вам уведомление.`,
  ]),
];

export const LARP_WEEKEND: Larp = {
  id: 'larp_weekend',
  name: ['LARP weekend', 'Ролевой уик-энд'],
  emoji: '🏕️',
  description: [
    'A whole weekend event for ages 12 to 17: sign-up with parent permission, a packing list to tick off, check-in at the gate, two factions with four missions unlocked by codes, a live scoreboard, a help button that alerts the game masters, and feedback at the end.',
    'Целый игровой уик-энд для 12–17 лет: запись с разрешением родителей, список вещей, регистрация у ворот, две фракции с четырьмя миссиями, которые открываются кодами, живая таблица очков, кнопка помощи, которая сразу оповещает ведущих, и отзывы в конце.',
  ],
  appDescription: ['The countdown, the schedule, the missions, the live faction scoreboard, your packing list, safety and the sign-up and report forms.', 'Обратный отсчёт, расписание, миссии, живая таблица очков фракций, ваш список вещей, безопасность и формы записи и сообщений.'],
  flow,
  app: (withChat) => ({
    version: 1,
    buttonText: tr('The event page', 'Страница события'),
    accent: '#7C3AED',
    blocks: [
      header('Emberfall Weekend', ['A fantasy LARP for ages 12–17', 'Фэнтезийная ролёвка для 12–17 лет']),
      { id: 'cd', type: 'countdown', label: tr('The gates open in', 'Врата откроются через'), until: SOON(), doneText: tr("It's happening now! ⚔️", 'Игра уже идёт! ⚔️') },
      progress('ci', ['Players checked in', 'Игроков зарегистрировано у ворот'], 40, ['Check-ins', 'Регистрации на входе']),
      ...FACTIONS.map((f) => progress(`pt_${f.id}`, [`${f.label[0]}: points`, `${f.label[1]}: очки`], 40, f.form)),
      rows('s', ['Schedule', 'Расписание'], SCHEDULE),
      list('ms', ['The missions', 'Миссии'], MISSIONS.map((mi) => ({ emoji: mi.title[0].split(' ')[0]!, title: [mi.title[0].replace(/^\S+\s/, ''), mi.title[1].replace(/^\S+\s/, '')] as Pair, text: [`${mi.when[0]}. ${mi.points} point${mi.points > 1 ? 's' : ''} for your faction`, `${mi.when[1]}. Очков для вашей фракции: ${mi.points}`] as Pair }))),
      { id: 'pk', type: 'mylist', title: tr('Your packing list', 'Ваш список вещей'), list: 'Packing list', placeholder: tr('Add something to pack…', 'Добавьте, что взять…') },
      list('safe', ['Safety first', 'Безопасность прежде всего'], [
        { emoji: '🛑', title: ['Say STOP and the game freezes', 'Скажите «СТОП», и игра замирает'] },
        { emoji: '🛡️', title: ['Soft props only', 'Только мягкий реквизит'] },
        { emoji: '🤝', title: ['Be kind, in and out of character', 'Будьте добры, в игре и вне её'] },
        { emoji: '🆘', title: ['Need help? Use the Help button in the chat', 'Нужна помощь? Нажмите «Помощь» в чате'] },
      ]),
      faq('fq', ['Good to know', 'Полезно знать'], [
        [['Who can come?', 'Кто может прийти?'], ['Players aged 12 to 17, with a signed permission note from a parent or guardian.', 'Игроки 12–17 лет с подписанным разрешением родителя или опекуна.']],
        [['How do missions work?', 'Как работают миссии?'], ["A game master calls a word to start a mission. You read your faction's briefing, find the word that finishes it, and type it in the chat to win points.", 'Ведущий называет слово, которое начинает миссию. Вы читаете брифинг своей фракции, находите слово, которое её завершает, и вводите его в чате, чтобы получить очки.']],
        [['What if I feel unwell or unsafe?', 'Что делать, если мне нехорошо или небезопасно?'], ['Press Help in the chat to alert a game master at once, or tell any adult in a game master badge.', 'Нажмите «Помощь» в чате, чтобы сразу оповестить ведущего, или скажите любому взрослому со значком ведущего.']],
      ]),
      appForm('f', ['LARP sign-ups', 'Записи на игру'], ['Sign up', 'Записаться'], ['Thanks! A game master will confirm.', 'Спасибо! Ведущий подтвердит.'], [
        field('name', NAME, 'text', true),
        field('age', AGE, 'text', true),
        field('character', ['Your character', 'Ваш персонаж'], 'text'),
        field('parent', PARENT_PHONE, 'phone', true),
      ]),
      appForm('sr', ['Safety reports', 'Сообщения о безопасности'], ['Tell a game master', 'Сообщить ведущему'], ['Thank you. A game master will talk to you privately.', 'Спасибо. Ведущий поговорит с вами лично.'], [field('name', NAME, 'text', true), field('concern', ['What happened?', 'Что произошло?'], 'longtext', true)]),
      appForm('fbk', ['Weekend feedback', 'Отзывы об уик-энде'], ['Send feedback', 'Отправить отзыв'], ['Thank you!', 'Спасибо!'], [field('name', NAME, 'text'), field('fav', ['Your favourite moment', 'Ваш любимый момент'], 'longtext', true)]),
      ...closeButton(withChat),
    ],
  }),
};
