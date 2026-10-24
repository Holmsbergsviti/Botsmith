import type { FlowNode } from '@hob/flow';
import {
  closeButton,
  faq,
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
  text,
  tr,
  when,
  type Larp,
  type Pair,
} from './gameKit';

// Murder at Blackwood Manor: a mystery for six guests, run by a game master.
//
// Each player gets a secret character (from a code on a card the game master hands out), with an alibi, a secret,
// a goal and questions to ask the others. One of them is the killer. Clue cards hidden around the room carry
// codes that add evidence to each player's notebook; round codes (announced by the game master) bring personal
// twists; at the end everyone accuses someone, and the reveal code (announced at the end) shows the solution,
// scores the detectives and tells the game master.
//
// The killer is Cassian Grey. To run a different case, change the characters, clues and the solution below.

interface Suspect {
  id: string;
  /** The code on the character card */
  code: string;
  emoji: string;
  name: Pair;
  /** What everyone knows about them */
  who: Pair;
  bio: Pair;
  alibi: Pair;
  secret: Pair;
  goal: Pair;
  ask: Pair;
  twist2: Pair;
  twist3: Pair;
  killer?: boolean;
}

const SUSPECTS: Suspect[] = [
  {
    id: 'vivienne',
    code: 'VIVIENNE',
    emoji: '👑',
    name: ['Lady Vivienne Blackwood', 'Леди Вивьен Блэквуд'],
    who: ['The widow', 'Вдова'],
    bio: ["Lord Blackwood's wife of twenty years. Elegant, proud, and tired of pretending everything is fine.", 'Жена лорда Блэквуда уже двадцать лет. Изящная, гордая и уставшая делать вид, что всё хорошо.'],
    alibi: ['You were in the ballroom greeting guests until the toast at nine.', 'Вы были в бальном зале и встречали гостей до тоста в девять.'],
    secret: ['You have been quietly selling family jewels to pay a debt, and your husband had just found the empty jewel box.', 'Вы тайно продавали семейные драгоценности, чтобы расплатиться с долгом, а муж только что нашёл пустую шкатулку.'],
    goal: ['Keep the debt secret, and find out who really did it.', 'Сохраните долг в тайне и узнайте, кто на самом деле это сделал.'],
    ask: ['• Ask Mr. Alder what he saw near the study.\n• Ask Thomas what he and his uncle argued about.\n• Ask Dr. Voss what she gave your husband for his heart.', '• Спросите мистера Олдера, что он видел у кабинета.\n• Спросите Томаса, о чём он спорил с дядей.\n• Спросите доктора Восс, что она давала вашему мужу от сердца.'],
    twist2: ['The lights flicker. Someone whispers that your jewel box was seen in the study. Be ready to explain.', 'Свет мигает. Кто-то шепчет, что вашу шкатулку видели в кабинете. Будьте готовы объясниться.'],
    twist3: ['Thunder! You remember a grey glove on the ballroom floor earlier. Whose could it be?', 'Гром! Вы вспоминаете серую перчатку на полу бального зала. Чья она может быть?'],
  },
  {
    id: 'thomas',
    code: 'THOMAS',
    emoji: '🎩',
    name: ['Thomas Blackwood', 'Томас Блэквуд'],
    who: ['The nephew and heir', 'Племянник и наследник'],
    bio: ["Lord Blackwood's nephew. Charming, always short of money, sure he will inherit the manor.", 'Племянник лорда Блэквуда. Обаятельный, вечно без денег, уверен, что получит поместье.'],
    alibi: ['You say you were smoking on the terrace from half past eight.', 'Вы говорите, что курили на террасе с половины девятого.'],
    secret: ['You and your uncle quarrelled loudly that evening about the will. He told you that you would get nothing.', 'В тот вечер вы с дядей громко поссорились из-за завещания. Он сказал, что вы ничего не получите.'],
    goal: ['Prove you are not the killer. Find out what the will really says.', 'Докажите, что вы не убийца. Узнайте, что на самом деле написано в завещании.'],
    ask: ['• Ask Lady Vivienne whether the will was ever changed.\n• Ask Mr. Alder who went into the study.\n• Ask Chef Rosa who touched the wine.', '• Спросите леди Вивьен, менялось ли завещание.\n• Спросите мистера Олдера, кто заходил в кабинет.\n• Спросите повара Розу, кто трогал вино.'],
    twist2: ['The lights flicker. A guest says they smelled smoke near the study corridor. People look at you.', 'Свет мигает. Один гость говорит, что чувствовал дым у коридора к кабинету. Все смотрят на вас.'],
    twist3: ['Thunder! You find a torn ledger page in your coat pocket. You do not know how it got there.', 'Гром! В кармане пальто вы находите вырванную страницу из бухгалтерской книги. Вы не знаете, как она там оказалась.'],
  },
  {
    id: 'alder',
    code: 'ALDER',
    emoji: '🛎️',
    name: ['Mr. Alder', 'Мистер Олдер'],
    who: ['The butler', 'Дворецкий'],
    bio: ['Served the Blackwoods for thirty years. Quiet, observant, loyal to the family name.', 'Служит Блэквудам тридцать лет. Тихий, наблюдательный, предан фамилии.'],
    alibi: ['You were serving dinner until nine, then polishing silver in the pantry.', 'Вы подавали ужин до девяти, а потом полировали серебро в кладовой.'],
    secret: ['At ten past nine you saw a figure in a grey coat slip into the study, but you were afraid to say so.', 'В десять минут десятого вы видели, как в кабинет проскользнула фигура в сером пальто, но боялись об этом сказать.'],
    goal: ['Decide whether to speak up. Protect the family without lying.', 'Решите, говорить ли. Защитите семью, не солгав.'],
    ask: ['• Ask Chef Rosa who carried the wine.\n• Ask Dr. Voss where she was at nine.\n• Ask Mr. Grey why he left the table early.', '• Спросите повара Розу, кто нёс вино.\n• Спросите доктора Восс, где она была в девять.\n• Спросите мистера Грея, почему он рано ушёл из-за стола.'],
    twist2: ['The lights flicker and you hear the study door close. You feel you should say what you saw.', 'Свет мигает, и вы слышите, как закрывается дверь кабинета. Вы чувствуете, что должны рассказать увиденное.'],
    twist3: ['Thunder! Someone asks the butler straight out: "Who was in the study?" What do you answer?', 'Гром! Кто-то спрашивает дворецкого прямо: «Кто был в кабинете?» Что вы ответите?'],
  },
  {
    id: 'voss',
    code: 'VOSS',
    emoji: '🩺',
    name: ['Dr. Mira Voss', 'Доктор Мира Восс'],
    who: ['The family doctor', 'Семейный врач'],
    bio: ["The Blackwoods' doctor for ten years. Calm, precise, hides worry behind a steady voice.", 'Врач семьи Блэквуд уже десять лет. Спокойная, точная, прячет тревогу за ровным голосом.'],
    alibi: ['You were checking on a guest with a headache in the library at nine.', 'В девять вы осматривали в библиотеке гостью с головной болью.'],
    secret: ['You gave Lord Blackwood a strong heart medicine, and last month you made a dosing mistake that you hid.', 'Вы выписали лорду Блэквуду сильное сердечное лекарство, а в прошлом месяце ошиблись с дозой и скрыли это.'],
    goal: ['Keep your mistake secret, but help find the truth: you know a poison when you smell one.', 'Сохраните ошибку в тайне, но помогите найти правду: яд вы узнаёте по запаху.'],
    ask: ['• Ask Lady Vivienne how her husband felt tonight.\n• Ask Thomas who gave him the glass of wine.\n• Ask Mr. Grey what they argued about at dinner.', '• Спросите леди Вивьен, как муж чувствовал себя вечером.\n• Спросите Томаса, кто подал ему бокал вина.\n• Спросите мистера Грея, о чём они спорили за ужином.'],
    twist2: ['The lights flicker. You sniff the air: a faint smell of bitter almonds drifts from the corridor.', 'Свет мигает. Вы принюхиваетесь: из коридора доносится слабый запах горького миндаля.'],
    twist3: ['Thunder! You examine the glass: a fast poison was in the wine. Only you can say what it smells like.', 'Гром! Вы осматриваете бокал: в вино подмешан быстрый яд. Только вы можете сказать, чем он пахнет.'],
  },
  {
    id: 'rosa',
    code: 'ROSA',
    emoji: '🍳',
    name: ['Chef Rosa', 'Повар Роза'],
    who: ['The cook', 'Повар'],
    bio: ['Cooks for the whole manor. Loud, warm, and fiercely protective of her kitchen.', 'Готовит на весь дом. Шумная, тёплая и яростно защищает свою кухню.'],
    alibi: ['You were in the kitchen all evening, making the dessert.', 'Вы весь вечер были на кухне и готовили десерт.'],
    secret: ['A small bottle of rat poison went missing from your cupboard last week, and you told nobody.', 'На прошлой неделе из вашего шкафа пропал флакон с крысиным ядом, и вы никому не сказали.'],
    goal: ['Find out who took the bottle before you get blamed.', 'Выясните, кто взял флакон, пока вас не обвинили.'],
    ask: ['• Ask Mr. Alder who came into the kitchen tonight.\n• Ask Thomas why he was near the wine cellar.\n• Ask Dr. Voss whether the poison could come from a kitchen.', '• Спросите мистера Олдера, кто заходил на кухню.\n• Спросите Томаса, почему он был у винного погреба.\n• Спросите доктора Восс, мог ли яд быть с кухни.'],
    twist2: ['The lights flicker. Someone says your rat poison was used. Your hands start to shake.', 'Свет мигает. Кто-то говорит, что использовали ваш крысиный яд. У вас дрожат руки.'],
    twist3: ['Thunder! You remember a guest in a grey coat asking about the wine cellar. Who was it?', 'Гром! Вы вспоминаете гостя в сером пальто, который спрашивал про винный погреб. Кто это был?'],
  },
  {
    id: 'grey',
    code: 'GREY',
    emoji: '💼',
    name: ['Cassian Grey', 'Кассиан Грей'],
    who: ['The business partner', 'Деловой партнёр'],
    bio: ["Lord Blackwood's business partner for fifteen years. Smooth, generous with compliments, always smiling.", 'Деловой партнёр лорда Блэквуда уже пятнадцать лет. Обходительный, щедрый на комплименты, всегда улыбается.'],
    alibi: ['You say you were on the phone in the hall at nine.', 'Вы говорите, что в девять разговаривали по телефону в холле.'],
    secret: ['YOU DID IT. At ten past nine you poisoned the wine in the study, because Lord Blackwood had found out you were stealing from the company.', 'ЭТО СДЕЛАЛИ ВЫ. В десять минут десятого вы отравили вино в кабинете, потому что лорд Блэквуд узнал, что вы воруете у компании.'],
    goal: ["Don't get caught. Cast doubt on others and stay calm. You win if the guests accuse the wrong person.", 'Не попадитесь. Сейте сомнения в других и сохраняйте спокойствие. Вы побеждаете, если гости обвинят не того.'],
    ask: ['• Ask Thomas about his quarrel with his uncle.\n• Ask Chef Rosa about her missing bottle.\n• Ask Lady Vivienne about her debts.', '• Спросите Томаса о ссоре с дядей.\n• Спросите повара Розу о пропавшем флаконе.\n• Спросите леди Вивьен о её долгах.'],
    twist2: ['The lights flicker. You left a glove in the study. Make sure nobody finds it, or have a story ready.', 'Свет мигает. Вы оставили перчатку в кабинете. Позаботьтесь, чтобы её не нашли, или придумайте объяснение.'],
    twist3: ['Thunder! Someone says they saw a figure in a grey coat. You are wearing a grey coat. Smile.', 'Гром! Кто-то говорит, что видел фигуру в сером пальто. На вас серое пальто. Улыбайтесь.'],
    killer: true,
  },
];

