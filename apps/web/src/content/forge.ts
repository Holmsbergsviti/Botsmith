import type { FlowNode } from '@hob/flow';
import {
  closeButton,
  dice,
  faq,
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
  text,
  tr,
  when,
  type Larp,
  type Pair,
} from './gameKit';

// Hero Forge: a character sheet that lives in the chat, for a tabletop or live game.
//
// A player forges a hero: a name, rolled stats (with one reroll), a race and a class that each add to them, a
// trait, a pet and a motto. Then the sheet is theirs to use at the table: ability checks with real dice (and
// natural 20s and 1s), hit points to take damage and heal, a gear list shared with the Mini App, and level ups
// the game master unlocks with a code. Every finished hero is logged for the game master.
//
// To make your own, change the races, classes and the codes below.

const STATS = [
  { id: 'might', emoji: '💪', name: ['Might', 'Сила'] as Pair, what: ['Fighting, lifting, breaking things', 'Драки, поднятие тяжестей, ломание вещей'] as Pair },
  { id: 'agility', emoji: '🏃', name: ['Agility', 'Ловкость'] as Pair, what: ['Sneaking, dodging, shooting', 'Скрытность, уклонение, стрельба'] as Pair },
  { id: 'wits', emoji: '🧠', name: ['Wits', 'Ум'] as Pair, what: ['Puzzles, magic, noticing clues', 'Загадки, магия, поиск улик'] as Pair },
  { id: 'spirit', emoji: '🔮', name: ['Spirit', 'Дух'] as Pair, what: ['Courage, charm, healing', 'Смелость, обаяние, исцеление'] as Pair },
];
const stat = (id: string) => STATS.find((s) => s.id === id)!;
const statLabel = (id: string): Pair => [`${stat(id).emoji} ${stat(id).name[0]}`, `${stat(id).emoji} ${stat(id).name[1]}`];

interface Race {
  id: string;
  emoji: string;
  name: Pair;
  plus: string;
  hpBonus: number;
  perk: Pair;
}
const RACES: Race[] = [
  { id: 'human', emoji: '🧑', name: ['Human', 'Человек'], plus: 'spirit', hpBonus: 0, perk: ['Adaptable: you can try anything once', 'Приспособляемость: можно попробовать что угодно один раз'] },
  { id: 'elf', emoji: '🧝', name: ['Elf', 'Эльф'], plus: 'agility', hpBonus: 0, perk: ['Keen eyes: you notice what others miss', 'Зоркие глаза: вы замечаете то, что другие упускают'] },
  { id: 'dwarf', emoji: '🧔', name: ['Dwarf', 'Гном'], plus: 'might', hpBonus: 3, perk: ['Stout: +3 hit points', 'Крепость: +3 здоровья'] },
  { id: 'halfling', emoji: '🧒', name: ['Halfling', 'Полурослик'], plus: 'wits', hpBonus: 0, perk: ['Lucky: reroll a natural 1 once a session', 'Везучесть: раз за игру перебросьте единицу'] },
];

