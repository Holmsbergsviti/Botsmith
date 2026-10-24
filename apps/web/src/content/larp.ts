import type { FlowNode, MiniApp } from '@hob/flow';

// Templates for teenage LARPers and game masters: running a live-action game, a character sheet, dice, a
// treasure hunt, a murder mystery... Each is a chat bot and a Mini App made to go together (a bundle), written
// once in English and Russian with `tr`, which also builds the Russian list the site reads (LARP_RU).
//
// They use the game blocks (Roll dice, Set a value). Games for young people, so they ask for a parent or
// guardian's contact when someone signs up for a real-world event, and the rules always start with safety.
//
// This file imports nothing from the rest of the site, so the template lists can import it without a cycle.

export const LARP_RU: Record<string, string> = {};
/** An English text and its Russian: remembers the pair and returns the English. The same English may not be given two Russians. */
const tr = (en: string, ru: string): string => {
  const known = LARP_RU[en];
  if (known !== undefined && known !== ru) throw new Error(`"${en}" has two translations: "${known}" and "${ru}"`);
  LARP_RU[en] = ru;
  return en;
};
type Pair = readonly [en: string, ru: string];
const t = ([en, ru]: Pair): string => tr(en, ru);

export const LARP_CATEGORY = tr('Games & LARP', 'Игры и ролёвки');

// ---- Small builders, so each template reads like its script ----

interface Btn {
  id: string;
  label: Pair;
  next?: string;
  /** Opens the bot's Mini App */
  app?: boolean;
}
const m = (id: string, text: Pair, buttons?: Btn[], next?: string): FlowNode => ({
  id,
  type: 'message',
  text: t(text),
  ...(buttons ? { buttons: buttons.map((b) => (b.app ? { id: b.id, label: t(b.label), openOwnApp: true } : { id: b.id, label: t(b.label), next: b.next })) } : null),
  ...(next ? { next } : null),
});
const q = (id: string, text: Pair, variable: string, inputType: 'text' | 'number' | 'phone', next: string): FlowNode => ({ id, type: 'question', text: t(text), variable, inputType, next });
const start = (trigger: string, description: Pair, next: string, id = 'start'): FlowNode => ({ id, type: 'start', trigger, description: t(description), next });
const dice = (id: string, count: number, sides: number, variable: string, text: Pair, next?: string, bonus?: number): FlowNode => ({
  id,
  type: 'dice',
  count,
  sides,
  variable,
  text: t(text),
  ...(bonus ? { bonus } : null),
  ...(next ? { next } : null),
});
const setv = (id: string, variable: string, mode: 'set' | 'add' | 'subtract', value: string, next?: string, text?: Pair, limits: { min?: number; max?: number } = {}): FlowNode => ({
  id,
  type: 'setvar',
  variable,
  mode,
  value,
  ...limits,
  ...(text ? { text: t(text) } : null),
  ...(next ? { next } : null),
});
const form = (id: string, formName: Pair, fields: string[], next: string): FlowNode => ({ id, type: 'form', formName: t(formName), fields, next });
const notify = (id: string, text: Pair, next: string): FlowNode => ({ id, type: 'notify', text: t(text), next });
const when = (id: string, variable: string, operator: 'equals' | 'gt' | 'lt' | 'contains' | 'exists', value: string, yes: string, no: string): FlowNode => ({ id, type: 'condition', variable, operator, value, next: yes, elseNext: no });
const BACK = (to: string, id = 'back'): Btn[] => [{ id, label: ['⬅️ Back to the menu', '⬅️ Назад в меню'], next: to }];

const back: Pair = ['Back to the chat', 'Вернуться в чат'];
const closeButton = (withChat: boolean) => (withChat ? [{ id: 'back', type: 'button' as const, label: t(back), action: 'close' as const }] : []);
const SOON = () => new Date(Date.now() + 30 * 86_400_000).toISOString();

const header = (title: string, subtitle: Pair) => ({ id: 'h', type: 'header' as const, title: tr(title, title), subtitle: t(subtitle) });
const list = (id: string, title: Pair, items: { emoji: string; title: Pair; text?: Pair }[]) => ({
  id,
  type: 'list' as const,
  title: t(title),
  items: items.map((i) => ({ emoji: i.emoji, title: t(i.title), ...(i.text ? { text: t(i.text) } : null) })),
});
const rows = (id: string, title: Pair, entries: [Pair, Pair][]) => ({ id, type: 'rows' as const, title: t(title), rows: entries.map(([label, value]) => ({ label: t(label), value: t(value) })) });
const field = (name: string, label: Pair, type: 'text' | 'phone' | 'longtext', required = false) => ({ name, label: t(label), type, ...(required ? { required } : null) });
const appForm = (id: string, formName: Pair, submit: Pair, success: Pair, fields: ReturnType<typeof field>[]) => ({
  id,
  type: 'form' as const,
  formName: t(formName),
  submitLabel: t(submit),
  successText: t(success),
  fields,
});
const text = (id: string, p: Pair) => ({ id, type: 'text' as const, text: t(p) });
const faq = (id: string, title: Pair, items: [Pair, Pair][]) => ({ id, type: 'faq' as const, title: t(title), items: items.map(([a, b]) => ({ q: t(a), a: t(b) })) });
const contact = (extra: { email?: string; address?: Pair; hours?: Pair } = {}) => ({
  id: 'c',
  type: 'contact' as const,
  ...(extra.email ? { email: extra.email } : null),
  ...(extra.address ? { address: t(extra.address) } : null),
  ...(extra.hours ? { hours: t(extra.hours) } : null),
});

const NAME: Pair = ['Your name', 'Ваше имя'];
const AGE: Pair = ['Your age', 'Ваш возраст'];
const PARENT_PHONE: Pair = ["Parent or guardian's phone", 'Телефон родителя или опекуна'];

interface Larp {
  id: string;
  name: Pair;
  emoji: string;
  description: Pair;
  appDescription: Pair;
  flow: FlowNode[];
  /** The Mini App; `withChat` adds the way back to the chat */
  app: (withChat: boolean) => MiniApp;
}

const SAFETY_POINTS: Pair = [
  '• Only soft, padded props. No real weapons, ever.\n• Say STOP and the game freezes at once.\n• Be kind: no bullying, in or out of character.\n• Stay with your group and tell a game master if you leave.\n• You can step out of the game any time. That is always okay.',
  '• Только мягкие реквизитные предметы. Никакого настоящего оружия.\n• Скажите «СТОП», и игра сразу замирает.\n• Будьте добры друг к другу: никакой травли, ни в игре, ни вне её.\n• Держитесь своей группы и скажите мастеру, если уходите.\n• Выйти из игры можно в любой момент. Это всегда нормально.',
];

const LARPS: Larp[] = [];

// ---- 1. A LARP weekend ----