const KILLER = SUSPECTS.find((s) => s.killer)!;

interface Clue {
  /** The code on the clue card hidden in the room */
  code: string;
  /** A short line for the notebook */
  note: Pair;
  /** What the clue says */
  text: Pair;
}
const CLUES: Clue[] = [
  { code: 'DECANTER', note: ['The study decanter smells of bitter almonds', 'Графин в кабинете пахнет горьким миндалём'], text: ['🍷 **The decanter.** The wine in the study smells of bitter almonds, and only one glass stands beside it. Whoever poisoned it knew he would pour his own drink at nine.', '🍷 **Графин.** Вино в кабинете пахнет горьким миндалём, а рядом стоит всего один бокал. Тот, кто его отравил, знал, что в девять он нальёт себе сам.'] },
  { code: 'LEDGER', note: ['Ledger rows crossed out, initials C.G.', 'В книге вычеркнуты строки, инициалы К.Г.'], text: ['📒 **The ledger.** A page of company accounts with whole rows crossed out. Next to the missing sums: the initials C.G.', '📒 **Бухгалтерская книга.** Страница с отчётностью компании, где вычеркнуты целые строки. Рядом с пропавшими суммами инициалы К.Г.'] },
  { code: 'WILL', note: ['The new will is unsigned', 'Новое завещание не подписано'], text: ['📜 **The new will.** Lord Blackwood planned to change his will: Thomas still inherits the manor, but the business shares go to charity. It is unsigned.', '📜 **Новое завещание.** Лорд Блэквуд собирался изменить завещание: Томас всё равно получает поместье, но доли в компании уходят на благотворительность. Оно не подписано.'] },
  { code: 'GLOVE', note: ['A grey glove under the desk', 'Серая перчатка под столом'], text: ["🧤 **The glove.** A grey leather glove under the desk. It smells of almonds and is far too big for a woman's hand.", '🧤 **Перчатка.** Серая кожаная перчатка под столом. Она пахнет миндалём и слишком велика для женской руки.'] },
  { code: 'KEY', note: ['The study was unlocked at ten past nine', 'Кабинет открыли в десять минут десятого'], text: ['🗝️ **The study key.** The study was unlocked at ten past nine. Only the family, Mr. Alder and the business partner knew he kept the spare key under the clock.', '🗝️ **Ключ от кабинета.** Кабинет открыли в десять минут десятого. О запасном ключе под часами знали только семья, мистер Олдер и деловой партнёр.'] },
  { code: 'LETTER', note: ['A threatening letter with a torn signature', 'Угрожающее письмо с оторванной подписью'], text: ['✉️ **The letter.** "I will ruin you for what you did." The signature is torn off. The handwriting is very neat, like a doctor\'s.', '✉️ **Письмо.** «Я погублю вас за то, что вы сделали». Подпись оторвана. Почерк очень аккуратный, как у врача.'] },
];

