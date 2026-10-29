import type { FlowNode } from '@hob/flow';
import {
  NAME,
  SOON,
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
  tag,
  text,
  tr,
  when,
  type Larp,
  type Pair,
} from './gameKit';

// Two games with some depth, built from the game blocks.
//
// 1. The dungeon RPG: a hero who lives in the chat. Class, hit points, attack, gold, potions, XP and level are
//    saved between visits; eight rooms with random monsters, chests and traps; real dice in every fight; a camp
//    to rest and shop in; level-ups; a dragon at the end and a Hall of Fame. The buttons on the phone's keyboard
//    work from anywhere (sheet, backpack, potion, camp).
// 2. The House Cup: players are sorted into four houses and hunt for hidden tokens around the venue. A code on
//    each token is worth a point for the player's house, once per player, and the Mini App shows the live
//    scoreboard (it counts the points each house has been given).

// ---- 1. The dungeon RPG ----

const CLASSES = [
  { id: 'warrior', label: ['⚔️ Warrior', '⚔️ Воин'] as Pair, hp: 30, atk: 3, blurb: ['Tough and steady. The most hit points.', 'Крепкий и надёжный. Больше всего здоровья.'] as Pair },
  { id: 'mage', label: ['🔮 Mage', '🔮 Маг'] as Pair, hp: 20, atk: 5, blurb: ['Hits hardest, but fragile.', 'Бьёт сильнее всех, но хрупок.'] as Pair },
  { id: 'rogue', label: ['🗡️ Rogue', '🗡️ Плут'] as Pair, hp: 24, atk: 4, blurb: ['Quick and balanced.', 'Быстрый и уравновешенный.'] as Pair },
  { id: 'cleric', label: ['💚 Cleric', '💚 Лекарь'] as Pair, hp: 28, atk: 2, blurb: ['Sturdy, with a gentle touch.', 'Стойкий, с лёгкой рукой.'] as Pair },
];

interface Monster {
  id: string;
  emoji: string;
  name: Pair;
  hp: number;
  ac: number;
  bonus: number;
  xp: number;
  gold: number;
  weight: number;
  intro: Pair;
}
const MONSTERS: Monster[] = [
  { id: 'goblin', emoji: '👺', name: ['Goblin', 'Гоблин'], hp: 8, ac: 8, bonus: 0, xp: 10, gold: 4, weight: 22, intro: ['A goblin leaps from the shadows, waving a rusty dagger!', 'Из тени выпрыгивает гоблин и размахивает ржавым кинжалом!'] },
  { id: 'wolf', emoji: '🐺', name: ['Cave Wolf', 'Пещерный волк'], hp: 10, ac: 9, bonus: 1, xp: 14, gold: 2, weight: 18, intro: ['Yellow eyes glow in the dark. A cave wolf growls and circles you.', 'Во тьме светятся жёлтые глаза. Пещерный волк рычит и кружит вокруг вас.'] },
  { id: 'skeleton', emoji: '💀', name: ['Skeleton Guard', 'Скелет-страж'], hp: 12, ac: 10, bonus: 1, xp: 18, gold: 6, weight: 18, intro: ['Bones rattle as a skeleton guard raises its shield.', 'Гремят кости: скелет-страж поднимает щит.'] },
  { id: 'slime', emoji: '🟢', name: ['Acid Slime', 'Кислотная слизь'], hp: 14, ac: 7, bonus: 0, xp: 15, gold: 3, weight: 14, intro: ['The floor wobbles. An acid slime oozes toward you, hissing.', 'Пол дрожит. Кислотная слизь с шипением ползёт к вам.'] },
  { id: 'bandit', emoji: '👻', name: ['Ghost Bandit', 'Призрак-разбойник'], hp: 14, ac: 11, bonus: 2, xp: 22, gold: 12, weight: 10, intro: ['A ghost bandit flickers into view. "Your gold or your life!"', 'Появляется призрак-разбойник: «Кошелёк или жизнь!»'] },
];
const DRAGON: Monster = { id: 'dragon', emoji: '🐉', name: ['Ashen Dragon', 'Пепельный дракон'], hp: 45, ac: 12, bonus: 3, xp: 120, gold: 100, weight: 0, intro: ['🔥 The Ashen Dragon unfolds from a mountain of coins and opens its burning eyes. This is it.', '🔥 Пепельный дракон поднимается с горы монет и открывает пылающие глаза. Вот он, финал.'] };

const label = (mo: Monster): Pair => [`${mo.emoji} ${mo.name[0]}`, `${mo.emoji} ${mo.name[1]}`];

/** The blocks that set the monster being fought (its name, hit points, armour, bonus damage, rewards), then show its intro and start the fight */
function monsterNodes(mo: Monster, boss: boolean): FlowNode[] {
  const p = `mon_${mo.id}`;
  return [
    setv(`${p}_1`, 'ename', 'set', t(label(mo)), `${p}_2`),
    setv(`${p}_2`, 'ehp', 'set', String(mo.hp), `${p}_3`),
    setv(`${p}_3`, 'eac', 'set', String(mo.ac), `${p}_4`),
    setv(`${p}_4`, 'ebonus', 'set', String(mo.bonus), `${p}_5`),
    setv(`${p}_5`, 'exp', 'set', String(mo.xp), `${p}_6`),
    setv(`${p}_6`, 'egold', 'set', String(mo.gold), `${p}_7`),
    setv(`${p}_7`, 'isboss', 'set', boss ? '1' : '0', `${p}_8`),
    setv(`${p}_8`, 'fighting', 'set', '1', `${p}_intro`),
    m(`${p}_intro`, mo.intro, undefined, 'fight'),
  ];
}