interface Klass {
  id: string;
  emoji: string;
  name: Pair;
  plus: string;
  hp: number;
  power: Pair;
  kit: Pair[];
}
const CLASSES: Klass[] = [
  { id: 'warrior', emoji: '⚔️', name: ['Warrior', 'Воин'], plus: 'might', hp: 12, power: ['Shield wall: once a session, block an attack aimed at an ally', 'Стена щитов: раз за игру отразите удар, нацеленный на союзника'], kit: [['A sword', 'Меч'], ['A shield', 'Щит'], ['A coil of rope', 'Моток верёвки']] },
  { id: 'mage', emoji: '🔮', name: ['Mage', 'Маг'], plus: 'wits', hp: 6, power: ['Spark: once a session, cast a spell that never misses', 'Искра: раз за игру наколдуйте заклинание, которое не промахивается'], kit: [['A staff', 'Посох'], ['A spellbook', 'Книга заклинаний'], ['A pot of ink', 'Склянка чернил']] },
  { id: 'rogue', emoji: '🗡️', name: ['Rogue', 'Плут'], plus: 'wits', hp: 8, power: ['Shadow step: once a session, slip away from any fight', 'Шаг в тени: раз за игру ускользните из любой драки'], kit: [['A dagger', 'Кинжал'], ['Lockpicks', 'Отмычки'], ['A dark cloak', 'Тёмный плащ']] },
  { id: 'cleric', emoji: '💚', name: ['Cleric', 'Лекарь'], plus: 'spirit', hp: 10, power: ['Healing hands: once a session, heal an ally for 6', 'Целительные руки: раз за игру вылечите союзника на 6'], kit: [['A mace', 'Булава'], ['A holy symbol', 'Священный символ'], ['Healing herbs', 'Целебные травы']] },
  { id: 'ranger', emoji: '🏹', name: ['Ranger', 'Следопыт'], plus: 'agility', hp: 9, power: ['Tracker: once a session, find the way through any wilderness', 'Следопыт: раз за игру найдите путь в любой глуши'], kit: [['A bow', 'Лук'], ['A quiver of arrows', 'Колчан со стрелами'], ['A map', 'Карта']] },
  { id: 'bard', emoji: '🎻', name: ['Bard', 'Бард'], plus: 'spirit', hp: 8, power: ['Inspire: once a session, give an ally +3 on a check', 'Вдохновение: раз за игру дайте союзнику +3 к проверке'], kit: [['A lute', 'Лютня'], ['A fancy hat', 'Нарядная шляпа'], ['A letter of introduction', 'Рекомендательное письмо']] },
];

const TRAITS = [
  { id: 'brave', emoji: '🦁', name: ['Brave', 'Смелый'] as Pair, line: ['Never leaves a friend behind.', 'Никогда не бросает друзей.'] as Pair },
  { id: 'cunning', emoji: '🦊', name: ['Cunning', 'Хитрый'] as Pair, line: ['Always has a plan B.', 'Всегда есть запасной план.'] as Pair },
  { id: 'kind', emoji: '🌻', name: ['Kind', 'Добрый'] as Pair, line: ['Helps without being asked.', 'Помогает, даже если не просят.'] as Pair },
  { id: 'curious', emoji: '🔭', name: ['Curious', 'Любопытный'] as Pair, line: ['Has to open every door.', 'Должен открыть каждую дверь.'] as Pair },
];
const PETS = [
  { id: 'wolf', label: ['🐺 Wolf pup', '🐺 Волчонок'] as Pair },
  { id: 'owl', label: ['🦉 Owl', '🦉 Сова'] as Pair },
  { id: 'cat', label: ['🐈 Cat', '🐈 Кошка'] as Pair },
  { id: 'dragon', label: ['🐉 Baby dragon', '🐉 Дракончик'] as Pair },
];

const MAX_LEVEL = 5;
const GM_PASSWORD = 'forge';
const LEVEL_CODES = Array.from({ length: MAX_LEVEL - 1 }, (_, i) => `LEVEL${i + 2}`);
const withEmoji = (e: string, p: Pair): Pair => [`${e} ${p[0]}`, `${e} ${p[1]}`];

/** What a hero's sheet shows */
const SHEET: Pair = [
  '{{emoji}} **{{name}}**\n__{{motto}}__\n\n{{racelabel}} · {{classlabel}} · level {{level}}\n❤️ HP **{{hp}}/{{maxhp}}**\n\n💪 Might **{{might}}**   🏃 Agility **{{agility}}**\n🧠 Wits **{{wits}}**   🔮 Spirit **{{spirit}}**\n\n✨ {{power}}\n{{traitlabel}}: __{{traitline}}__   {{petlabel}}',
  '{{emoji}} **{{name}}**\n__{{motto}}__\n\n{{racelabel}} · {{classlabel}} · уровень {{level}}\n❤️ Здоровье **{{hp}}/{{maxhp}}**\n\n💪 Сила **{{might}}**   🏃 Ловкость **{{agility}}**\n🧠 Ум **{{wits}}**   🔮 Дух **{{spirit}}**\n\n✨ {{power}}\n{{traitlabel}}: __{{traitline}}__   {{petlabel}}',
];