/** The words the game master announces: the second and third rounds, and the end */
const ROUND_CODES = [
  { code: 'LIGHTS', variable: 'twist2', title: ['🔔 **Round 2: the lights go out**', '🔔 **Раунд 2: гаснет свет**'] as Pair },
  { code: 'THUNDER', variable: 'twist3', title: ['🔔 **Round 3: a clap of thunder**', '🔔 **Раунд 3: раскат грома**'] as Pair },
];
const REVEAL_CODE = 'GAVEL';
const GM_PASSWORD = 'blackwood';

const SOLUTION: Pair = [
  `🔔 **Case closed!**\n\nThe killer was **${KILLER.name[0]}**.\n\n💡 **How:** at ten past nine he slipped into the study and poured poison into Lord Blackwood's glass.\n🔍 **The proof:** the grey glove that smelled of almonds, the ledger with his initials, and the butler who saw a grey coat.\n💰 **Why:** Lord Blackwood had discovered the missing money and was going to expose him.`,
  `🔔 **Дело закрыто!**\n\nУбийца — **${KILLER.name[1]}**.\n\n💡 **Как:** в десять минут десятого он проскользнул в кабинет и подмешал яд в бокал лорда Блэквуда.\n🔍 **Доказательства:** серая перчатка, пахнущая миндалём, бухгалтерская книга с его инициалами и дворецкий, который видел серое пальто.\n💰 **Почему:** лорд Блэквуд обнаружил пропавшие деньги и собирался его разоблачить.`,
];

