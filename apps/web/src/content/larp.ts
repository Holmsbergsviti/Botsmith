import type { FlowNode, MiniApp } from '@hob/flow';
import {
  AGE,
  BACK,
  LARP_CATEGORY,
  LARP_RU,
  NAME,
  PARENT_PHONE,
  SAFETY_POINTS,
  SOON,
  appForm,
  closeButton,
  contact,
  dice,
  faq,
  field,
  form,
  header,
  list,
  m,
  notify,
  q,
  rows,
  setv,
  start,
  t,
  text,
  tr,
  when,
  type Larp,
  type Pair,
} from './gameKit';
import { DUNGEON_RPG, HOUSE_CUP } from './games';
import { MURDER_MYSTERY } from './mystery';
import { TREASURE_HUNT } from './hunt';
import { GUILD_BOARD } from './guild';
import { HERO_FORGE } from './forge';
import { LARP_WEEKEND } from './weekend';

// Templates for teenage LARPers and game masters: running a live-action game, a character sheet, dice, a
// treasure hunt, a murder mystery... Each is a chat bot and a Mini App made to go together (a bundle), written
// once in English and Russian (see gameKit.ts). The two big ones, the dungeon RPG and the House Cup, are in games.ts.
//
// Games for young people, so they ask for a parent or guardian's contact when someone signs up for a real-world
// event, and the rules always start with safety.

export { LARP_RU };

const LARPS: Larp[] = [];

// The two with the most depth come first
LARPS.push(DUNGEON_RPG, HOUSE_CUP, MURDER_MYSTERY, TREASURE_HUNT, GUILD_BOARD, HERO_FORGE, LARP_WEEKEND);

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