/** A stat is rolled as 2d4 minus 4, so from -2 to +4 */
const rollNodes = (): FlowNode[] =>
  STATS.flatMap((s, i) => {
    const next = i + 1 < STATS.length ? `rs_${STATS[i + 1]!.id}` : 'stats_msg';
    return [dice(`rs_${s.id}`, 2, 4, `r_${s.id}`, null, `rs_${s.id}_a`), setv(`rs_${s.id}_a`, s.id, 'set', `{{r_${s.id}}}`, `rs_${s.id}_b`), setv(`rs_${s.id}_b`, s.id, 'subtract', '4', next)];
  });

/** A stat check: a d20 plus the stat, with a line for a natural 20 or a natural 1 */
const checkNodes = (): FlowNode[] => [
  ...STATS.flatMap((s) => [
    dice(`ck_${s.id}`, 1, 20, 'd', null, `ck_${s.id}_a`),
    setv(`ck_${s.id}_a`, 'total', 'set', '{{d}}', `ck_${s.id}_b`),
    setv(`ck_${s.id}_b`, 'total', 'add', `{{${s.id}}}`, 'ck_crit', [`🎲 d20 **{{d}}** + ${s.name[0]} {{${s.id}}} = **{{total}}**`, `🎲 d20 **{{d}}** + ${s.name[1]} {{${s.id}}} = **{{total}}**`]),
  ]),
  when('ck_crit', 'd', 'equals', '20', 'ck_nat20', 'ck_crit2'),
  when('ck_crit2', 'd', 'equals', '1', 'ck_nat1'),
  m('ck_nat20', ['✨ **Natural 20!** Something amazing happens.', '✨ **Натуральная 20!** Происходит что-то потрясающее.']),
  m('ck_nat1', ['💥 **Natural 1…** Something goes wrong. (Halflings may reroll!)', '💥 **Натуральная 1…** Что-то идёт не так. (Полурослики могут перебросить!)']),
];