const flow: FlowNode[] = [
  start('/start', ['Join the mystery', 'Присоединиться к игре'], 'boot'),
  start('/menu', ['Open my case file', 'Открыть моё дело'], 'menu', 'menu_cmd'),
  start('/code', ['Enter a code', 'Ввести код'], 'code', 'code_cmd'),
  start('/gm', ['Game master tools', 'Для ведущего'], 'gm_ask', 'gm_cmd'),

  when('boot', 'role', 'exists', '', 'back', 'intro'),
  m('back', ['Welcome back, {{first_name}}. You are **{{rname}}**. 🕵️', 'С возвращением, {{first_name}}. Вы — **{{rname}}**. 🕵️'], undefined, 'menu'),
  m('intro', ['🕵️ **Murder at Blackwood Manor**\n\nLord Aldric Blackwood was found dead in his study at his own birthday dinner. One of the six guests did it, and you are one of them.\n\nGet your character card from the game master and type its code here. You will have a secret, an alibi and a goal. Good luck!', '🕵️ **Убийство в поместье Блэквуд**\n\nЛорда Алдрика Блэквуда нашли мёртвым в кабинете на его собственном дне рождения. Это сделал один из шести гостей, и вы — один из них.\n\nПолучите у ведущего карточку персонажа и введите её код здесь. У вас будут тайна, алиби и цель. Удачи!'], [
    { id: 'code', label: ['🔑 I have my card code', '🔑 У меня есть код карточки'], next: 'code' },
    { id: 'deal', label: ['🎲 Practice: deal me a role', '🎲 Пробная игра: выдайте мне роль'], next: 'deal' },
    { id: 'app', label: ['📱 The case file', '📱 Материалы дела'], app: true },
  ]),
  m('deal', ['A random character, for practice. In a real game the game master hands out the cards, so nobody gets the same one.', 'Случайный персонаж для пробы. В настоящей игре ведущий раздаёт карточки, так что одинаковых персонажей не будет.'], undefined, 'deal_roll'),
  { id: 'deal_roll', type: 'random', branches: SUSPECTS.map((s) => ({ id: s.id, label: s.name[0], weight: s.id === 'grey' ? 16 : 17, next: `set_${s.id}_1` })) },

  // One role: all of its saved values, then the card
  ...SUSPECTS.flatMap((s) => {
    const values: [string, string][] = [
      ['role', tr(s.id, s.id)],
      ['rname', t(s.name)],
      ['bio', t(s.bio)],
      ['alibi', t(s.alibi)],
      ['secret', t(s.secret)],
      ['goal', t(s.goal)],
      ['ask', t(s.ask)],
      ['twist2', t(s.twist2)],
      ['twist3', t(s.twist3)],
      ['killer', s.killer ? '1' : '0'],
    ];
    return values.map(([variable, value], i) => setv(`set_${s.id}_${i + 1}`, variable, 'set', value, i + 1 < values.length ? `set_${s.id}_${i + 2}` : 'first'));
  }),
  setv('first', 'found', 'set', '0', 'first2'),
  setv('first2', 'score', 'set', '0', 'card1'),
  m('card1', ['🎭 **{{rname}}**\n__{{bio}}__\n\n🕰️ **Your alibi:** {{alibi}}\n🤫 **Your secret:** ||{{secret}}||\n🎯 **Your goal:** {{goal}}\n\nTap the grey box to read your secret. Keep it from everyone!', '🎭 **{{rname}}**\n__{{bio}}__\n\n🕰️ **Ваше алиби:** {{alibi}}\n🤫 **Ваша тайна:** ||{{secret}}||\n🎯 **Ваша цель:** {{goal}}\n\nНажмите на серый блок, чтобы прочитать тайну. Не показывайте её никому!'], undefined, 'menu'),

  // The phone's keyboard buttons
  m('menu', ['🕵️ **{{rname}}** · 🔎 {{found}} clues · ⭐ {{score}}', '🕵️ **{{rname}}** · 🔎 улик: {{found}} · ⭐ {{score}}'], [
    { id: 'card', label: ['🎭 My role', '🎭 Моя роль'], next: 'card' },
    { id: 'notes', label: ['🔎 Notebook', '🔎 Блокнот'], next: 'notes' },
    { id: 'ask', label: ['🗣 Who to question', '🗣 Кого расспросить'], next: 'ask' },
    { id: 'code', label: ['🔑 Enter a code', '🔑 Ввести код'], next: 'code' },
    { id: 'accuse', label: ['🕵️ Accuse', '🕵️ Обвинить'], next: 'accuse' },
  ], undefined, { keyboard: true }),
  m('card', ['🎭 **{{rname}}**\n__{{bio}}__\n\n🕰️ **Your alibi:** {{alibi}}\n🤫 **Your secret:** ||{{secret}}||\n🎯 **Your goal:** {{goal}}', '🎭 **{{rname}}**\n__{{bio}}__\n\n🕰️ **Ваше алиби:** {{alibi}}\n🤫 **Ваша тайна:** ||{{secret}}||\n🎯 **Ваша цель:** {{goal}}']),
  listShow('notes', ['Case notebook', 'Case notebook'], ['🔎 Your case notebook', '🔎 Ваш блокнот дела'], ['Nothing yet. Find the clue cards hidden in the room and type their codes.', 'Пока пусто. Найдите карточки с уликами, спрятанные в комнате, и введите их коды.']),
  m('ask', ['🗣 **Questions to ask**\n{{ask}}\n\n__Everyone except the killer answers questions about what they did and saw truthfully, but you may keep your secret.__', '🗣 **Кого расспросить**\n{{ask}}\n\n__Все, кроме убийцы, честно отвечают на вопросы о том, что делали и видели, но могут хранить свою тайну.__']),

  // Codes: a character card, a clue card, a round, or the end of the game
  q('code', ['Type the code from your card:', 'Введите код с вашей карточки:'], 'code', 'text', 'k0'),
  ...[
    ...SUSPECTS.map((s, i) => ({ word: s.code, to: `role${i}` })),
    ...CLUES.map((c, i) => ({ word: c.code, to: `clue${i}` })),
    ...ROUND_CODES.map((r, i) => ({ word: r.code, to: `round${i}` })),
    { word: REVEAL_CODE, to: 'reveal' },
  ].map((entry, i, all) => when(`k${i}`, 'code', 'equals', entry.word, entry.to, i + 1 < all.length ? `k${i + 1}` : 'nocode')),
  m('nocode', ["That code doesn't exist. Check the spelling and try again.", 'Такого кода нет. Проверьте написание и попробуйте снова.'], [{ id: 'again', label: ['🔁 Try again', '🔁 Попробовать снова'], next: 'code' }]),
  m('needrole', ['Get your character card first: ask the game master and type its code.', 'Сначала получите карточку персонажа: спросите ведущего и введите её код.'], undefined, 'code'),
  m('hasrole', ['You already have a character: **{{rname}}**. 🙂', 'У вас уже есть персонаж: **{{rname}}**. 🙂']),
  m('dupe', ['You already used that code. 🙂', 'Этот код вы уже вводили. 🙂']),

  ...SUSPECTS.map((s, i) => when(`role${i}`, 'role', 'exists', '', 'hasrole', `set_${s.id}_1`)),

  ...CLUES.flatMap((c, i) => [
    when(`clue${i}`, 'role', 'exists', '', `cuse${i}`, 'needrole'),
    when(`cuse${i}`, `used_c${i}`, 'exists', '', 'dupe', `cmark${i}`),
    setv(`cmark${i}`, `used_c${i}`, 'set', '1', `cfound${i}`),
    setv(`cfound${i}`, 'found', 'add', '1', `cscore${i}`),
    setv(`cscore${i}`, 'score', 'add', '1', `cnote${i}`),
    { id: `cnote${i}`, type: 'listAdd' as const, list: tr('Case notebook', 'Case notebook'), text: t(c.note), next: `ctext${i}` },
    m(`ctext${i}`, c.text),
  ]),

  ...ROUND_CODES.flatMap((r, i) => [
    when(`round${i}`, 'role', 'exists', '', `ruse${i}`, 'needrole'),
    when(`ruse${i}`, `used_r${i}`, 'exists', '', 'dupe', `rmark${i}`),
    setv(`rmark${i}`, `used_r${i}`, 'set', '1', `rtext${i}`),
    m(`rtext${i}`, [`${r.title[0]}\n\n{{${r.variable}}}`, `${r.title[1]}\n\n{{${r.variable}}}`]),
  ]),

  // Accusing: once, and it is final
  when('accuse', 'accused', 'exists', '', 'acc_have', 'acc_pick'),
  m('acc_have', ['You already accused **{{accused_name}}**. The reveal is coming. 🕰️', 'Вы уже обвинили **{{accused_name}}**. Скоро развязка. 🕰️']),
  m('acc_pick', ['Who killed Lord Blackwood? **This is final**, so think it over.', 'Кто убил лорда Блэквуда? **Решение окончательное**, так что подумайте.'], SUSPECTS.map((s) => ({ id: s.id, label: s.name, next: `acc_${s.id}` }))),
  ...SUSPECTS.map((s) => setv(`acc_${s.id}`, 'accused', 'set', tr(s.id, s.id), 'acc_name')),
  setv('acc_name', 'accused_name', 'set', '{{last_choice}}', 'acc_form'),
  form('acc_form', ['Accusations', 'Обвинения'], ['first_name', 'rname', 'accused_name'], 'acc_notify'),
  notify('acc_notify', ['🕵️ {{first_name}} ({{rname}}) accuses {{accused_name}}', '🕵️ {{first_name}} ({{rname}}) обвиняет: {{accused_name}}'], 'acc_done'),
  m('acc_done', ['🕵️ Locked in: **{{accused_name}}**. Keep investigating, and wait for the reveal.', '🕵️ Принято: **{{accused_name}}**. Продолжайте расследование и ждите развязки.']),

  // The reveal: the solution, then the detective's score
  when('reveal', 'role', 'exists', '', 'rev_solution', 'needrole'),
  m('rev_solution', SOLUTION, undefined, 'rev_check'),
  when('rev_check', 'accused', 'exists', '', 'rev_right', 'rev_noacc'),
  when('rev_right', 'accused', 'equals', KILLER.id, 'rev_win', 'rev_wrong'),
  setv('rev_win', 'score', 'add', '5', 'rev_final', ['✅ **You named the killer!** +5 points.', '✅ **Вы назвали убийцу!** +5 очков.']),
  m('rev_wrong', ['❌ Your accusation was wrong this time.', '❌ На этот раз вы обвинили не того.'], undefined, 'rev_final'),
  m('rev_noacc', ['You did not accuse anyone, so there is no bonus.', 'Вы никого не обвинили, поэтому бонуса нет.'], undefined, 'rev_final'),
  m('rev_final', ['🔎 Clues found: **{{found}}**   ⭐ Score: **{{score}}**\n\nThanks for playing!', '🔎 Найдено улик: **{{found}}**   ⭐ Очки: **{{score}}**\n\nСпасибо за игру!'], undefined, 'rev_form'),
  form('rev_form', ['Detective scores', 'Результаты сыщиков'], ['first_name', 'rname', 'found', 'score'], 'rev_notify'),
  notify('rev_notify', ['🏁 {{first_name}} ({{rname}}) finished with {{score}} points', '🏁 {{first_name}} ({{rname}}) закончил(а) с очками: {{score}}'], 'rev_end'),
  m('rev_end', ['Ready for another case?', 'Готовы к новому делу?'], [{ id: 'app', label: ['📱 The case file', '📱 Материалы дела'], app: true }]),

  // For the game master: every code and the solution, behind a password (change it in the flow editor)
  q('gm_ask', ['Game master password:', 'Пароль ведущего:'], 'gmpass', 'text', 'gm_check'),
  when('gm_check', 'gmpass', 'equals', GM_PASSWORD, 'gm_view', 'gm_no'),
  m('gm_no', ['That is not the password.', 'Это не тот пароль.']),
  m('gm_view', [
    `🎬 **Game master**\n\n**Character cards** (one per player):\n${SUSPECTS.map((s) => `${s.emoji} ${s.name[0]}: ${s.code}`).join('\n')}\n\n**Clue cards** (hide them in the room):\n${CLUES.map((c) => c.code).join(', ')}\n\n**Round codes** (say them aloud):\n${ROUND_CODES.map((r, i) => `Round ${i + 2}: ${r.code}`).join('\n')}\n\n**The end**: say ${REVEAL_CODE}.\n\n🔪 The killer is ${KILLER.name[0]}.`,
    `🎬 **Ведущий**\n\n**Карточки персонажей** (по одной на игрока):\n${SUSPECTS.map((s) => `${s.emoji} ${s.name[1]}: ${s.code}`).join('\n')}\n\n**Карточки с уликами** (спрячьте их в комнате):\n${CLUES.map((c) => c.code).join(', ')}\n\n**Коды раундов** (произнесите вслух):\n${ROUND_CODES.map((r, i) => `Раунд ${i + 2}: ${r.code}`).join('\n')}\n\n**Финал**: скажите ${REVEAL_CODE}.\n\n🔪 Убийца — ${KILLER.name[1]}.`,
  ]),
];