LARPS.push({
  id: 'larp_weekend',
  name: ['LARP weekend sign-up', 'Запись на ролевой уик-энд'],
  emoji: '🏕️',
  description: ['Sign-ups with a parent contact, the schedule, what to bring and the safety rules, in the chat and in an app.', 'Запись с контактом родителя, расписание, что взять с собой и правила безопасности, в чате и в приложении.'],
  appDescription: ['A countdown, the schedule, what to bring, the safety rules and a sign-up form with a parent contact.', 'Обратный отсчёт, расписание, что взять с собой, правила безопасности и форма записи с контактом родителя.'],
  flow: [
    start('/start', ['Open the menu', 'Открыть меню'], 'home'),
    m('home', ['Hi {{first_name}}! 🏕️ The Emberfall weekend is coming. What do you need?', 'Привет, {{first_name}}! 🏕️ Скоро уик-энд «Эмберфолл». Что вам нужно?'], [
      { id: 'app', label: ['📱 Open the event page', '📱 Открыть страницу события'], app: true },
      { id: 'join', label: ['✍️ Sign up', '✍️ Записаться'], next: 'name' },
      { id: 'when', label: ['🗓 Schedule', '🗓 Расписание'], next: 'schedule' },
      { id: 'bring', label: ['🎒 What to bring', '🎒 Что взять с собой'], next: 'bring' },
      { id: 'rules', label: ['🛡 Safety rules', '🛡 Правила безопасности'], next: 'rules' },
    ]),
    m('schedule', ['Friday 18:00 Arrival and character check-in\nSaturday 10:00 Opening story\nSaturday 14:00 Quest rounds\nSaturday 20:00 The great battle\nSunday 12:00 Closing ceremony', 'Пятница 18:00 Приезд и регистрация персонажей\nСуббота 10:00 Открытие и вступительная история\nСуббота 14:00 Раунды квестов\nСуббота 20:00 Великая битва\nВоскресенье 12:00 Закрытие'], BACK('home')),
    m('bring', ['• Your costume and props (soft and padded only)\n• A water bottle and snacks\n• Warm clothes and a rain jacket\n• A sleeping bag if you stay overnight\n• The signed permission note from a parent', '• Костюм и реквизит (только мягкий)\n• Бутылка воды и перекус\n• Тёплая одежда и дождевик\n• Спальник, если остаётесь на ночь\n• Подписанное разрешение от родителей'], BACK('home')),
    m('rules', SAFETY_POINTS, BACK('home')),
    q('name', ['Your name?', 'Ваше имя?'], 'name', 'text', 'age'),
    q('age', ['How old are you?', 'Сколько вам лет?'], 'age', 'number', 'character'),
    q('character', ["What is your character's name? You can change it later.", 'Как зовут вашего персонажа? Потом его можно изменить.'], 'character', 'text', 'parent'),
    q('parent', ["A parent or guardian's phone number? We only call it if we need to.", 'Телефон родителя или опекуна? Мы звоним только в случае необходимости.'], 'parent', 'phone', 'save'),
    form('save', ['LARP sign-ups', 'Записи на игру'], ['name', 'age', 'character', 'parent'], 'notify'),
    notify('notify', ['New sign-up: {{name}} ({{age}}) as {{character}}', 'Новая запись: {{name}} ({{age}}), персонаж {{character}}'], 'done'),
    m('done', ["You're in, {{character}}! 🗡️ See you at Emberfall. Bring the signed permission note.", 'Вы в игре, {{character}}! 🗡️ До встречи на «Эмберфолле». Возьмите подписанное разрешение.']),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Join the weekend', 'Записаться на игру'),
    accent: '#7C3AED',
    blocks: [
      header('Emberfall Weekend', ['A fantasy LARP for ages 12–17', 'Фэнтезийная ролёвка для 12–17 лет']),
      { id: 'cd', type: 'countdown', label: tr('The gates open in', 'Врата откроются через'), until: SOON(), doneText: tr("It's happening now! ⚔️", 'Игра уже идёт! ⚔️') },
      rows('s', ['Schedule', 'Расписание'], [
        [['Fri 18:00', 'Пт 18:00'], ['Arrival and check-in', 'Приезд и регистрация']],
        [['Sat 10:00', 'Сб 10:00'], ['Opening story', 'Вступительная история']],
        [['Sat 14:00', 'Сб 14:00'], ['Quest rounds', 'Раунды квестов']],
        [['Sat 20:00', 'Сб 20:00'], ['The great battle', 'Великая битва']],
        [['Sun 12:00', 'Вс 12:00'], ['Closing ceremony', 'Закрытие']],
      ]),
      list('b', ['What to bring', 'Что взять с собой'], [
        { emoji: '🧙', title: ['Costume and props', 'Костюм и реквизит'], text: ['Soft and padded only', 'Только мягкий'] },
        { emoji: '💧', title: ['Water and snacks', 'Вода и перекус'] },
        { emoji: '🧥', title: ['Warm clothes and a rain jacket', 'Тёплая одежда и дождевик'] },
        { emoji: '📝', title: ['Signed permission note', 'Подписанное разрешение'], text: ['From a parent or guardian', 'От родителей или опекуна'] },
      ]),
      list('r', ['Safety first', 'Безопасность прежде всего'], [
        { emoji: '🛑', title: ['Say STOP and the game freezes', 'Скажите «СТОП», и игра замирает'] },
        { emoji: '🛡️', title: ['Soft props only', 'Только мягкий реквизит'] },
        { emoji: '🤝', title: ['Be kind, in and out of character', 'Будьте добры, в игре и вне её'] },
      ]),
      appForm('f', ['LARP sign-ups', 'Записи на игру'], ['Sign up', 'Записаться'], ['Thanks! A game master will confirm.', 'Спасибо! Мастер подтвердит запись.'], [
        field('name', NAME, 'text', true),
        field('age', AGE, 'text', true),
        field('character', ['Your character', 'Ваш персонаж'], 'text'),
        field('parent', PARENT_PHONE, 'phone', true),
      ]),
      contact({ email: 'gamemaster@example.com' }),
      ...closeButton(withChat),
    ],
  }),
});

// ---- 2. A character creator ----

const CLASSES: { id: string; label: Pair; hp: number }[] = [
  { id: 'warrior', label: ['⚔️ Warrior', '⚔️ Воин'], hp: 24 },
  { id: 'mage', label: ['🔮 Mage', '🔮 Маг'], hp: 14 },
  { id: 'rogue', label: ['🗡️ Rogue', '🗡️ Плут'], hp: 18 },
  { id: 'healer', label: ['💚 Healer', '💚 Лекарь'], hp: 16 },
];