/** The XP above which a hero levels up, and the level they must be at to do so */
const LEVELS = [
  { xp: 29, from: '1' },
  { xp: 79, from: '2' },
  { xp: 159, from: '3' },
];

const dungeonFlow: FlowNode[] = [
  start('/start', ['Enter the Crypt of Ashes', 'Войти в Склеп Пепла'], 'boot'),
  start('/new', ['Start a new hero', 'Начать с новым героем'], 'welcome', 'new_cmd'),
  start('/sheet', ['Show my hero', 'Показать моего героя'], 'sheet', 'sheet_cmd'),
  start('/bag', ['Open my backpack', 'Открыть рюкзак'], 'bag', 'bag_cmd'),
  start('/camp', ['Go to camp', 'Вернуться в лагерь'], 'to_camp', 'camp_cmd'),

  // A hero who already exists is picked up where they left off
  when('boot', 'name', 'exists', '', 'again', 'welcome'),
  m('again', ['**Welcome back, {{name}}!** ⚔️\nLevel {{lvl}} {{class}} · ❤️ {{hp}}/{{maxhp}} · 🪙 {{gold}} · 🗺️ room {{room}} of 8', '**С возвращением, {{name}}!** ⚔️\nУровень {{lvl}}, {{class}} · ❤️ {{hp}}/{{maxhp}} · 🪙 {{gold}} · 🗺️ комната {{room}} из 8'], [
    { id: 'go', label: ['▶️ Continue', '▶️ Продолжить'], next: 'ready' },
    { id: 'new', label: ['🆕 New hero', '🆕 Новый герой'], next: 'welcome' },
    { id: 'app', label: ['📱 Bestiary and tips', '📱 Бестиарий и советы'], app: true },
  ]),
  m('welcome', ['🕯️ **CRYPT OF ASHES** 🕯️\n\n__A text RPG that lives in this chat.__ Your hero, gold and level are saved, so you can play a little at a time. Eight rooms. One dragon.\n\nPick your class:', '🕯️ **СКЛЕП ПЕПЛА** 🕯️\n\n__Текстовая RPG, которая живёт в этом чате.__ Герой, золото и уровень сохраняются, так что можно играть понемногу. Восемь комнат. Один дракон.\n\nВыберите класс:'], [
    ...CLASSES.map((c) => ({ id: c.id, label: c.label, next: `cls_${c.id}` })),
    { id: 'app', label: ['📱 Class guide', '📱 Справочник классов'], app: true },
  ]),
  ...CLASSES.flatMap((c) => [
    setv(`cls_${c.id}`, 'class', 'set', '{{last_choice}}', `mhp_${c.id}`),
    setv(`mhp_${c.id}`, 'maxhp', 'set', String(c.hp), `atk_${c.id}`),
    setv(`atk_${c.id}`, 'atk', 'set', String(c.atk), 'init1'),
  ]),
  setv('init1', 'hp', 'set', '{{maxhp}}', 'init2'),
  setv('init2', 'gold', 'set', '5', 'init3'),
  setv('init3', 'potions', 'set', '2', 'init4'),
  setv('init4', 'xp', 'set', '0', 'init5'),
  setv('init5', 'lvl', 'set', '1', 'init6'),
  setv('init6', 'room', 'set', '0', 'init7'),
  setv('init7', 'kills', 'set', '0', 'init8'),
  setv('init8', 'fighting', 'set', '0', 'ask_name'),
  q('ask_name', ["What is your hero's name?", 'Как зовут вашего героя?'], 'name', 'text', 'ready'),
  // The phone's keyboard buttons: they work from anywhere in the game
  m('ready', ['**{{name}} the {{class}}** steps into the Crypt of Ashes. 🕯️\n\nThe buttons under your keyboard work any time: 📜 your sheet, 🎒 your backpack, 🧪 a potion.\n\nPress **⛺ Camp** to begin.', '**{{name}}, {{class}},** входит в Склеп Пепла. 🕯️\n\nКнопки под клавиатурой работают всегда: 📜 лист героя, 🎒 рюкзак, 🧪 зелье.\n\nНажмите **⛺ Лагерь**, чтобы начать.'], [
    { id: 'sheet', label: ['📜 Sheet', '📜 Лист'], next: 'sheet' },
    { id: 'bag', label: ['🎒 Backpack', '🎒 Рюкзак'], next: 'bag' },
    { id: 'quaff', label: ['🧪 Potion', '🧪 Зелье'], next: 'quaff' },
    { id: 'camp', label: ['⛺ Camp', '⛺ Лагерь'], next: 'to_camp' },
  ], undefined, { keyboard: true }),

  m('sheet', ['📜 **{{name}}** the {{class}}, level {{lvl}}\n❤️ {{hp}}/{{maxhp}}   ⚔️ +{{atk}}\n🪙 {{gold}} gold   ✨ {{xp}} XP\n🧪 {{potions}} potions   ☠️ {{kills}} kills\n🗺️ Room {{room}} of 8', '📜 **{{name}}**, {{class}}, уровень {{lvl}}\n❤️ {{hp}}/{{maxhp}}   ⚔️ +{{atk}}\n🪙 {{gold}} золота   ✨ {{xp}} опыта\n🧪 Зелий: {{potions}}   ☠️ Побед: {{kills}}\n🗺️ Комната {{room}} из 8']),
  listShow('bag', ['Backpack', 'Backpack'], ['🎒 Your backpack', '🎒 Ваш рюкзак'], ['Empty. Loot from chests ends up here.', 'Пусто. Добыча из сундуков попадает сюда.']),
  when('quaff', 'potions', 'gt', '0', 'quaff1', 'nopotion'),
  setv('quaff1', 'potions', 'subtract', '1', 'quaff2'),
  setv('quaff2', 'hp', 'add', '12', undefined, ['🧪 You drink a potion. ❤️ {{hp}}/{{maxhp}}', '🧪 Вы выпиваете зелье. ❤️ {{hp}}/{{maxhp}}'], { max: '{{maxhp}}' }),
  m('nopotion', ['No potions left. Buy one at camp for 10 🪙.', 'Зелий не осталось. Купите одно в лагере за 10 🪙.']),

  // Camp: rest, shop, go deeper. Not in the middle of a fight, though: running to camp would skip the flee roll
  when('to_camp', 'fighting', 'equals', '1', 'no_camp', 'camp'),
  m('no_camp', ["You can't rest in the middle of a fight! Win it or flee.", 'Нельзя отдыхать посреди боя! Победите или бегите.'], undefined, 'fight'),
  // An old fight message tapped after the fight was won, lost or fled
  m('no_fight', ['That fight is over.', 'Этот бой уже окончен.'], [{ id: 'camp', label: ['⛺ Camp', '⛺ Лагерь'], next: 'to_camp' }]),
  m('camp', ['⛺ **Camp** · room {{room}} of 8\n❤️ {{hp}}/{{maxhp}}   🪙 {{gold}}   🧪 {{potions}}\n\nThe fire crackles. What now?', '⛺ **Лагерь** · комната {{room}} из 8\n❤️ {{hp}}/{{maxhp}}   🪙 {{gold}}   🧪 {{potions}}\n\nКостёр потрескивает. Что дальше?'], [
    { id: 'go', label: ['🕯️ Go deeper', '🕯️ Идти глубже'], next: 'explore' },
    { id: 'buy', label: ['🧪 Buy a potion · 10 🪙', '🧪 Купить зелье · 10 🪙'], next: 'buy' },
    { id: 'rest', label: ['🛌 Rest (heal 8)', '🛌 Отдохнуть (+8 здоровья)'], next: 'rest' },
    { id: 'app', label: ['📱 Bestiary and tips', '📱 Бестиарий и советы'], app: true },
  ]),
  when('buy', 'gold', 'gt', '9', 'buy1', 'broke'),
  setv('buy1', 'gold', 'subtract', '10', 'buy2'),
  setv('buy2', 'potions', 'add', '1', 'camp', ['🧪 You buy a potion. 🪙 {{gold}} left.', '🧪 Вы покупаете зелье. Осталось 🪙 {{gold}}.']),
  m('broke', ['Not enough gold. A potion costs 10 🪙.', 'Не хватает золота. Зелье стоит 10 🪙.'], undefined, 'camp'),
  setv('rest', 'hp', 'add', '8', 'camp', ['🛌 You rest by the fire. ❤️ {{hp}}/{{maxhp}}', '🛌 Вы отдыхаете у костра. ❤️ {{hp}}/{{maxhp}}'], { max: '{{maxhp}}' }),

  // Going deeper: a random room, or the dragon in the last one
  when('explore', 'fighting', 'equals', '1', 'no_camp', 'explore2'),
  setv('explore2', 'room', 'add', '1', 'roomcheck', ['🕯️ **Room {{room}}**', '🕯️ **Комната {{room}}**']),
  when('roomcheck', 'room', 'gt', '7', 'mon_dragon_1', 'enc'),
  // Most rooms hold a monster (which one is a second roll), some a chest, a few a trap
  {
    id: 'enc',
    type: 'random',
    branches: [
      { id: 'monster', label: 'Monster', weight: 82, next: 'enc_monster' },
      { id: 'chest', label: 'Chest', weight: 10, next: 'chest' },
      { id: 'trap', label: 'Trap', weight: 8, next: 'trap' },
    ],
  },
  { id: 'enc_monster', type: 'random', branches: MONSTERS.map((mo) => ({ id: mo.id, label: mo.name[0], weight: mo.weight, next: `mon_${mo.id}_1` })) },
  ...MONSTERS.flatMap((mo) => monsterNodes(mo, false)),
  ...monsterNodes(DRAGON, true),

  // A chest: gold, a potion, or a trinket for the backpack
  m('chest', ['📦 **A chest!** You pry the lid open…', '📦 **Сундук!** Вы приподнимаете крышку…'], undefined, 'chest_roll'),
  {
    id: 'chest_roll',
    type: 'random',
    branches: [
      { id: 'gold', label: 'Gold', weight: 50, next: 'chest_gold' },
      { id: 'potion', label: 'Potion', weight: 30, next: 'chest_potion' },
      { id: 'item', label: 'Trinket', weight: 20, next: 'chest_item' },
    ],
  },
  dice('chest_gold', 2, 6, 'found', ['🪙 **{{found}}** gold coins!', '🪙 Золотых монет: **{{found}}**!'], 'chest_gold2'),
  setv('chest_gold2', 'gold', 'add', '{{found}}', 'camp'),
  setv('chest_potion', 'potions', 'add', '1', 'camp', ['🧪 A healing potion!', '🧪 Лечебное зелье!']),
  {
    id: 'chest_item',
    type: 'random',
    branches: [
      { id: 'a', label: 'Amulet', weight: 25, next: 'item_a' },
      { id: 'b', label: 'Key', weight: 25, next: 'item_b' },
      { id: 'c', label: 'Map', weight: 25, next: 'item_c' },
      { id: 'd', label: 'Tooth', weight: 25, next: 'item_d' },
    ],
  },
  listAdd('item_a', ['Backpack', 'Backpack'], ['A cracked amulet', 'Треснувший амулет'], ['🧿 You find a cracked amulet. It goes in your backpack.', '🧿 Вы находите треснувший амулет. Он отправляется в рюкзак.'], 'camp'),
  listAdd('item_b', ['Backpack', 'Backpack'], ['A silver key', 'Серебряный ключ'], ['🗝️ You find a silver key. It goes in your backpack.', '🗝️ Вы находите серебряный ключ. Он отправляется в рюкзак.'], 'camp'),
  listAdd('item_c', ['Backpack', 'Backpack'], ['A scrap of an old map', 'Обрывок старой карты'], ['🗺️ You find a scrap of an old map. It goes in your backpack.', '🗺️ Вы находите обрывок старой карты. Он отправляется в рюкзак.'], 'camp'),
  listAdd('item_d', ['Backpack', 'Backpack'], ['A goblin tooth', 'Зуб гоблина'], ['🦷 You find a goblin tooth. It goes in your backpack.', '🦷 Вы находите зуб гоблина. Он отправляется в рюкзак.'], 'camp'),

  // A trap: roll to dodge
  m('trap', ['⚠️ **Click!** A pressure plate sinks under your boot. Roll to dodge!', '⚠️ **Щёлк!** Под сапогом проваливается плита. Бросайте кубик, чтобы увернуться!'], [{ id: 'dodge', label: ['🎲 Dodge!', '🎲 Увернуться!'], next: 'trap_roll' }]),
  dice('trap_roll', 1, 20, 'roll', ['🎲 You roll **{{roll}}**.', '🎲 Выпало **{{roll}}**.'], 'trap_check'),
  when('trap_check', 'roll', 'gt', '9', 'trap_ok', 'trap_hurt'),
  m('trap_ok', ['You leap aside just in time. 😮‍💨', 'Вы отпрыгиваете в последний момент. 😮‍💨'], undefined, 'camp'),
  setv('trap_hurt', 'hp', 'subtract', '6', 'trap_alive', ['💥 Spikes shoot out! ❤️ {{hp}}/{{maxhp}}', '💥 Выскакивают шипы! ❤️ {{hp}}/{{maxhp}}'], { min: 0 }),
  when('trap_alive', 'hp', 'gt', '0', 'camp', 'dead'),

  // A fight: you swing, then it does, until one of you falls
  m('fight', ['⚔️ **{{ename}}**  ❤️ {{ehp}}\nYou: ❤️ {{hp}}/{{maxhp}}   🧪 {{potions}}', '⚔️ **{{ename}}**  ❤️ {{ehp}}\nВы: ❤️ {{hp}}/{{maxhp}}   🧪 {{potions}}'], [
    { id: 'attack', label: ['⚔️ Attack', '⚔️ Атаковать'], next: 'atk' },
    { id: 'potion', label: ['🧪 Potion', '🧪 Зелье'], next: 'fpotion' },
    { id: 'flee', label: ['🏃 Flee', '🏃 Бежать'], next: 'flee' },
  ]),
  when('atk', 'fighting', 'equals', '1', 'atk1', 'no_fight'),
  dice('atk1', 1, 20, 'roll', null, 'atk2'),
  setv('atk2', 'roll', 'add', '{{atk}}', 'atk3', ['🎲 You swing: **{{roll}}** (to hit, beat {{eac}})', '🎲 Вы бьёте: **{{roll}}** (чтобы попасть, нужно больше {{eac}})']),
  when('atk3', 'roll', 'gt', '{{eac}}', 'hit', 'miss'),
  dice('hit', 1, 6, 'dmg', null, 'hit2'),
  setv('hit2', 'dmg', 'add', '{{lvl}}', 'hit3'),
  setv('hit3', 'ehp', 'subtract', '{{dmg}}', 'alive_e', ['💥 **Hit!** {{dmg}} damage. {{ename}} ❤️ {{ehp}}', '💥 **Попадание!** Урон {{dmg}}. {{ename}} ❤️ {{ehp}}'], { min: 0 }),
  when('alive_e', 'ehp', 'gt', '0', 'eturn', 'victory'),
  m('miss', ['💨 You miss.', '💨 Вы промахиваетесь.'], undefined, 'eturn'),
  dice('eturn', 1, 20, 'eroll', null, 'ecmp'),
  when('ecmp', 'eroll', 'gt', '10', 'ehit', 'emiss'),
  dice('ehit', 1, 6, 'edmg', null, 'ehit2'),
  setv('ehit2', 'edmg', 'add', '{{ebonus}}', 'ehit3'),
  setv('ehit3', 'hp', 'subtract', '{{edmg}}', 'alive_p', ['🩸 {{ename}} hits you for **{{edmg}}**. ❤️ {{hp}}/{{maxhp}}', '🩸 {{ename}} бьёт вас на **{{edmg}}**. ❤️ {{hp}}/{{maxhp}}'], { min: 0 }),
  when('alive_p', 'hp', 'gt', '0', 'fight', 'dead'),
  m('emiss', ['{{ename}} misses you!', '{{ename}} промахивается!'], undefined, 'fight'),
  when('fpotion', 'fighting', 'equals', '1', 'fpotion2', 'no_fight'),
  when('fpotion2', 'potions', 'gt', '0', 'fp1', 'fp_none'),
  setv('fp1', 'potions', 'subtract', '1', 'fp2'),
  setv('fp2', 'hp', 'add', '12', 'eturn', ['🧪 You drink a potion. ❤️ {{hp}}/{{maxhp}}', '🧪 Вы выпиваете зелье. ❤️ {{hp}}/{{maxhp}}'], { max: '{{maxhp}}' }),
  m('fp_none', ['No potions!', 'Зелий нет!'], undefined, 'fight'),
  when('flee', 'fighting', 'equals', '1', 'flee1', 'no_fight'),
  dice('flee1', 1, 20, 'roll', null, 'flee2'),
  when('flee2', 'roll', 'gt', '8', 'fled', 'stuck'),
  // Fleeing gives the room back: the monster is still in it, so running can't skip the way to the dragon
  setv('fled', 'fighting', 'set', '0', 'fled2'),
  setv('fled2', 'room', 'subtract', '1', 'fled3', undefined, { min: 0 }),
  m('fled3', ['🏃 You scramble back to camp. The monster still guards that room.', '🏃 Вы удираете в лагерь. Монстр всё ещё сторожит ту комнату.'], undefined, 'camp'),
  m('stuck', ["You can't get away!", 'Убежать не получается!'], undefined, 'eturn'),

  // Winning: rewards, then maybe a level
  setv('victory', 'fighting', 'set', '0', 'vic1'),
  setv('vic1', 'kills', 'add', '1', 'vic2'),
  setv('vic2', 'xp', 'add', '{{exp}}', 'vic3'),
  setv('vic3', 'gold', 'add', '{{egold}}', 'lv1', ['🏆 **{{ename}} defeated!**  +{{exp}} XP, +{{egold}} 🪙', '🏆 **{{ename}} повержен!**  +{{exp}} опыта, +{{egold}} 🪙']),
  ...LEVELS.flatMap((lv, i) => {
    const n = i + 1;
    const next = i + 1 < LEVELS.length ? `lv${n + 1}` : 'after';
    return [when(`lv${n}`, 'xp', 'gt', String(lv.xp), `lv${n}b`, next), when(`lv${n}b`, 'lvl', 'equals', lv.from, 'lvup1', next)];
  }),
  setv('lvup1', 'lvl', 'add', '1', 'lvup2'),
  setv('lvup2', 'maxhp', 'add', '6', 'lvup3'),
  setv('lvup3', 'atk', 'add', '1', 'lvup4'),
  setv('lvup4', 'hp', 'set', '{{maxhp}}', 'after', ['🎉 **LEVEL UP!** You are level {{lvl}}.\n❤️ {{maxhp}} max   ⚔️ +{{atk}}   Fully healed!', '🎉 **НОВЫЙ УРОВЕНЬ!** Теперь у вас уровень {{lvl}}.\n❤️ максимум {{maxhp}}   ⚔️ +{{atk}}   Здоровье восстановлено!']),
  when('after', 'isboss', 'equals', '1', 'win', 'camp'),

  m('win', ['🐉 **THE ASHEN DRAGON FALLS!**\n\n{{name}} the {{class}} cleared the Crypt of Ashes at level {{lvl}}, with 🪙 {{gold}} and {{kills}} kills. Your name goes in the Hall of Fame! 🏆', '🐉 **ПЕПЕЛЬНЫЙ ДРАКОН ПОВЕРЖЕН!**\n\n{{name}}, {{class}}, прошёл Склеп Пепла на уровне {{lvl}}, с 🪙 {{gold}} и победами: {{kills}}. Ваше имя попадает в Зал славы! 🏆'], undefined, 'hof'),
  form('hof', ['Hall of Fame', 'Зал славы'], ['name', 'class', 'lvl', 'gold', 'kills'], 'hof_notify'),
  notify('hof_notify', ['🏆 {{name}} ({{class}}, level {{lvl}}) beat the dragon!', '🏆 {{name}} ({{class}}, уровень {{lvl}}) победил дракона!'], 'win_reset'),
  // The crypt starts over, so "Continue" doesn't meet the dragon again in room 9
  setv('win_reset', 'room', 'set', '0', 'end'),
  m('end', ['Thanks for playing! Ready for another run?', 'Спасибо за игру! Готовы к новому прохождению?'], [
    { id: 'again', label: ['⛺ Play again', '⛺ Играть снова'], next: 'camp' },
    { id: 'new', label: ['🆕 New hero', '🆕 Новый герой'], next: 'welcome' },
    { id: 'app', label: ['📱 Hall of Fame', '📱 Зал славы'], app: true },
  ]),

  // Falling: the crypt keeps the gold, the hero wakes up at camp
  setv('dead', 'fighting', 'set', '0', 'dead1'),
  setv('dead1', 'gold', 'set', '0', 'dead2'),
  setv('dead2', 'hp', 'set', '{{maxhp}}', 'dead_msg'),
  m('dead_msg', ['💀 **You fall…**\n\nThe crypt keeps your gold, but your friends drag you back to camp. You wake up with full health.', '💀 **Вы падаете…**\n\nСклеп забирает ваше золото, но друзья оттаскивают вас в лагерь. Вы приходите в себя со здоровьем на максимуме.'], [
    { id: 'camp', label: ['⛺ Back to camp', '⛺ В лагерь'], next: 'camp' },
    { id: 'new', label: ['🆕 New hero', '🆕 Новый герой'], next: 'welcome' },
  ]),
];