const flow: FlowNode[] = [
  start('/start', ['Open my hero', 'Открыть моего героя'], 'boot'),
  start('/sheet', ['My character sheet', 'Лист моего персонажа'], 'sheet', 'sheet_cmd'),
  start('/check', ['Roll an ability check', 'Бросить проверку'], 'check', 'check_cmd'),
  start('/hp', ['My hit points', 'Моё здоровье'], 'hp', 'hp_cmd'),
  start('/gear', ['My gear', 'Моё снаряжение'], 'gear', 'gear_cmd'),
  start('/levelup', ['Level up', 'Повысить уровень'], 'levelup', 'level_cmd'),
  start('/roll', ['Roll a d20', 'Бросить d20'], 'quick', 'roll_cmd'),
  start('/new', ['Forge a new hero', 'Создать нового героя'], 'new_ask', 'new_cmd'),
  start('/gm', ['Game master tools', 'Для ведущего'], 'gm_ask', 'gm_cmd'),

  when('boot', 'name', 'exists', '', 'back', 'intro'),
  m('back', ['Welcome back, **{{name}}**! {{racelabel}} · {{classlabel}} · level {{level}} · ❤️ {{hp}}/{{maxhp}}', 'С возвращением, **{{name}}**! {{racelabel}} · {{classlabel}} · уровень {{level}} · ❤️ {{hp}}/{{maxhp}}'], undefined, 'hud'),
  m('intro', ['⚒️ **Hero Forge**\n\nBuild a hero you will want to play: a name, rolled stats, a race, a class, a trait and a pet. Then use your sheet at the table: ability checks with real dice, hit points, gear and level ups.\n\nYour hero is saved in the chat.', '⚒️ **Кузница героев**\n\nСоздайте героя, за которого захочется играть: имя, броски характеристик, раса, класс, черта характера и питомец. Потом пользуйтесь листом за столом: проверки на настоящих кубиках, здоровье, снаряжение и повышение уровня.\n\nГерой сохраняется в чате.'], [
    { id: 'forge', label: ['🔨 Forge a hero', '🔨 Создать героя'], next: 'ask_name' },
    { id: 'app', label: ['📱 The codex', '📱 Кодекс'], app: true },
  ]),
  m('new_ask', ['Forge a new hero? This replaces your current one. (Your gear list stays: remove what you do not need.)', 'Создать нового героя? Он заменит текущего. (Список снаряжения останется: уберите из него лишнее.)'], [
    { id: 'yes', label: ['🔨 Yes, forge', '🔨 Да, создать'], next: 'ask_name' },
    { id: 'no', label: ['⬅️ Keep my hero', '⬅️ Оставить героя'], next: 'keep' },
  ]),
  m('keep', ['Your hero stays. 🙂', 'Ваш герой остаётся. 🙂']),

  // 1. A name, and the stats rolled by fate
  q('ask_name', ["What is your hero's name?", 'Как зовут вашего героя?'], 'name', 'text', 'clear'),
  setv('clear', 'rerolled', 'set', '', 'roll_msg'),
  m('roll_msg', ['Nice to meet you, {{name}}! Fate rolls your stats… 🎲', 'Приятно познакомиться, {{name}}! Судьба бросает кубики для ваших характеристик… 🎲'], undefined, 'rs_might'),
  ...rollNodes(),
  m('stats_msg', ['🎲 **Your stats**\n💪 Might **{{might}}**   🏃 Agility **{{agility}}**\n🧠 Wits **{{wits}}**   🔮 Spirit **{{spirit}}**\n\nA stat is 2d4 − 4, from −2 to +4. Keep them, or reroll once.', '🎲 **Ваши характеристики**\n💪 Сила **{{might}}**   🏃 Ловкость **{{agility}}**\n🧠 Ум **{{wits}}**   🔮 Дух **{{spirit}}**\n\nХарактеристика — это 2d4 − 4, от −2 до +4. Оставьте их или перебросьте один раз.'], [
    { id: 'keep', label: ['✅ Keep these', '✅ Оставить'], next: 'pick_race' },
    { id: 'reroll', label: ['🔁 Reroll (once)', '🔁 Перебросить (один раз)'], next: 'reroll' },
  ]),
  when('reroll', 'rerolled', 'exists', '', 'reroll_no', 'reroll_do'),
  m('reroll_no', ['You already used your reroll. These are your stats.', 'Вы уже использовали перебросок. Это ваши характеристики.'], [{ id: 'keep', label: ['✅ Keep these', '✅ Оставить'], next: 'pick_race' }]),
  setv('reroll_do', 'rerolled', 'set', '1', 'rs_might'),

  // 2. A race: +1 to a stat, a perk
  m('pick_race', ['Choose your race:\n\n🧑 Human: +1 Spirit\n🧝 Elf: +1 Agility\n🧔 Dwarf: +1 Might and +3 hit points\n🧒 Halfling: +1 Wits', 'Выберите расу:\n\n🧑 Человек: +1 к Духу\n🧝 Эльф: +1 к Ловкости\n🧔 Гном: +1 к Силе и +3 здоровья\n🧒 Полурослик: +1 к Уму'], RACES.map((r) => ({ id: r.id, label: withEmoji(r.emoji, r.name), next: `rc_${r.id}` }))),
  ...RACES.flatMap((r) => [
    setv(`rc_${r.id}`, 'race', 'set', tr(r.id, r.id), `rcl_${r.id}`),
    setv(`rcl_${r.id}`, 'racelabel', 'set', '{{last_choice}}', `rcs_${r.id}`),
    setv(`rcs_${r.id}`, r.plus, 'add', '1', `rch_${r.id}`, [`${stat(r.plus).emoji} +1 ${stat(r.plus).name[0]} from your race. ${r.perk[0]}.`, `${stat(r.plus).emoji} +1 к ${stat(r.plus).name[1]} от вашей расы. ${r.perk[1]}.`]),
    setv(`rch_${r.id}`, 'hpbonus', 'set', String(r.hpBonus), 'pick_class'),
  ]),

  // 3. A class: +1 to a stat, hit points, a power, and a starting kit
  m('pick_class', ['Choose your class:\n\n⚔️ Warrior: 12 HP, +1 Might\n🔮 Mage: 6 HP, +1 Wits\n🗡️ Rogue: 8 HP, +1 Wits\n💚 Cleric: 10 HP, +1 Spirit\n🏹 Ranger: 9 HP, +1 Agility\n🎻 Bard: 8 HP, +1 Spirit', 'Выберите класс:\n\n⚔️ Воин: 12 здоровья, +1 к Силе\n🔮 Маг: 6 здоровья, +1 к Уму\n🗡️ Плут: 8 здоровья, +1 к Уму\n💚 Лекарь: 10 здоровья, +1 к Духу\n🏹 Следопыт: 9 здоровья, +1 к Ловкости\n🎻 Бард: 8 здоровья, +1 к Духу'], CLASSES.map((c) => ({ id: c.id, label: withEmoji(c.emoji, c.name), next: `cl_${c.id}` }))),
  ...CLASSES.flatMap((c) => [
    setv(`cl_${c.id}`, 'class', 'set', tr(c.id, c.id), `cll_${c.id}`),
    setv(`cll_${c.id}`, 'classlabel', 'set', '{{last_choice}}', `cle_${c.id}`),
    setv(`cle_${c.id}`, 'emoji', 'set', c.emoji, `cls_${c.id}`),
    setv(`cls_${c.id}`, c.plus, 'add', '1', `clh_${c.id}`, [`${stat(c.plus).emoji} +1 ${stat(c.plus).name[0]} from your class.`, `${stat(c.plus).emoji} +1 к ${stat(c.plus).name[1]} от вашего класса.`]),
    setv(`clh_${c.id}`, 'maxhp', 'set', String(c.hp), `clm_${c.id}`),
    setv(`clm_${c.id}`, 'maxhp', 'add', '{{might}}', `clb_${c.id}`, undefined, { min: 4 }),
    setv(`clb_${c.id}`, 'maxhp', 'add', '{{hpbonus}}', `clp_${c.id}`),
    setv(`clp_${c.id}`, 'power', 'set', t(c.power), `clk_${c.id}`),
    ...c.kit.map((item, i) => listAdd(i ? `clk_${c.id}_${i}` : `clk_${c.id}`, ['Gear', 'Gear'], item, [`🎒 ${item[0]} added to your gear.`, `🎒 ${item[1]} добавлено в снаряжение.`], i + 1 < c.kit.length ? `clk_${c.id}_${i + 1}` : 'cl_hp')),
  ]),
  setv('cl_hp', 'hp', 'set', '{{maxhp}}', 'pick_trait'),

  // 4. A trait, a pet, a motto
  m('pick_trait', ['What is your hero like?', 'Каков ваш герой?'], TRAITS.map((x) => ({ id: x.id, label: withEmoji(x.emoji, x.name), next: `tt_${x.id}` }))),
  ...TRAITS.flatMap((x) => [setv(`tt_${x.id}`, 'traitlabel', 'set', '{{last_choice}}', `ttl_${x.id}`), setv(`ttl_${x.id}`, 'traitline', 'set', t(x.line), 'pick_pet')]),
  m('pick_pet', ['Every hero needs a friend. Choose a pet:', 'Каждому герою нужен друг. Выберите питомца:'], PETS.map((p) => ({ id: p.id, label: p.label, next: `pt_${p.id}` }))),
  ...PETS.map((p) => setv(`pt_${p.id}`, 'petlabel', 'set', '{{last_choice}}', 'ask_motto')),
  q('ask_motto', ['Give your hero a motto, a short saying they live by:', 'Дайте герою девиз, короткую фразу, которой он живёт:'], 'motto', 'text', 'lvl1'),

  // The hero is ready: logged for the game master, and shown
  setv('lvl1', 'level', 'set', '1', 'done_form'),
  form('done_form', ['Characters', 'Персонажи'], ['name', 'racelabel', 'classlabel', 'might', 'agility', 'wits', 'spirit', 'maxhp', 'traitlabel'], 'done_notify'),
  notify('done_notify', ['⚒️ New hero: {{name}}, {{racelabel}} {{classlabel}}', '⚒️ Новый герой: {{name}}, {{racelabel}} {{classlabel}}'], 'forged'),
  m('forged', ['⚒️ **Your hero is forged!**', '⚒️ **Ваш герой создан!**'], undefined, 'sheet_first'),
  m('sheet_first', SHEET, undefined, 'hud'),
  // The phone's keyboard buttons
  m('hud', ['The buttons under your keyboard are always here: 📜 sheet, 🎲 check, ❤️ HP, 🎒 gear, ⬆️ level up.', 'Кнопки под клавиатурой всегда с вами: 📜 лист, 🎲 проверка, ❤️ здоровье, 🎒 снаряжение, ⬆️ уровень.'], [
    { id: 'sheet', label: ['📜 Sheet', '📜 Лист'], next: 'sheet' },
    { id: 'check', label: ['🎲 Check', '🎲 Проверка'], next: 'check' },
    { id: 'hp', label: ['❤️ HP', '❤️ Здоровье'], next: 'hp' },
    { id: 'gear', label: ['🎒 Gear', '🎒 Снаряжение'], next: 'gear' },
    { id: 'level', label: ['⬆️ Level up', '⬆️ Уровень'], next: 'levelup' },
  ], undefined, { keyboard: true }),

  m('sheet', SHEET),

  // An ability check
  m('check', ['🎲 **Which ability?**\nYou roll a d20 and add it.', '🎲 **Какая характеристика?**\nВы бросаете d20 и прибавляете её.'], STATS.map((s) => ({ id: s.id, label: statLabel(s.id), next: `ck_${s.id}` }))),
  ...checkNodes(),
  dice('quick', 1, 20, 'r', ['🎲 d20: **{{r}}**', '🎲 d20: **{{r}}**']),

  // Hit points
  m('hp', ['❤️ **{{hp}}/{{maxhp}}** hit points', '❤️ Здоровье: **{{hp}}/{{maxhp}}**'], [
    { id: 'dmg', label: ['💔 Take damage', '💔 Получить урон'], next: 'dmg_q' },
    { id: 'heal', label: ['💚 Heal', '💚 Лечение'], next: 'heal_q' },
    { id: 'rest', label: ['🌙 Full rest', '🌙 Полный отдых'], next: 'rest' },
  ]),
  q('dmg_q', ['How much damage?', 'Сколько урона?'], 'amt', 'number', 'dmg'),
  setv('dmg', 'hp', 'subtract', '{{amt}}', 'dmg_chk', ['💔 −{{amt}}. ❤️ {{hp}}/{{maxhp}}', '💔 −{{amt}}. ❤️ {{hp}}/{{maxhp}}'], { min: 0 }),
  when('dmg_chk', 'hp', 'equals', '0', 'down'),
  m('down', ['☠️ **You are down!** Tell your game master.', '☠️ **Вы повержены!** Скажите об этом ведущему.']),
  q('heal_q', ['How much healing?', 'Сколько лечения?'], 'amt', 'number', 'heal'),
  setv('heal', 'hp', 'add', '{{amt}}', undefined, ['💚 +{{amt}}. ❤️ {{hp}}/{{maxhp}}', '💚 +{{amt}}. ❤️ {{hp}}/{{maxhp}}'], { max: '{{maxhp}}' }),
  setv('rest', 'hp', 'set', '{{maxhp}}', undefined, ['🌙 You rest. ❤️ {{hp}}/{{maxhp}}', '🌙 Вы отдыхаете. ❤️ {{hp}}/{{maxhp}}']),

  // Gear
  listShow('gear', ['Gear', 'Gear'], ['🎒 Your gear', '🎒 Ваше снаряжение'], ['Nothing yet. Add what you find or buy.', 'Пока ничего. Добавляйте то, что находите или покупаете.'], 'gear_more'),
  m('gear_more', ['Add something to your gear?', 'Добавить что-нибудь в снаряжение?'], [{ id: 'add', label: ['➕ Add an item', '➕ Добавить предмет'], next: 'item_q' }]),
  q('item_q', ['What is the item?', 'Что это за предмет?'], 'item', 'text', 'item_add'),
  { id: 'item_add', type: 'listAdd', list: tr('Gear', 'Gear'), text: tr('{{item}}', '{{item}}'), successText: tr('🎒 Added to your gear.', '🎒 Добавлено в снаряжение.') },

  // Levelling up: the game master gives the code for the next level
  when('levelup', 'level', 'gt', String(MAX_LEVEL - 1), 'lv_max', 'lv_next'),
  m('lv_max', ['You are at the top level. 🏆', 'Вы на самом высоком уровне. 🏆']),
  setv('lv_next', 'nextlvl', 'set', '{{level}}', 'lv_next2'),
  setv('lv_next2', 'nextlvl', 'add', '1', 'lv_q'),
  q('lv_q', ['Ask your game master for the level-up code and type it:', 'Попросите у ведущего код повышения уровня и введите его:'], 'lvcode', 'text', 'lv_chk'),
  when('lv_chk', 'lvcode', 'equals', 'LEVEL{{nextlvl}}', 'lv_pick', 'lv_bad'),
  m('lv_bad', ['That is not the code for your next level. Ask your game master.', 'Это не код вашего следующего уровня. Спросите ведущего.']),
  m('lv_pick', ['⬆️ **Level up!** Choose an ability to raise by 1:', '⬆️ **Новый уровень!** Выберите, какую характеристику повысить на 1:'], STATS.map((s) => ({ id: s.id, label: statLabel(s.id), next: `lu_${s.id}` }))),
  ...STATS.map((s) => setv(`lu_${s.id}`, s.id, 'add', '1', 'lu_level')),
  setv('lu_level', 'level', 'add', '1', 'lu_hp'),
  setv('lu_hp', 'maxhp', 'add', '4', 'lu_full'),
  setv('lu_full', 'hp', 'set', '{{maxhp}}', undefined, ['🎉 **Level {{level}}!** ❤️ {{maxhp}} max, fully healed.', '🎉 **Уровень {{level}}!** ❤️ максимум {{maxhp}}, здоровье восстановлено.']),

  // For the game master
  q('gm_ask', ['Game master password:', 'Пароль ведущего:'], 'gmpass', 'text', 'gm_check'),
  when('gm_check', 'gmpass', 'equals', GM_PASSWORD, 'gm_view', 'gm_no'),
  m('gm_no', ['That is not the password.', 'Это не тот пароль.']),
  m('gm_view', [
    `🎬 **Game master**\n\n**Level-up codes** (give one when a hero has earned the next level): ${LEVEL_CODES.join(', ')}\n\nEvery new hero is logged under Submissions as Characters, and you are notified.\n\n**Stats:** 2d4 − 4 each (−2 to +4), one reroll. Race and class add +1 each. HP = class + Might + race.`,
    `🎬 **Ведущий**\n\n**Коды повышения уровня** (выдавайте, когда герой заслужил следующий уровень): ${LEVEL_CODES.join(', ')}\n\nКаждый новый герой записывается в «Заявки» как «Персонажи», и вам приходит уведомление.\n\n**Характеристики:** по 2d4 − 4 (от −2 до +4), один перебросок. Раса и класс добавляют по +1. Здоровье = класс + Сила + раса.`,
  ]),
];