export const MURDER_MYSTERY: Larp = {
  id: 'murder_mystery',
  name: ['Murder mystery', 'Детективная игра'],
  emoji: '🕵️',
  description: [
    'A full mystery for six guests: secret character cards with an alibi and a secret, clue cards with codes, personal twists each round, a final accusation and a reveal with scores. The game master gets all the codes in /gm.',
    'Полноценная детективная игра для шести гостей: секретные карточки персонажей с алиби и тайной, карточки с уликами и кодами, личные повороты в каждом раунде, финальное обвинение и развязка с очками. Все коды ведущий получает по команде /gm.',
  ],
  appDescription: ['The story, the guests, the timeline, the rules and everyone’s shared case notebook.', 'История, гости, хронология, правила и общий блокнот дела.'],
  flow,
  app: (withChat) => ({
    version: 1,
    buttonText: tr('The case file', 'Материалы дела'),
    accent: '#1F2937',
    blocks: [
      header('Murder at Blackwood Manor', ['A mystery for six guests', 'Детектив для шести гостей']),
      text('story', ['Lord Aldric Blackwood was found dead in his study during his own birthday dinner. The wine had been poisoned. The doors were closed and every guest was in the manor. Everyone has a secret, and one of them is a killer. Find out who before the game master says the final word.', 'Лорда Алдрика Блэквуда нашли мёртвым в кабинете во время его дня рождения. Вино было отравлено. Двери были закрыты, а все гости находились в поместье. У каждого есть тайна, и один из них убийца. Выясните, кто, пока ведущий не произнёс последнее слово.']),
      list('who', ['The guests', 'Гости'], SUSPECTS.map((s) => ({ emoji: s.emoji, title: s.name, text: s.who }))),
      rows('tl', ['What everyone knows', 'Что известно всем'], [
        [['8:00 pm', '20:00'], ['The guests arrive', 'Гости приезжают']],
        [['8:30 pm', '20:30'], ['Dinner is served', 'Подают ужин']],
        [['9:00 pm', '21:00'], ['The birthday toast', 'Тост за именинника']],
        [['9:30 pm', '21:30'], ['Lord Blackwood is found dead', 'Лорда Блэквуда находят мёртвым']],
      ]),
      list('how', ['How the game works', 'Как проходит игра'], [
        { emoji: '🎭', title: ['Get a character card and type its code in the chat', 'Получите карточку персонажа и введите её код в чате'] },
        { emoji: '🔎', title: ['Find the clue cards and type their codes', 'Найдите карточки с уликами и введите их коды'], text: ['Each one goes in your notebook and is worth a point', 'Каждая попадает в блокнот и даёт очко'] },
        { emoji: '🗣', title: ['Question the other guests in person', 'Расспрашивайте других гостей лично'] },
        { emoji: '🕵️', title: ['Accuse someone. It is final!', 'Обвините кого-нибудь. Это окончательно!'] },
        { emoji: '🔔', title: ['When the game master says the last word, type it to see the solution', 'Когда ведущий скажет последнее слово, введите его, чтобы увидеть разгадку'] },
      ]),
      faq('fq', ['The rules', 'Правила'], [
        [['Can I lie?', 'Можно лгать?'], ['Only the killer may lie about what they did. Everyone else answers truthfully about what they did and saw, but may keep their secret.', 'Лгать о том, что они делали, может только убийца. Все остальные отвечают честно о том, что делали и видели, но могут хранить свою тайну.']],
        [['Can I show my card?', 'Можно показывать свою карточку?'], ['No. Tell people what you want them to know, but never show your secret.', 'Нет. Рассказывайте то, что хотите, но никогда не показывайте свою тайну.']],
        [['It is only a game', 'Это только игра'], ['Be kind: nobody is really a suspect. Say STOP any time you want to step out.', 'Будьте добры: на самом деле никто не подозреваемый. Скажите «СТОП», когда захотите выйти из игры.']],
      ]),
      { id: 'nb', type: 'mylist', title: tr('Your case notebook', 'Ваш блокнот дела'), list: 'Case notebook', placeholder: tr('Write a note…', 'Напишите заметку…') },
      progress('ac', ['Accusations in', 'Обвинений принято'], 6, ['Accusations', 'Обвинения']),
      progress('dt', ['Detectives who closed the case', 'Сыщики, закрывшие дело'], 6, ['Detective scores', 'Результаты сыщиков']),
      ...closeButton(withChat),
    ],
  }),
};