export const DUNGEON_RPG: Larp = {
  id: 'dungeon_rpg',
  name: ['Crypt of Ashes RPG', 'RPG «Склеп Пепла»'],
  emoji: '🐉',
  description: ['A real text RPG: your hero is saved in the chat, with levels, gold, potions, a camp, chests, traps, dice fights and a dragon. Make it your own world.', 'Настоящая текстовая RPG: герой сохраняется в чате, есть уровни, золото, зелья, лагерь, сундуки, ловушки, бои на кубиках и дракон. Сделайте её своим миром.'],
  appDescription: ['The class guide, the bestiary, camp prices, tips, your shared backpack and the Hall of Fame.', 'Справочник классов, бестиарий, цены в лагере, советы, общий рюкзак и Зал славы.'],
  flow: dungeonFlow,
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Bestiary and tips', 'Бестиарий и советы'),
    accent: '#7F1D1D',
    blocks: [
      header('Crypt of Ashes', ['A text RPG that lives in your chat', 'Текстовая RPG, которая живёт в вашем чате']),
      text('how', ['Your hero is saved in the chat with the bot: level, gold, potions and all. Explore eight rooms, fight with dice, rest at camp, and face the Ashen Dragon. Come back any time and carry on.', 'Ваш герой сохраняется в чате с ботом: уровень, золото, зелья и всё остальное. Исследуйте восемь комнат, сражайтесь на кубиках, отдыхайте в лагере и встретьте Пепельного дракона. Возвращайтесь в любой момент и продолжайте.']),
      list('cl', ['The four classes', 'Четыре класса'], CLASSES.map((c) => ({ emoji: c.label[0].split(' ')[0]!, title: [c.label[0].replace(/^\S+\s/, ''), c.label[1].replace(/^\S+\s/, '')] as Pair, text: [`${c.blurb[0]} ❤️ ${c.hp}, ⚔️ +${c.atk}`, `${c.blurb[1]} ❤️ ${c.hp}, ⚔️ +${c.atk}`] as Pair }))),
      list('be', ['The bestiary', 'Бестиарий'], [
        ...MONSTERS.map((mo) => ({ emoji: mo.emoji, title: mo.name, text: [`❤️ ${mo.hp} · armour ${mo.ac} · ${mo.xp} XP · ${mo.gold} 🪙`, `❤️ ${mo.hp} · броня ${mo.ac} · ${mo.xp} опыта · ${mo.gold} 🪙`] as Pair })),
        { emoji: DRAGON.emoji, title: DRAGON.name, text: [`❤️ ${DRAGON.hp} · armour ${DRAGON.ac} · the final room`, `❤️ ${DRAGON.hp} · броня ${DRAGON.ac} · последняя комната`] as Pair },
      ]),
      rows('pr', ['Camp prices', 'Цены в лагере'], [
        [['Healing potion', 'Лечебное зелье'], ['10 🪙', '10 🪙']],
        [['Rest by the fire', 'Отдых у костра'], ['Free, heals 8', 'Бесплатно, +8 здоровья']],
        [['Level 2 / 3 / 4', 'Уровень 2 / 3 / 4'], ['30 / 80 / 160 XP', '30 / 80 / 160 опыта']],
      ]),
      faq('fq', ['Tips', 'Советы'], [
        [['What happens if I fall?', 'Что будет, если я упаду?'], ['You lose your gold, nothing else. You wake up at camp with full health.', 'Вы теряете золото, и всё. Вы просыпаетесь в лагере со здоровьем на максимуме.']],
        [['How do fights work?', 'Как проходят бои?'], ["You roll a d20 and add your attack. Beat the monster's armour and you hit for a d6 plus your level. Then it swings back.", 'Вы бросаете d20 и прибавляете атаку. Если выше брони монстра — попадаете на d6 плюс уровень. Потом бьёт монстр.']],
        [['Should I flee?', 'Стоит ли убегать?'], ['If the dragon is winning, yes. A roll above 8 gets you away.', 'Если дракон побеждает — да. Бросок выше 8 помогает сбежать.']],
      ]),
      { id: 'bag', type: 'mylist', title: tr('Your backpack', 'Ваш рюкзак'), list: 'Backpack', placeholder: tr('Add a note…', 'Добавьте заметку…') },
      progress('hf', ['Heroes who slew the dragon', 'Герои, победившие дракона'], 25, ['Hall of Fame', 'Зал славы']),
      appForm('hof', ['Hall of Fame', 'Зал славы'], ['Add my name', 'Добавить моё имя'], ['Added to the Hall of Fame! 🏆', 'Добавлено в Зал славы! 🏆'], [
        field('name', ['Hero name', 'Имя героя'], 'text', true),
        field('class', ['Class', 'Класс'], 'text'),
        field('note', ['How did you win?', 'Как вы победили?'], 'longtext'),
      ]),
      ...closeButton(withChat),
    ],
  }),
};