LARPS.push({
  id: 'character_creator',
  name: ['Character creator', 'Создание персонажа'],
  emoji: '🧙',
  description: ['Pick a class, name your hero and roll their stats with dice. /sheet shows the character any time.', 'Выберите класс, назовите героя и бросьте кубики для характеристик. /sheet покажет персонажа в любой момент.'],
  appDescription: ['The classes, a place to register your character, and your own inventory list.', 'Классы, место для регистрации персонажа и свой список инвентаря.'],
  flow: [
    start('/start', ['Create a character', 'Создать персонажа'], 'intro'),
    start('/sheet', ['Show my character', 'Показать моего персонажа'], 'has', 'sheet_cmd'),
    start('/roll', ['Roll a d20', 'Бросить d20'], 'd20', 'roll_cmd'),
    m('intro', ["Welcome, adventurer! 🧙 Let's build your hero. First, pick a class:", 'Добро пожаловать, искатель приключений! 🧙 Создадим героя. Сначала выберите класс:'], [
      ...CLASSES.map((c) => ({ id: c.id, label: c.label, next: `set_${c.id}` })),
      { id: 'app', label: ['📱 Open the class guide', '📱 Открыть справочник классов'], app: true },
    ]),
    ...CLASSES.flatMap((c) => [setv(`set_${c.id}`, 'class', 'set', '{{last_choice}}', `hp_${c.id}`), setv(`hp_${c.id}`, 'hp', 'set', String(c.hp), 'name')]),
    q('name', ["What is your hero's name?", 'Как зовут вашего героя?'], 'name', 'text', 'rolling'),
    m('rolling', ['Nice to meet you, {{name}}! Rolling your stats… 🎲', 'Приятно познакомиться, {{name}}! Бросаем кубики для характеристик… 🎲'], undefined, 'str'),
    dice('str', 2, 6, 'str', ['💪 Strength: {{str}}', '💪 Сила: {{str}}'], 'mag'),
    dice('mag', 2, 6, 'mag', ['🔮 Magic: {{mag}}', '🔮 Магия: {{mag}}'], 'luck'),
    dice('luck', 2, 6, 'luck', ['🍀 Luck: {{luck}}', '🍀 Удача: {{luck}}'], 'sheet'),
    m('sheet', ['📜 {{name}}, the {{class}}\n❤️ Hit points: {{hp}}\n💪 Strength: {{str}}\n🔮 Magic: {{mag}}\n🍀 Luck: {{luck}}', '📜 {{name}}, класс: {{class}}\n❤️ Здоровье: {{hp}}\n💪 Сила: {{str}}\n🔮 Магия: {{mag}}\n🍀 Удача: {{luck}}'], [
      { id: 'roll', label: ['🎲 Roll a d20', '🎲 Бросить d20'], next: 'd20' },
      { id: 'save', label: ['💾 Register my character', '💾 Зарегистрировать персонажа'], next: 'save' },
      { id: 'again', label: ['🔁 Start over', '🔁 Начать заново'], next: 'intro' },
    ]),
    dice('d20', 1, 20, 'roll', ['🎲 d20: {{roll}}', '🎲 d20: {{roll}}'], 'after'),
    m('after', ['Roll again, or look at your sheet?', 'Бросить ещё раз или посмотреть лист персонажа?'], [
      { id: 'again', label: ['🎲 Roll again', '🎲 Бросить ещё раз'], next: 'd20' },
      { id: 'sheet', label: ['📜 My sheet', '📜 Мой лист'], next: 'sheet' },
    ]),
    when('has', 'name', 'exists', '', 'sheet', 'none'),
    m('none', ["You don't have a character yet. Send /start to create one.", 'У вас пока нет персонажа. Отправьте /start, чтобы создать.']),
    form('save', ['Characters', 'Персонажи'], ['name', 'class', 'hp', 'str', 'mag', 'luck'], 'saved'),
    m('saved', ['Registered! The game masters can see {{name}} now. ✅', 'Зарегистрировано! Мастера теперь видят героя {{name}}. ✅'], BACK('sheet', 'sheet')),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Open the class guide', 'Справочник классов'),
    accent: '#4338CA',
    blocks: [
      header('Hero Workshop', ['Pick a class, roll your stats, keep your gear', 'Выберите класс, бросьте характеристики, храните снаряжение']),
      rows('cl', ['The four classes', 'Четыре класса'], [
        [['⚔️ Warrior', '⚔️ Воин'], ['Strong and tough', 'Сильный и стойкий']],
        [['🔮 Mage', '🔮 Маг'], ['Spells and wisdom', 'Заклинания и мудрость']],
        [['🗡️ Rogue', '🗡️ Плут'], ['Quick and sneaky', 'Быстрый и хитрый']],
        [['💚 Healer', '💚 Лекарь'], ['Keeps the team alive', 'Спасает команду']],
      ]),
      faq('fq', ['What do the numbers mean?', 'Что значат числа?'], [
        [['Strength', 'Сила'], ['Used for fighting and carrying heavy things.', 'Нужна в бою и чтобы носить тяжёлое.']],
        [['Magic', 'Магия'], ['Used for spells and puzzles.', 'Нужна для заклинаний и загадок.']],
        [['Luck', 'Удача'], ['Used when the story leaves it to chance.', 'Нужна, когда история полагается на случай.']],
      ]),
      { id: 'inv', type: 'mylist', title: tr('My inventory', 'Мой инвентарь'), list: tr('Inventory', 'Инвентарь'), placeholder: tr('Add an item…', 'Добавьте предмет…') },
      appForm('f', ['Characters', 'Персонажи'], ['Register', 'Зарегистрировать'], ['Registered! See you in the game.', 'Зарегистрировано! До встречи в игре.'], [
        field('name', ['Hero name', 'Имя героя'], 'text', true),
        field('class', ['Class', 'Класс'], 'text', true),
        field('story', ['A line of backstory', 'Пара слов о прошлом'], 'longtext'),
      ]),
      ...closeButton(withChat),
    ],
  }),
});

// ---- 3. A dice roller ----

const DICE = [4, 6, 8, 10, 12, 20, 100];

LARPS.push({
  id: 'dice_roller',
  name: ['Dice roller', 'Бросок кубиков'],
  emoji: '🎲',
  description: ['Every die from d4 to d100, one tap each. /d20 and /d6 roll straight away.', 'Все кубики от d4 до d100, одно нажатие. /d20 и /d6 бросают сразу.'],
  appDescription: ['A cheat sheet of which die to use, house rules and your own game notes.', 'Подсказка, какой кубик брать, домашние правила и свои заметки к игре.'],
  flow: [
    start('/start', ['Roll the dice', 'Бросить кубики'], 'menu'),
    start('/roll', ['Pick a die', 'Выбрать кубик'], 'menu', 'roll_cmd'),
    start('/d20', ['Roll a d20', 'Бросить d20'], 'r20', 'd20_cmd'),
    start('/d6', ['Roll a d6', 'Бросить d6'], 'r6', 'd6_cmd'),
    m('menu', ['🎲 Pick a die to roll:', '🎲 Выберите кубик:'], [
      ...DICE.map((sides) => ({ id: `d${sides}`, label: [`d${sides}`, `d${sides}`] as Pair, next: `r${sides}` })),
      { id: 'app', label: ['📱 Dice cheat sheet', '📱 Подсказки по кубикам'], app: true },
    ]),
    ...DICE.map((sides) => dice(`r${sides}`, 1, sides, 'roll', [`🎲 d${sides}: {{roll}}`, `🎲 d${sides}: {{roll}}`], 'again')),
    m('again', ['Roll again?', 'Бросить ещё раз?'], [{ id: 'menu', label: ['🎲 Another die', '🎲 Другой кубик'], next: 'menu' }]),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Dice cheat sheet', 'Подсказки по кубикам'),
    accent: '#0F766E',
    blocks: [
      header('Game Night Toolkit', ['Which die, which rule, and a place for notes', 'Какой кубик, какое правило и место для заметок']),
      rows('d', ['Which die?', 'Какой кубик?'], [
        [['d4', 'd4'], ['Small damage', 'Небольшой урон']],
        [['d6', 'd6'], ['Everyday rolls', 'Обычные броски']],
        [['d8', 'd8'], ['Weapons and healing', 'Оружие и лечение']],
        [['d10', 'd10'], ['Skill checks', 'Проверки навыков']],
        [['d12', 'd12'], ['Heavy weapons', 'Тяжёлое оружие']],
        [['d20', 'd20'], ['Attacks and big checks', 'Атаки и важные проверки']],
        [['d100', 'd100'], ['Percent chances', 'Шансы в процентах']],
      ]),
      list('hr', ['House rules', 'Домашние правила'], [
        { emoji: '✨', title: ['A 20 means something amazing happens', 'Выпало 20 — случается что-то потрясающее'] },
        { emoji: '💥', title: ['A 1 means something goes wrong', 'Выпало 1 — что-то идёт не так'] },
        { emoji: '🤝', title: ['Everyone gets a turn', 'Каждому дают походить'] },
      ]),
      faq('fq', ['How do I roll?', 'Как бросать?'], [[['In the chat with the bot', 'В чате с ботом'], ['Send /d20, or /roll to pick any die.', 'Отправьте /d20 или /roll, чтобы выбрать любой кубик.']]]),
      { id: 'n', type: 'mylist', title: tr('Game notes', 'Заметки к игре'), list: tr('Game notes', 'Заметки к игре'), placeholder: tr('Write a note…', 'Напишите заметку…') },
      ...closeButton(withChat),
    ],
  }),
});

// ---- 4. Faction sorting ----

const HOUSES = [
  { id: 'ember', name: ['House Ember', 'Дом Эмбер'] as Pair, emoji: '🔥', motto: ['Bold hearts burn brightest', 'Смелые сердца горят ярче всех'] as Pair },
  { id: 'tide', name: ['House Tide', 'Дом Тайд'] as Pair, emoji: '🌊', motto: ['Calm minds ride the waves', 'Спокойный ум покоряет волны'] as Pair },
  { id: 'thorn', name: ['House Thorn', 'Дом Торн'] as Pair, emoji: '🌿', motto: ['Patient roots grow deep', 'Терпеливые корни растут вглубь'] as Pair },
  { id: 'storm', name: ['House Storm', 'Дом Шторм'] as Pair, emoji: '⚡', motto: ['Quick wits strike first', 'Быстрый ум бьёт первым'] as Pair },
];
/** A house with its emoji, as it is shown and remembered ("🔥 House Ember") */
const houseLabel = (h: (typeof HOUSES)[number]): Pair => [`${h.emoji} ${h.name[0]}`, `${h.emoji} ${h.name[1]}`];