export const HERO_FORGE: Larp = {
  id: 'character_creator',
  name: ['Hero Forge', 'Кузница героев'],
  emoji: '⚒️',
  description: [
    'Forge a hero (name, rolled stats with a reroll, race, class, trait, pet, motto), then use the sheet at the table: ability checks with natural 20s, hit points, a gear list and level ups unlocked by the game master.',
    'Создайте героя (имя, броски характеристик с пересбросом, раса, класс, черта, питомец, девиз), а потом пользуйтесь листом за столом: проверки с натуральными 20, здоровье, список снаряжения и повышение уровня по коду ведущего.',
  ],
  appDescription: ['The codex of races, classes and traits, what the stats mean, your gear list and notes, and how many heroes have been forged.', 'Кодекс рас, классов и черт, что значат характеристики, ваш список снаряжения и заметки и сколько героев уже создано.'],
  flow,
  app: (withChat) => ({
    version: 1,
    buttonText: tr('The codex', 'Кодекс'),
    accent: '#4338CA',
    blocks: [
      header(['Hero Forge', 'Кузница героев'], ['Forge a hero. Play the story.', 'Создайте героя. Сыграйте историю.']),
      text('how', ['Forge your hero in the chat with the bot, then keep the sheet there: it rolls your checks, tracks your hit points and keeps your gear. This is the codex: everything you can choose.', 'Создайте героя в чате с ботом и храните лист там: он бросает ваши проверки, считает здоровье и хранит снаряжение. Это кодекс: всё, что можно выбрать.']),
      list('races', ['The races', 'Расы'], RACES.map((r) => ({ emoji: r.emoji, title: r.name, text: [`+1 ${stat(r.plus).name[0]}. ${r.perk[0]}`, `+1 к ${stat(r.plus).name[1]}. ${r.perk[1]}`] as Pair }))),
      list('classes', ['The classes', 'Классы'], CLASSES.map((c) => ({ emoji: c.emoji, title: c.name, text: [`${c.hp} HP, +1 ${stat(c.plus).name[0]}. ${c.power[0]}`, `${c.hp} здоровья, +1 к ${stat(c.plus).name[1]}. ${c.power[1]}`] as Pair }))),
      list('traits', ['The traits', 'Черты характера'], TRAITS.map((x) => ({ emoji: x.emoji, title: x.name, text: x.line }))),
      rows('stats', ['What the stats are for', 'Для чего нужны характеристики'], STATS.map((s) => [withEmoji(s.emoji, s.name), s.what] as [Pair, Pair])),
      faq('fq', ['How it works', 'Как это работает'], [
        [['How are stats rolled?', 'Как бросаются характеристики?'], ['Each stat is 2d4 minus 4, so from −2 to +4. You may reroll all of them once. Your race and class then add +1 each.', 'Каждая характеристика — это 2d4 минус 4, то есть от −2 до +4. Можно один раз перебросить все. Потом раса и класс добавляют по +1.']],
        [['What is an ability check?', 'Что такое проверка?'], ['Roll a d20 and add the stat. The game master tells you the number to beat. A natural 20 is something amazing, a natural 1 is a mess.', 'Бросьте d20 и прибавьте характеристику. Ведущий называет число, которое нужно побить. Натуральная 20 — нечто потрясающее, натуральная 1 — беда.']],
        [['How do I level up?', 'Как повысить уровень?'], ['Ask your game master for the code of your next level (up to level 5). You raise one stat by 1 and gain 4 hit points.', 'Попросите у ведущего код следующего уровня (до 5-го). Вы повышаете одну характеристику на 1 и получаете 4 здоровья.']],
      ]),
      { id: 'gear', type: 'mylist', title: tr('Your gear', 'Ваше снаряжение'), list: 'Gear', placeholder: tr('Add an item…', 'Добавьте предмет…') },
      { id: 'notes', type: 'mylist', title: tr('Your hero notes', 'Заметки о герое'), list: 'Hero notes', placeholder: tr('Write a note…', 'Напишите заметку…') },
      progress('hf', ['Heroes forged', 'Создано героев'], 20, ['Characters', 'Персонажи']),
      ...closeButton(withChat),
    ],
  }),
};