// ---- 2. The House Cup ----

const HOUSES = [
  { id: 'ember', name: ['House Ember', 'Дом Эмбер'] as Pair, emoji: '🔥', motto: ['Bold hearts burn brightest.', 'Смелые сердца горят ярче всех.'] as Pair },
  { id: 'tide', name: ['House Tide', 'Дом Тайд'] as Pair, emoji: '🌊', motto: ['Calm minds ride the waves.', 'Спокойный ум покоряет волны.'] as Pair },
  { id: 'thorn', name: ['House Thorn', 'Дом Торн'] as Pair, emoji: '🌿', motto: ['Patient roots grow deep.', 'Терпеливые корни растут вглубь.'] as Pair },
  { id: 'storm', name: ['House Storm', 'Дом Шторм'] as Pair, emoji: '⚡', motto: ['Quick wits strike first.', 'Быстрый ум бьёт первым.'] as Pair },
];
const houseLabel = (h: (typeof HOUSES)[number]): Pair => [`${h.emoji} ${h.name[0]}`, `${h.emoji} ${h.name[1]}`];
/** The list of tokens a house has been given: the chat adds a row to it for each code, and the scoreboard counts the rows */
const tokenForm = (h: (typeof HOUSES)[number]): Pair => [`${h.name[0].replace('House ', '')} tokens`, `Жетоны: ${h.name[1].replace('Дом ', '')}`];