LARPS.push({
  id: 'faction_sorting',
  name: ['Faction sorting', 'Распределение по фракциям'],
  emoji: '🏰',
  description: ['Three questions, then fate sorts each player into a house. Each house gets a tag, so you can message one house at a time.', 'Три вопроса, затем судьба распределяет игрока по дому. У каждого дома своя метка, поэтому можно писать одному дому.'],
  appDescription: ['The four houses with their mottos, and answers to the usual questions.', 'Четыре дома с девизами и ответы на частые вопросы.'],
  flow: [
    start('/start', ['Get sorted', 'Пройти распределение'], 'intro'),
    m('intro', ['Welcome to the Sorting! 🏰 Answer three questions and fate decides your house.', 'Добро пожаловать на распределение! 🏰 Ответьте на три вопроса, и судьба выберет ваш дом.'], undefined, 'who'),
    q('who', ['First, what is your name?', 'Сначала скажите, как вас зовут?'], 'name', 'text', 'q1'),
    m('q1', ['{{name}}, which sounds best?', '{{name}}, что звучит лучше всего?'], [
      { id: 'a', label: ['🔥 A bold charge', '🔥 Смелая атака'], next: 'q2' },
      { id: 'b', label: ['🌊 A clever plan', '🌊 Хитрый план'], next: 'q2' },
      { id: 'c', label: ['🌿 A patient wait', '🌿 Терпеливое ожидание'], next: 'q2' },
      { id: 'd', label: ['⚡ A daring trick', '⚡ Дерзкая уловка'], next: 'q2' },
    ]),
    m('q2', ['Your friend is in trouble. What do you do?', 'Друг в беде. Что вы сделаете?'], [
      { id: 'a', label: ['Run to help at once', 'Сразу побегу на помощь'], next: 'q3' },
      { id: 'b', label: ['Think of a way first', 'Сначала придумаю, как помочь'], next: 'q3' },
      { id: 'c', label: ['Stay calm and watch', 'Сохраню спокойствие и посмотрю'], next: 'q3' },
    ]),
    m('q3', ['Pick a place to explore:', 'Выберите место для исследования:'], [
      { id: 'a', label: ['🌋 A volcano', '🌋 Вулкан'], next: 'fate' },
      { id: 'b', label: ['🏝️ A hidden lagoon', '🏝️ Тайная лагуна'], next: 'fate' },
      { id: 'c', label: ['🌲 An old forest', '🌲 Старый лес'], next: 'fate' },
      { id: 'd', label: ['🌩️ A cloud castle', '🌩️ Замок в облаках'], next: 'fate' },
    ]),
    m('fate', ['The stones glow… 🔮', 'Камни начинают светиться… 🔮'], undefined, 'pick'),
    { id: 'pick', type: 'random', branches: HOUSES.map((h) => ({ id: h.id, label: h.name[0], weight: 25, next: `set_${h.id}` })) },
    ...HOUSES.flatMap((h) => [setv(`set_${h.id}`, 'faction', 'set', t(houseLabel(h)), `tag_${h.id}`), { id: `tag_${h.id}`, type: 'tag' as const, add: [h.id], next: 'reveal' }]),
    m('reveal', ['✨ {{name}}, you belong to {{faction}}! Find the others wearing your colours.', '✨ {{name}}, вы в доме {{faction}}! Найдите остальных в ваших цветах.'], undefined, 'save'),
    form('save', ['Faction members', 'Участники фракций'], ['name', 'faction'], 'notify'),
    notify('notify', ['New member of {{faction}}: {{name}}', 'Новый участник дома {{faction}}: {{name}}'], 'done'),
    m('done', ['Welcome to the house. Game masters will message you here before the game. 🏰', 'Добро пожаловать в дом. Мастера напишут вам здесь перед игрой. 🏰'], [{ id: 'app', label: ['📱 Meet the houses', '📱 Познакомиться с домами'], app: true }]),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Meet the houses', 'Познакомиться с домами'),
    accent: '#B45309',
    blocks: [
      header('The Four Houses', ['Which one will fate choose for you?', 'Какой дом выберет для вас судьба?']),
      list('hs', ['The houses', 'Дома'], HOUSES.map((h) => ({ emoji: h.emoji, title: h.name, text: h.motto }))),
      appForm('f', ['Faction members', 'Участники фракций'], ['Tell the game masters', 'Сообщить мастерам'], ['Thanks! The game masters know your house.', 'Спасибо! Мастера знают ваш дом.'], [field('name', NAME, 'text', true), field('faction', ['Your house', 'Ваш дом'], 'text', true)]),
      faq('fq', ['Good to know', 'Полезно знать'], [
        [['Can I change my house?', 'Можно сменить дом?'], ['Only if a game master says so.', 'Только если разрешит мастер.']],
        [['Is the sorting really random?', 'Распределение правда случайное?'], ["Yes! Your answers are just for fun, so nobody can cheat.", 'Да! Ответы нужны для забавы, поэтому смухлевать нельзя.']],
      ]),
      ...closeButton(withChat),
    ],
  }),
});

// ---- 5. A treasure hunt ----

const CLUES: { word: string; clue: Pair; hint: Pair }[] = [
  { word: 'dragon', clue: ['Where the water meets the stone, a tiny door is hiding. Find it and read the word on it.', 'Там, где вода встречается с камнем, прячется крошечная дверца. Найдите её и прочитайте слово на ней.'], hint: ['Look low, near the old bridge.', 'Смотрите пониже, у старого моста.'] },
  { word: 'lantern', clue: ['I have no legs, but I stand on one foot. I give light when the sun goes down. Find me!', 'У меня нет ног, но я стою на одной. Я свечу, когда садится солнце. Найдите меня!'], hint: ['Follow the path to the bench.', 'Идите по тропе к скамейке.'] },
  { word: 'crown', clue: ['The last clue is hidden where the tallest tree casts its shadow at noon.', 'Последняя подсказка спрятана там, где в полдень падает тень самого высокого дерева.'], hint: ['Stand under the tree and look up.', 'Встаньте под деревом и посмотрите вверх.'] },
];