/** The codes written on the tokens hidden around the venue; each is worth one point, once per player */
const CODES = ['LANTERN', 'COMPASS', 'RAVEN', 'ANCHOR', 'FALCON', 'MIRROR', 'THISTLE', 'BEACON', 'GOBLET', 'CLOVER'];

const houseFlow: FlowNode[] = [
  start('/start', ['Join the House Cup', 'Вступить в Кубок домов'], 'boot'),
  start('/menu', ['Open the menu', 'Открыть меню'], 'menu', 'menu_cmd'),
  start('/code', ['Redeem a token code', 'Ввести код жетона'], 'code', 'code_cmd'),

  when('boot', 'house', 'exists', '', 'back', 'intro'),
  m('back', ['Welcome back, {{name}} of **{{house}}**! 🏰', 'С возвращением, {{name}} из дома **{{house}}**! 🏰'], undefined, 'menu'),
  m('intro', ['🏰 **The House Cup**\n\nFour houses. One cup. Tokens are hidden around the venue, and each code you find is a point for your house.\n\nFirst, fate decides where you belong.', '🏰 **Кубок домов**\n\nЧетыре дома. Один кубок. Жетоны спрятаны по всей площадке, и каждый найденный код — очко вашему дому.\n\nСначала судьба решает, где ваше место.'], [
    { id: 'go', label: ['🔮 Be sorted', '🔮 Пройти распределение'], next: 'who' },
    { id: 'app', label: ['📱 Live scoreboard', '📱 Таблица результатов'], app: true },
  ]),
  q('who', ['First, what is your name?', 'Сначала скажите, как вас зовут?'], 'name', 'text', 'q1'),
  m('q1', ['{{name}}, which sounds best?', '{{name}}, что звучит лучше всего?'], [
    { id: 'a', label: ['🔥 A bold charge', '🔥 Смелая атака'], next: 'q2' },
    { id: 'b', label: ['🌊 A clever plan', '🌊 Хитрый план'], next: 'q2' },
    { id: 'c', label: ['🌿 A patient wait', '🌿 Терпеливое ожидание'], next: 'q2' },
    { id: 'd', label: ['⚡ A daring trick', '⚡ Дерзкая уловка'], next: 'q2' },
  ]),
  m('q2', ['A friend is in trouble. What do you do?', 'Друг в беде. Что вы сделаете?'], [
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
  ...HOUSES.flatMap((h) => [
    setv(`set_${h.id}`, 'house', 'set', t(houseLabel(h)), `hid_${h.id}`),
    setv(`hid_${h.id}`, 'hid', 'set', tr(h.id, h.id), `motto_${h.id}`),
    setv(`motto_${h.id}`, 'motto', 'set', t(h.motto), `tag_${h.id}`),
    tag(`tag_${h.id}`, [h.id], 'tokens0'),
  ]),
  setv('tokens0', 'tokens', 'set', '0', 'reveal'),
  m('reveal', ['✨ {{name}}, you belong to **{{house}}**!\n\n__{{motto}}__', '✨ {{name}}, вы в доме **{{house}}**!\n\n__{{motto}}__'], undefined, 'save'),
  form('save', ['House members', 'Участники домов'], ['name', 'house'], 'notify'),
  notify('notify', ['New member of {{house}}: {{name}}', 'Новый участник дома {{house}}: {{name}}'], 'ready'),
  m('ready', ['Find the others wearing your colours. Hunt for tokens, and send me the codes! The buttons under your keyboard open the menu any time.', 'Найдите остальных в ваших цветах. Ищите жетоны и присылайте мне коды! Кнопки под клавиатурой открывают меню в любой момент.'], undefined, 'menu'),

  m('menu', ['🏰 **{{house}}** · 🔑 {{tokens}} tokens found by you', '🏰 **{{house}}** · 🔑 найдено вами жетонов: {{tokens}}'], [
    { id: 'code', label: ['🔑 Redeem a code', '🔑 Ввести код'], next: 'code' },
    { id: 'score', label: ['📊 Scoreboard', '📊 Таблица'], next: 'score' },
    { id: 'rules', label: ['📜 Rules', '📜 Правила'], next: 'rules' },
    { id: 'house', label: ['🏰 My house', '🏰 Мой дом'], next: 'mine' },
  ], undefined, { keyboard: true }),
  q('code', ['Type the code written on the token:', 'Введите код, написанный на жетоне:'], 'code', 'text', 'c0'),
  ...CODES.flatMap((word, i) => {
    const miss = i + 1 < CODES.length ? `c${i + 1}` : 'nope';
    return [when(`c${i}`, 'code', 'equals', word, `used${i}`, miss), when(`used${i}`, `used_${i}`, 'exists', '', 'dupe', `mark${i}`), setv(`mark${i}`, `used_${i}`, 'set', '1', 'award')];
  }),
  m('dupe', ['You already found that one! 🙂 Look for a different token.', 'Этот код вы уже вводили! 🙂 Поищите другой жетон.'], undefined, 'menu'),
  m('nope', ["That code doesn't exist. Check the spelling and try again.", 'Такого кода нет. Проверьте написание и попробуйте снова.'], [{ id: 'again', label: ['🔁 Try again', '🔁 Попробовать снова'], next: 'code' }]),
  setv('award', 'tokens', 'add', '1', `r_${HOUSES[0]!.id}`),
  ...HOUSES.flatMap((h, i) => {
    // Whichever house the player is in gets the point; anyone without a house just gets their token counted
    const miss = i + 1 < HOUSES.length ? `r_${HOUSES[i + 1]!.id}` : 'awarded';
    return [when(`r_${h.id}`, 'hid', 'equals', h.id, `tok_${h.id}`, miss), form(`tok_${h.id}`, tokenForm(h), ['name', 'house'], 'awarded')];
  }),
  m('awarded', ['🔑 **Token accepted!** +1 point for {{house}}. You have found {{tokens}}. Check the scoreboard!', '🔑 **Жетон принят!** +1 очко дому {{house}}. Вы нашли: {{tokens}}. Загляните в таблицу!'], [{ id: 'app', label: ['📱 Live scoreboard', '📱 Таблица результатов'], app: true }]),
  m('score', ['📊 The live scoreboard is in the app: every house, updated as tokens come in.', '📊 Живая таблица в приложении: все дома, обновляется по мере поступления жетонов.'], [{ id: 'app', label: ['📱 Open the scoreboard', '📱 Открыть таблицу'], app: true }]),
  m('rules', ['• Tokens are hidden in the play area only. Never climb, dig or go where you are not allowed.\n• Each code counts once per player.\n• Do not share codes: find your own!\n• Be kind to every house.\n• A game master can always say STOP.', '• Жетоны спрятаны только на игровой площадке. Не лазайте, не копайте и не ходите туда, куда нельзя.\n• Каждый код засчитывается один раз на игрока.\n• Не делитесь кодами: ищите свои!\n• Будьте добры ко всем домам.\n• Мастер всегда может сказать «СТОП».']),
  m('mine', ['🏰 **{{house}}**\n__{{motto}}__\n\n🔑 Tokens you found: {{tokens}}', '🏰 **{{house}}**\n__{{motto}}__\n\n🔑 Найдено вами жетонов: {{tokens}}']),
];

export const HOUSE_CUP: Larp = {
  id: 'house_cup',
  name: ['House Cup', 'Кубок домов'],
  emoji: '🏰',
  description: ['Players are sorted into four houses, hunt for hidden tokens and send in codes. Every code is a point for their house, once per player, on a live scoreboard.', 'Игроков распределяют по четырём домам, они ищут спрятанные жетоны и присылают коды. Каждый код — очко дому, один раз на игрока, на живой таблице.'],
  appDescription: ['The live scoreboard for four houses, how to earn points, the houses and answers to common questions.', 'Живая таблица четырёх домов, как зарабатывать очки, сами дома и ответы на частые вопросы.'],
  flow: houseFlow,
  app: (withChat) => ({
    version: 1,
    buttonText: tr('Live scoreboard', 'Таблица результатов'),
    accent: '#B45309',
    blocks: [
      header('The House Cup', ['Hunt tokens. Win points. Lift the cup.', 'Ищите жетоны. Зарабатывайте очки. Поднимите кубок.']),
      { id: 'cd', type: 'countdown', label: tr('The Cup is awarded in', 'Кубок вручат через'), until: SOON(), doneText: tr('The Cup has a winner! 🏆', 'У Кубка есть победитель! 🏆') },
      ...HOUSES.map((h) => progress(`pt_${h.id}`, houseLabel(h), 40, tokenForm(h))),
      list('how', ['How to earn points', 'Как зарабатывать очки'], [
        { emoji: '🔎', title: ['Find a token hidden in the play area', 'Найдите жетон на игровой площадке'] },
        { emoji: '🔑', title: ['Send its code to the bot', 'Отправьте его код боту'], text: ['Each code counts once per player', 'Каждый код засчитывается один раз на игрока'] },
        { emoji: '🏆', title: ['Watch your house climb the board', 'Следите, как ваш дом поднимается в таблице'] },
      ]),
      list('hs', ['The houses', 'Дома'], HOUSES.map((h) => ({ emoji: h.emoji, title: h.name, text: h.motto }))),
      faq('fq', ['Good to know', 'Полезно знать'], [
        [['Can I change my house?', 'Можно сменить дом?'], ['Only if a game master says so.', 'Только если разрешит мастер.']],
        [['Is the sorting really random?', 'Распределение правда случайное?'], ['Yes! Your answers are just for fun, so nobody can cheat.', 'Да! Ответы нужны для забавы, поэтому смухлевать нельзя.']],
        [['A code does not work?', 'Код не подходит?'], ['Check the spelling. If it still fails, tell a game master.', 'Проверьте написание. Если не получается, скажите мастеру.']],
      ]),
      appForm('mem', ['House members', 'Участники домов'], ['Tell the game masters', 'Сообщить мастерам'], ['Thanks! The game masters know your house.', 'Спасибо! Мастера знают ваш дом.'], [field('name', NAME, 'text', true), field('house', ['Your house', 'Ваш дом'], 'text', true)]),
      ...closeButton(withChat),
    ],
  }),
};