LARPS.push({
  id: 'treasure_hunt',
  name: ['Treasure hunt', 'Охота за сокровищами'],
  emoji: '🗺️',
  description: ['Teams solve clues and type the secret word at each stop. A wrong word gets a hint, and you hear when a team finishes.', 'Команды разгадывают подсказки и вводят секретное слово на каждой точке. За неверное слово — подсказка, а о финише команды вы узнаёте сразу.'],
  appDescription: ['The rules, the prizes, a countdown and a team registration form.', 'Правила, призы, обратный отсчёт и форма регистрации команды.'],
  flow: [
    start('/start', ['Start the hunt', 'Начать охоту'], 'intro'),
    m('intro', ['🗺️ Welcome to the Treasure Hunt! Find each clue, then type its secret word here.', '🗺️ Добро пожаловать на охоту за сокровищами! Найдите каждую подсказку и введите её секретное слово здесь.'], [
      { id: 'go', label: ["🚀 Let's go", '🚀 Поехали'], next: 'team' },
      { id: 'app', label: ['📱 Rules and prizes', '📱 Правила и призы'], app: true },
    ]),
    q('team', ['What is your team name?', 'Как называется ваша команда?'], 'team', 'text', 'c1'),
    ...CLUES.flatMap((c, i) => {
      const n = i + 1;
      const next = n < CLUES.length ? `c${n + 1}` : 'finish';
      return [
        m(`c${n}`, [`Clue ${n}: ${c.clue[0]}`, `Подсказка ${n}: ${c.clue[1]}`], undefined, `a${n}`),
        q(`a${n}`, ['Type the secret word:', 'Введите секретное слово:'], `word${n}`, 'text', `check${n}`),
        when(`check${n}`, `word${n}`, 'equals', c.word, next, `wrong${n}`),
        m(`wrong${n}`, ['Not quite! Read the clue again. Want a hint?', 'Не совсем! Прочитайте подсказку ещё раз. Нужен намёк?'], [
          { id: 'hint', label: ['💡 A hint', '💡 Намёк'], next: `hint${n}` },
          { id: 'retry', label: ['🔁 Try again', '🔁 Попробовать снова'], next: `a${n}` },
        ]),
        m(`hint${n}`, [`Hint: ${c.hint[0]}`, `Намёк: ${c.hint[1]}`], [{ id: 'retry', label: ['🔁 Try again', '🔁 Попробовать снова'], next: `a${n}` }]),
      ];
    }),
    form('finish', ['Treasure hunt finishers', 'Финишировали на охоте'], ['team'], 'notify'),
    notify('notify', ['🏆 Team {{team}} found the treasure!', '🏆 Команда {{team}} нашла сокровища!'], 'done'),
    m('done', ['🏆 You found it, {{team}}! Show this message to a game master to claim your prize.', '🏆 Вы нашли его, {{team}}! Покажите это сообщение мастеру, чтобы получить приз.']),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Rules and prizes', 'Правила и призы'),
    accent: '#047857',
    blocks: [
      header('The Great Treasure Hunt', ['Teams of 2 to 5. Solve the clues. Find the chest.', 'Команды по 2–5 человек. Разгадайте подсказки. Найдите сундук.']),
      { id: 'cd', type: 'countdown', label: tr('The hunt starts in', 'Охота начнётся через'), until: SOON(), doneText: tr('The hunt is on! 🗺️', 'Охота началась! 🗺️') },
      list('ru', ['Rules', 'Правила'], [
        { emoji: '👥', title: ['Play in teams of 2 to 5', 'Играйте командами по 2–5 человек'] },
        { emoji: '🚫', title: ['No digging, no climbing', 'Не копайте и не лазайте'] },
        { emoji: '⏱️', title: ['You have 90 minutes', 'У вас 90 минут'] },
        { emoji: '🆘', title: ['Stuck? Ask for a hint in the chat', 'Застряли? Попросите намёк в чате'] },
      ]),
      rows('pz', ['Prizes', 'Призы'], [
        [['1st place', '1 место'], ['The golden chest', 'Золотой сундук']],
        [['2nd place', '2 место'], ['The silver chest', 'Серебряный сундук']],
        [['3rd place', '3 место'], ['The bronze chest', 'Бронзовый сундук']],
      ]),
      appForm('fin', ['Treasure hunt finishers', 'Финишировали на охоте'], ['We found it!', 'Мы нашли!'], ['Great! Show this to a game master for your prize.', 'Отлично! Покажите это мастеру, чтобы получить приз.'], [field('team', ['Team name', 'Название команды'], 'text', true)]),
      appForm('f', ['Hunt teams', 'Команды охоты'], ['Register team', 'Зарегистрировать команду'], ['Team registered! See you at the start.', 'Команда зарегистрирована! До встречи на старте.'], [
        field('team', ['Team name', 'Название команды'], 'text', true),
        field('captain', ['Captain', 'Капитан'], 'text', true),
        field('parent', PARENT_PHONE, 'phone', true),
      ]),
      ...closeButton(withChat),
    ],
  }),
});

// ---- 6. A murder mystery ----

const ROLES: { id: string; role: Pair; secret: Pair }[] = [
  { id: 'butler', role: ['the Butler', 'Дворецкий'], secret: ['you saw someone near the library at nine. Share it only if asked the right question.', 'вы видели кого-то у библиотеки в девять. Расскажите об этом, только если зададут правильный вопрос.'] },
  { id: 'gardener', role: ['the Gardener', 'Садовник'], secret: ['you found muddy footprints by the window, and they are not yours.', 'вы нашли у окна следы в грязи, и они не ваши.'] },
  { id: 'heir', role: ['the Heir', 'Наследник'], secret: ["you argued with the victim that evening. You didn't do it, but nobody knows that.", 'вы в тот вечер поссорились с жертвой. Это сделали не вы, но никто этого не знает.'] },
  { id: 'chef', role: ['the Chef', 'Повар'], secret: ['a knife is missing from your kitchen, and you have told no one.', 'в вашей кухне пропал нож, и вы никому об этом не сказали.'] },
];
const CLUE_TEXTS: Pair[] = [
  ['🔍 Clue: a torn page was found in the fireplace. It mentions "midnight".', '🔍 Улика: в камине нашли обрывок страницы. В нём упоминается «полночь».'],
  ['🔍 Clue: the clock in the hall stopped at ten past nine.', '🔍 Улика: часы в холле остановились в десять минут десятого.'],
  ['🔍 Clue: someone left a glove with a green stain on the stairs.', '🔍 Улика: на лестнице кто-то оставил перчатку с зелёным пятном.'],
];

LARPS.push({
  id: 'murder_mystery',
  name: ['Murder mystery party', 'Детективная игра'],
  emoji: '🕵️',
  description: ['Secret role cards dealt by fate, clues on demand and a vote for the culprit. Great for a party or a club night.', 'Секретные карточки ролей по жребию, улики по запросу и голосование за виновного. Отлично для вечеринки или клуба.'],
  appDescription: ['The story, the suspects and the timeline, for everyone to read.', 'История, подозреваемые и хронология, которые может прочитать каждый.'],
  flow: [
    start('/start', ['Join the mystery', 'Присоединиться к игре'], 'intro'),
    m('intro', ['🕵️ Murder at Blackwood Manor! Someone has stolen the Heir\'s crown, and one of the guests did it. Ready to get your secret role?', '🕵️ Тайна поместья Блэквуд! Кто-то украл корону наследника, и это один из гостей. Готовы получить секретную роль?'], [
      { id: 'go', label: ['🎭 Get my role', '🎭 Получить роль'], next: 'deal' },
      { id: 'app', label: ['📱 The story so far', '📱 История на сегодня'], app: true },
    ]),
    { id: 'deal', type: 'random', branches: ROLES.map((r) => ({ id: r.id, label: r.id, weight: 25, next: `role_${r.id}` })) },
    ...ROLES.flatMap((r) => [setv(`role_${r.id}`, 'role', 'set', t(r.role), `secret_${r.id}`), setv(`secret_${r.id}`, 'secret', 'set', t(r.secret), 'card')]),
    m('card', ['🎭 You are {{role}}.\n\n🤫 Your secret: {{secret}}', '🎭 Вы — {{role}}.\n\n🤫 Ваш секрет: {{secret}}'], undefined, 'hub'),
    m('hub', ['What would you like to do?', 'Что вы хотите сделать?'], [
      { id: 'card', label: ['🎭 My role card', '🎭 Моя карточка роли'], next: 'card' },
      { id: 'clue', label: ['🔍 Look for a clue', '🔍 Искать улику'], next: 'clue' },
      { id: 'vote', label: ['🗳️ Vote for the culprit', '🗳️ Голосовать за виновного'], next: 'vote' },
    ]),
    { id: 'clue', type: 'random', branches: CLUE_TEXTS.map((_, i) => ({ id: `c${i}`, label: `Clue ${i + 1}`, weight: 33, next: `clue${i}` })) },
    ...CLUE_TEXTS.map((c, i) => m(`clue${i}`, c, undefined, 'hub')),
    m('vote', ['Who did it?', 'Кто это сделал?'], [
      ...ROLES.map((r) => ({ id: r.id, label: r.role, next: 'cast' })),
    ]),
    form('cast', ['Votes', 'Голоса'], ['role', 'last_choice'], 'notify'),
    notify('notify', ['🗳️ A vote: {{last_choice}} (voter was {{role}})', '🗳️ Голос: {{last_choice}} (голосовал(а): {{role}})'], 'done'),
    m('done', ['Vote cast! The game master reveals the answer at the end. 🕵️', 'Голос принят! Мастер раскроет ответ в конце игры. 🕵️']),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('The story so far', 'История на сегодня'),
    accent: '#1F2937',
    blocks: [
      header('Blackwood Manor', ['A mystery for the whole table', 'Загадка для всего стола']),
      text('t', ["The Heir's crown has vanished from the study during the party. Everyone was in the manor. Everyone has a secret. Find the culprit before midnight!", 'Корона наследника исчезла из кабинета во время вечеринки. Все были в поместье. У каждого есть секрет. Найдите виновного до полуночи!']),
      list('sp', ['The suspects', 'Подозреваемые'], ROLES.map((r, i) => ({ emoji: ['🎩', '🌱', '👑', '🍳'][i]!, title: r.role }))),
      rows('tl', ['Timeline', 'Хронология'], [
        [['8:00 pm', '20:00'], ['Guests arrive', 'Гости приезжают']],
        [['9:10 pm', '21:10'], ['The hall clock stops', 'Часы в холле останавливаются']],
        [['11:00 pm', '23:00'], ['The crown is missing', 'Пропажа короны']],
      ]),
      appForm('f', ['Votes', 'Голоса'], ['Cast my vote', 'Проголосовать'], ['Vote cast! The answer comes at the end.', 'Голос принят! Ответ будет в конце.'], [field('role', ['Who are you?', 'Кто вы?'], 'text', true), field('last_choice', ['Who did it?', 'Кто это сделал?'], 'text', true)]),
      ...closeButton(withChat),
    ],
  }),
});

// ---- 7. A text adventure ----

LARPS.push({
  id: 'text_adventure',
  name: ['Dungeon adventure', 'Приключение в подземелье'],
  emoji: '📜',
  description: ['A little choose-your-path game with hit points, gold and dice. Change the story into your own.', 'Небольшая игра с выбором пути, здоровьем, золотом и кубиками. Превратите историю в свою.'],
  appDescription: ['How to play, what the treasure is worth, and your own adventure log.', 'Как играть, сколько стоят сокровища и свой журнал приключений.'],
  flow: [
    start('/start', ['Enter the crypt', 'Войти в склеп'], 'intro'),
    m('intro', ['📜 The Lost Crypt. You have 10 hit points and no gold. Ready?', '📜 Забытый склеп. У вас 10 здоровья и нет золота. Готовы?'], [
      { id: 'go', label: ['🕯️ Go in', '🕯️ Войти'], next: 'hp' },
      { id: 'app', label: ['📱 How to play', '📱 Как играть'], app: true },
    ]),
    setv('hp', 'hp', 'set', '10', 'gold'),
    setv('gold', 'gold', 'set', '0', 'entrance'),
    m('entrance', ['You stand before a dark crypt. To the left, stairs lead down. To the right, a torch-lit door.', 'Вы стоите перед тёмным склепом. Слева лестница вниз. Справа дверь с факелом.'], [
      { id: 'stairs', label: ['⬇️ Take the stairs', '⬇️ Спуститься по лестнице'], next: 'skeleton' },
      { id: 'door', label: ['🚪 Open the door', '🚪 Открыть дверь'], next: 'ghost' },
    ]),
    m('skeleton', ['A skeleton blocks the way! Roll to fight: 11 or more wins.', 'Путь преграждает скелет! Бросьте кубик: 11 и больше — победа.'], [{ id: 'attack', label: ['⚔️ Attack', '⚔️ Атаковать'], next: 'attack' }]),
    dice('attack', 1, 20, 'roll', ['⚔️ You rolled {{roll}}.', '⚔️ Выпало {{roll}}.'], 'hit'),
    when('hit', 'roll', 'gt', '10', 'win', 'hurt'),
    setv('win', 'gold', 'add', '15', 'treasure', ['🏆 You beat the skeleton and find 15 gold! You have {{gold}}.', '🏆 Вы победили скелета и нашли 15 золота! Теперь у вас {{gold}}.']),
    setv('hurt', 'hp', 'subtract', '4', 'alive', ['💔 The skeleton hits you. {{hp}} hit points left.', '💔 Скелет бьёт вас. Осталось {{hp}} здоровья.'], { min: 0 }),
    when('alive', 'hp', 'gt', '0', 'skeleton', 'dead'),
    m('ghost', ['A friendly ghost floats out: "What has keys but no locks?"', 'Появляется дружелюбный призрак: «Что имеет клавиши, но не имеет замков?»'], undefined, 'answer'),
    q('answer', ['Your answer?', 'Ваш ответ?'], 'answer', 'text', 'riddle'),
    when('riddle', 'answer', 'equals', 'piano', 'right', 'wrong'),
    setv('right', 'gold', 'add', '10', 'treasure', ['✨ Correct! The ghost gives you 10 gold. You have {{gold}}.', '✨ Верно! Призрак дарит вам 10 золота. Теперь у вас {{gold}}.']),
    setv('wrong', 'hp', 'subtract', '2', 'treasure', ['👻 Wrong! The ghost pinches you. {{hp}} hit points left.', '👻 Неверно! Призрак щиплет вас. Осталось {{hp}} здоровья.'], { min: 0 }),
    m('treasure', ['🗝️ You reach the treasure room with {{hp}} hit points and {{gold}} gold. You made it!', '🗝️ Вы добрались до сокровищницы со здоровьем {{hp}} и золотом {{gold}}. У вас получилось!'], [{ id: 'again', label: ['🔁 Play again', '🔁 Сыграть ещё раз'], next: 'intro' }]),
    m('dead', ['💀 The skeleton wins this time. Try again!', '💀 На этот раз побеждает скелет. Попробуйте ещё раз!'], [{ id: 'again', label: ['🔁 Play again', '🔁 Сыграть ещё раз'], next: 'intro' }]),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('How to play', 'Как играть'),
    accent: '#7F1D1D',
    blocks: [
      header('The Lost Crypt', ['A choose-your-path adventure in the chat', 'Приключение с выбором пути в чате']),
      list('how', ['How to play', 'Как играть'], [
        { emoji: '👆', title: ['Tap a button to choose your path', 'Нажимайте кнопки, чтобы выбирать путь'] },
        { emoji: '🎲', title: ['Dice decide fights and luck', 'Кубики решают исход боёв и удачи'] },
        { emoji: '❤️', title: ['Lose all hit points and the run ends', 'Потеряете всё здоровье — игра окончена'] },
      ]),
      rows('v', ['What is it worth?', 'Сколько это стоит?'], [
        [['Beat the skeleton', 'Победить скелета'], ['15 gold', '15 золота']],
        [['Solve the riddle', 'Разгадать загадку'], ['10 gold', '10 золота']],
      ]),
      { id: 'log', type: 'mylist', title: tr('My adventure log', 'Мой журнал приключений'), list: tr('Adventure log', 'Журнал приключений'), placeholder: tr('What happened?', 'Что произошло?') },
      ...closeButton(withChat),
    ],
  }),
});

// ---- 8. A quest board ----

const QUESTS: { id: string; title: Pair; text: Pair; entry: Pair }[] = [
  { id: 'herbs', title: ['🌿 Gather the moon herbs', '🌿 Собрать лунные травы'], text: ['Find five green leaves and bring them to the healer.', 'Найдите пять зелёных листьев и принесите лекарю.'], entry: ['Quest: gather the moon herbs', 'Квест: собрать лунные травы'] },
  { id: 'letter', title: ['📨 Deliver the secret letter', '📨 Доставить тайное письмо'], text: ['Take the sealed letter to the Blacksmith without opening it.', 'Отнесите запечатанное письмо кузнецу, не вскрывая его.'], entry: ['Quest: deliver the secret letter', 'Квест: доставить тайное письмо'] },
  { id: 'guard', title: ['🛡️ Guard the gate', '🛡️ Охранять ворота'], text: ["Stand watch for ten minutes and note who passes.", 'Простойте на посту десять минут и запишите, кто проходит.'], entry: ['Quest: guard the gate', 'Квест: охранять ворота'] },
];

LARPS.push({
  id: 'quest_board',
  name: ['Quest board', 'Доска заданий'],
  emoji: '📌',
  description: ['Players accept quests into their own quest log, tick them off, and report when they finish.', 'Игроки берут задания в свой журнал, отмечают их и сообщают о выполнении.'],
  appDescription: ['The quests on offer and each player’s own quest log, shared with the chat.', 'Доступные задания и личный журнал каждого игрока, общий с чатом.'],
  flow: [
    start('/start', ['Open the quest board', 'Открыть доску заданий'], 'board'),
    start('/log', ['My quest log', 'Мой журнал заданий'], 'log', 'log_cmd'),
    m('board', ['📌 The quest board. Pick a quest to read it:', '📌 Доска заданий. Выберите задание, чтобы прочитать его:'], [
      ...QUESTS.map((qq) => ({ id: qq.id, label: qq.title, next: `read_${qq.id}` })),
      { id: 'log', label: ['📜 My quest log', '📜 Мой журнал заданий'], next: 'log' },
      { id: 'app', label: ['📱 Open the board', '📱 Открыть доску'], app: true },
    ]),
    ...QUESTS.flatMap((qq) => [
      m(`read_${qq.id}`, qq.text, [
        { id: 'take', label: ['✅ Accept the quest', '✅ Принять задание'], next: `take_${qq.id}` },
        { id: 'back', label: ['⬅️ Back to the board', '⬅️ Назад к доске'], next: 'board' },
      ]),
      { id: `take_${qq.id}`, type: 'listAdd' as const, list: tr('Quest log', 'Журнал заданий'), text: t(qq.entry), successText: tr('Quest accepted! ⚔️', 'Задание принято! ⚔️'), next: 'log' },
    ]),
    { id: 'log', type: 'listShow', list: 'Quest log', title: tr('📜 Your quest log', '📜 Ваш журнал заданий'), emptyText: tr('No quests yet. Pick one from the board!', 'Заданий пока нет. Выберите на доске!'), next: 'more' },
    m('more', ['Tick off a quest when you finish it. What next?', 'Отметьте задание, когда выполните его. Что дальше?'], [
      { id: 'board', label: ['📌 Quest board', '📌 Доска заданий'], next: 'board' },
      { id: 'report', label: ['📣 Report a finished quest', '📣 Сообщить о выполнении'], next: 'report' },
    ]),
    q('report', ['Which quest did you finish, and how?', 'Какое задание вы выполнили и как?'], 'report', 'text', 'save'),
    form('save', ['Quest reports', 'Отчёты о заданиях'], ['report'], 'notify'),
    notify('notify', ['📣 Quest report: {{report}}', '📣 Отчёт о задании: {{report}}'], 'done'),
    m('done', ['Thanks! A game master will check it and reward you. 🏅', 'Спасибо! Мастер проверит и наградит вас. 🏅'], BACK('board', 'board')),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Open the board', 'Открыть доску'),
    accent: '#92400E',
    blocks: [
      header('The Quest Board', ['Take a quest. Finish it. Earn glory.', 'Возьмите задание. Выполните. Заслужите славу.']),
      list('qs', ['Quests today', 'Задания на сегодня'], QUESTS.map((qq) => ({ emoji: qq.title[0].split(' ')[0]!, title: [qq.title[0].replace(/^\S+\s/, ''), qq.title[1].replace(/^\S+\s/, '')] as Pair, text: qq.text }))),
      { id: 'ql', type: 'mylist', title: tr('My quest log', 'Мой журнал заданий'), list: tr('Quest log', 'Журнал заданий'), placeholder: tr('Add a quest…', 'Добавьте задание…') },
      appForm('f', ['Quest reports', 'Отчёты о заданиях'], ['Report', 'Сообщить'], ['Thanks! A game master will check it.', 'Спасибо! Мастер проверит.'], [field('report', ['Which quest, and how?', 'Какое задание и как?'], 'longtext', true)]),
      ...closeButton(withChat),
    ],
  }),
});

// ---- 9. A LARP club ----

LARPS.push({
  id: 'larp_club',
  name: ['LARP club', 'Ролевой клуб'],
  emoji: '⚔️',
  description: ['A home for your club: meetups, rules, a join form with a parent contact, and a button to talk to a game master.', 'Дом для вашего клуба: встречи, правила, форма вступления с контактом родителя и кнопка связи с мастером.'],
  appDescription: ['Who you are, when you meet, the club rules, reviews from members and a join form.', 'Кто вы, когда встречаетесь, правила клуба, отзывы участников и форма вступления.'],
  flow: [
    start('/start', ['Open the club menu', 'Открыть меню клуба'], 'home'),
    m('home', ['Hi {{first_name}}! ⚔️ Welcome to the Iron Oak Guild. What brings you here?', 'Привет, {{first_name}}! ⚔️ Добро пожаловать в гильдию «Железный дуб». Что вас интересует?'], [
      { id: 'app', label: ['📱 Open the guild page', '📱 Открыть страницу гильдии'], app: true },
      { id: 'when', label: ['🗓 Next meetups', '🗓 Ближайшие встречи'], next: 'meet' },
      { id: 'rules', label: ['📜 Club rules', '📜 Правила клуба'], next: 'rules' },
      { id: 'join', label: ['🙋 Join the club', '🙋 Вступить в клуб'], next: 'name' },
      { id: 'gm', label: ['👑 Talk to a game master', '👑 Поговорить с мастером'], next: 'human' },
    ]),
    m('meet', ['Saturdays 15:00: Park battle games\nWednesdays 17:00: Story night (indoors)\nFirst Sunday: Costume workshop', 'Субботы 15:00: Игры-сражения в парке\nСреды 17:00: Вечер историй (в помещении)\nПервое воскресенье: Мастерская костюмов'], BACK('home')),
    m('rules', SAFETY_POINTS, BACK('home')),
    { id: 'human', type: 'human', text: tr('A game master will answer here soon. 👑', 'Мастер скоро ответит здесь. 👑') },
    q('name', ['Your name?', 'Ваше имя?'], 'name', 'text', 'age'),
    q('age', ['How old are you?', 'Сколько вам лет?'], 'age', 'number', 'fav'),
    q('fav', ['What is your favourite game or story?', 'Какая ваша любимая игра или история?'], 'fav', 'text', 'parent'),
    q('parent', ["A parent or guardian's phone number? We only call it if we need to.", 'Телефон родителя или опекуна? Мы звоним только в случае необходимости.'], 'parent', 'phone', 'save'),
    form('save', ['Club members', 'Участники клуба'], ['name', 'age', 'fav', 'parent'], 'notify'),
    notify('notify', ['New club member: {{name}} ({{age}}), likes {{fav}}', 'Новый участник клуба: {{name}} ({{age}}), любит {{fav}}'], 'done'),
    m('done', ['Welcome to the guild, {{name}}! ⚔️ We will message you before the next meetup.', 'Добро пожаловать в гильдию, {{name}}! ⚔️ Мы напишем вам перед ближайшей встречей.']),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Open the guild page', 'Страница гильдии'),
    accent: '#365314',
    blocks: [
      header('Iron Oak Guild', ['A club for storytellers, fighters and dreamers', 'Клуб для рассказчиков, бойцов и мечтателей']),
      rows('mt', ['Meetups', 'Встречи'], [
        [['Saturday 15:00', 'Суббота 15:00'], ['Park battle games', 'Игры-сражения в парке']],
        [['Wednesday 17:00', 'Среда 17:00'], ['Story night', 'Вечер историй']],
        [['First Sunday', 'Первое воскресенье'], ['Costume workshop', 'Мастерская костюмов']],
      ]),
      faq('ru', ['Club rules', 'Правила клуба'], [
        [['What props are allowed?', 'Какой реквизит можно?'], ['Soft and padded only. A game master checks everything.', 'Только мягкий. Мастер проверяет всё.']],
        [['What if I want to stop?', 'Что, если я хочу остановиться?'], ['Say STOP, or step out any time. That is always okay.', 'Скажите «СТОП» или выйдите из игры в любой момент. Это всегда нормально.']],
      ]),
      { id: 'rv', type: 'reviews', title: tr('What members say', 'Что говорят участники'), items: [{ name: tr('Mia, 14', 'Мия, 14'), text: tr('I made real friends here.', 'Здесь я нашла настоящих друзей.'), rating: 5 }, { name: tr('Leo, 16', 'Лео, 16'), text: tr('The battles are so much fun.', 'Сражения — просто класс.'), rating: 5 }] },
      appForm('f', ['Club members', 'Участники клуба'], ['Join the club', 'Вступить в клуб'], ['Welcome! A game master will be in touch.', 'Добро пожаловать! Мастер свяжется с вами.'], [
        field('name', NAME, 'text', true),
        field('age', AGE, 'text', true),
        field('fav', ['Favourite game or story', 'Любимая игра или история'], 'text'),
        field('parent', PARENT_PHONE, 'phone', true),
      ]),
      contact({ email: 'guild@example.com', address: ['Behind the old library', 'За старой библиотекой'] }),
      ...closeButton(withChat),
    ],
  }),
});

// ---- 10. A battle tournament ----

LARPS.push({
  id: 'tournament',
  name: ['Battle tournament', 'Турнир'],
  emoji: '🛡️',
  description: ['Team registration with a safety pledge, the rules and the schedule. For foam-weapon tournaments and field games.', 'Регистрация команд с обещанием соблюдать безопасность, правила и расписание. Для турниров на мягком оружии и полевых игр.'],
  appDescription: ['The schedule, the safety rules, a weapons FAQ and a team registration form.', 'Расписание, правила безопасности, вопросы об оружии и форма регистрации команды.'],
  flow: [
    start('/start', ['Open the tournament menu', 'Открыть меню турнира'], 'home'),
    m('home', ['Hi {{first_name}}! 🛡️ Welcome to the Shield Cup. What do you need?', 'Привет, {{first_name}}! 🛡️ Добро пожаловать на «Кубок щита». Что вам нужно?'], [
      { id: 'app', label: ['📱 Open the tournament page', '📱 Открыть страницу турнира'], app: true },
      { id: 'reg', label: ['📝 Register a team', '📝 Зарегистрировать команду'], next: 'team' },
      { id: 'rules', label: ['📋 Rules', '📋 Правила'], next: 'rules' },
      { id: 'when', label: ['🗓 Schedule', '🗓 Расписание'], next: 'schedule' },
    ]),
    m('rules', ['• Teams of 3 to 8 players.\n• Foam or padded weapons only, checked at the gate.\n• A hit on the body counts. Head and hands are off limits.\n• When a game master calls HOLD, everyone freezes.\n• Fair play above winning.', '• Команды по 3–8 игроков.\n• Только мягкое оружие, его проверяют на входе.\n• Засчитываются удары по телу. Голова и руки — запретная зона.\n• Когда мастер кричит «СТОЯТЬ», все замирают.\n• Честная игра важнее победы.'], BACK('home')),
    m('schedule', ['09:30 Weapon check\n10:00 Opening and team photo\n10:30 Round one\n13:00 Lunch\n14:00 Semi-finals\n16:00 The final and prizes', '09:30 Проверка оружия\n10:00 Открытие и фото команд\n10:30 Первый раунд\n13:00 Обед\n14:00 Полуфиналы\n16:00 Финал и награждение'], BACK('home')),
    q('team', ['What is your team name?', 'Как называется ваша команда?'], 'team', 'text', 'captain'),
    q('captain', ["Who is the captain? Name and age, please.", 'Кто капитан? Напишите имя и возраст.'], 'captain', 'text', 'size'),
    q('size', ['How many players are in your team?', 'Сколько игроков в вашей команде?'], 'size', 'number', 'check'),
    when('check', 'size', 'gt', '8', 'toobig', 'pledge'),
    m('toobig', ['Teams can have 8 players at most. Please split into two teams and register each.', 'В команде может быть не больше 8 игроков. Разделитесь на две команды и зарегистрируйте каждую.'], [{ id: 'again', label: ['🔁 Register again', '🔁 Зарегистрировать снова'], next: 'team' }]),
    m('pledge', ['One last thing: do you promise to play safe and follow the rules?', 'Последнее: вы обещаете играть безопасно и соблюдать правила?'], [
      { id: 'yes', label: ['✅ We promise', '✅ Обещаем'], next: 'parent' },
      { id: 'no', label: ['📋 Read the rules again', '📋 Прочитать правила ещё раз'], next: 'rules' },
    ]),
    q('parent', ["A parent or guardian's phone number for the captain?", 'Телефон родителя или опекуна капитана?'], 'parent', 'phone', 'save'),
    form('save', ['Tournament teams', 'Команды турнира'], ['team', 'captain', 'size', 'parent'], 'notify'),
    notify('notify', ['New team: {{team}} ({{size}} players), captain {{captain}}', 'Новая команда: {{team}} ({{size}} игроков), капитан {{captain}}'], 'done'),
    m('done', ["{{team}} is registered! 🛡️ Bring your weapons to the check at 09:30.", '{{team}} зарегистрирована! 🛡️ Приносите оружие на проверку в 09:30.']),
  ],
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Open the tournament page', 'Страница турнира'),
    accent: '#1D4ED8',
    blocks: [
      header('Shield Cup', ['A foam-weapon team tournament', 'Командный турнир на мягком оружии']),
      { id: 'cd', type: 'countdown', label: tr('The first round starts in', 'Первый раунд начнётся через'), until: SOON(), doneText: tr("It's on! 🛡️", 'Турнир идёт! 🛡️') },
      rows('s', ['Schedule', 'Расписание'], [
        [['09:30', '09:30'], ['Weapon check', 'Проверка оружия']],
        [['10:30', '10:30'], ['Round one', 'Первый раунд']],
        [['14:00', '14:00'], ['Semi-finals', 'Полуфиналы']],
        [['16:00', '16:00'], ['The final and prizes', 'Финал и награждение']],
      ]),
      list('sf', ['Safety rules', 'Правила безопасности'], [
        { emoji: '🛡️', title: ['Foam or padded weapons only', 'Только мягкое оружие'] },
        { emoji: '🚫', title: ['No hits to the head or hands', 'Не бить по голове и рукам'] },
        { emoji: '✋', title: ['When you hear HOLD, freeze', 'Услышали «СТОЯТЬ» — замрите'] },
      ]),
      faq('fq', ['Weapons', 'Оружие'], [[['Can I bring my own?', 'Можно принести своё?'], ['Yes, if it is soft and passes the check at 09:30.', 'Да, если оно мягкое и проходит проверку в 09:30.']]]),
      appForm('f', ['Tournament teams', 'Команды турнира'], ['Register team', 'Зарегистрировать команду'], ['Team registered! See you at the check.', 'Команда зарегистрирована! До встречи на проверке.'], [
        field('team', ['Team name', 'Название команды'], 'text', true),
        field('captain', ['Captain, name and age', 'Капитан: имя и возраст'], 'text', true),
        field('size', ['Players (3 to 8)', 'Игроков (3–8)'], 'text', true),
        field('parent', PARENT_PHONE, 'phone', true),
      ]),
      ...closeButton(withChat),
    ],
  }),
});

export interface LarpTemplate {
  id: string;
  name: string;
  emoji: string;
  category: string;
  description: string;
}
export interface LarpBundle extends LarpTemplate {
  flow: FlowNode[];
  app: MiniApp;
}
export interface LarpApp extends LarpTemplate {
  app: MiniApp;
}

/** Chat and Mini App together, for the "Chat + app" templates (and, taken apart, the chat-only and app-only ones) */
export const LARP_BUNDLES: LarpBundle[] = LARPS.map((l) => ({
  id: l.id,
  name: t(l.name),
  emoji: l.emoji,
  category: LARP_CATEGORY,
  description: t(l.description),
  flow: l.flow,
  app: l.app(true),
}));

/** The Mini App of each, on its own (no way back to a chat that is not there) */
export const LARP_APPS: LarpApp[] = LARPS.map((l) => ({
  id: l.id,
  name: t(l.name),
  emoji: l.emoji,
  category: LARP_CATEGORY,
  description: t(l.appDescription),
  app: l.app(false),
}));
