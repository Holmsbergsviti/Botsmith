import type { FlowNode, MiniApp } from '@hob/flow';

// Fifty more businesses, each as a chat bot and a Mini App made to go together (a bundle). They share three shapes,
// so what differs is the text: booking (salons, clinics, classes), order (food and shops) and enquiry (trades and
// professionals). Every text is written once, in English and Russian, with `tr`, which also builds the Russian
// list the site reads (INDUSTRY_RU), so nothing here can reach the screen untranslated.
//
// This file imports nothing from the rest of the site, so the template lists can import it without a cycle.

export const INDUSTRY_RU: Record<string, string> = {};
/** An English text and its Russian: remembers the pair and returns the English. The same English may not be given two Russians. */
const tr = (en: string, ru: string): string => {
  const known = INDUSTRY_RU[en];
  if (known !== undefined && known !== ru) throw new Error(`"${en}" has two translations: "${known}" and "${ru}"`);
  INDUSTRY_RU[en] = ru;
  return en;
};
type Pair = readonly [en: string, ru: string];
const t = ([en, ru]: Pair): string => tr(en, ru);

type Kind = 'booking' | 'order' | 'enquiry';
type Hours = 'office' | 'six' | 'daily' | 'evening';
/** A service, product or topic: its name in English and Russian, and its price (0 when it has none) */
type Item = readonly [en: string, ru: string, price: number];

interface Industry {
  id: string;
  kind: Kind;
  emoji: string;
  category: string;
  name: Pair;
  brand: string;
  tagline: Pair;
  hours: Hours;
  items: readonly [Item, Item, Item, Item];
}

const CATEGORY_RU: Record<string, string> = {
  Beauty: 'Красота',
  Health: 'Здоровье',
  Sport: 'Спорт',
  Education: 'Образование',
  'Food & drink': 'Еда и напитки',
  Shop: 'Магазин',
  'Home & auto': 'Дом и авто',
  Professionals: 'Специалисты',
};

const HOURS: Record<Hours, Pair> = {
  office: ['Mon–Fri 9:00–18:00', 'Пн–Пт 9:00–18:00'],
  six: ['Mon–Sat 9:00–19:00', 'Пн–Сб 9:00–19:00'],
  daily: ['Daily 10:00–20:00', 'Ежедневно 10:00–20:00'],
  evening: ['Tue–Sun 12:00–23:00', 'Вт–Вс 12:00–23:00'],
};

const ACCENTS = ['#7C3AED', '#DB2777', '#0F766E', '#B45309', '#1D4ED8', '#047857', '#BE123C', '#4338CA', '#0E7490', '#A21CAF'];

const I = (en: string, ru: string, price = 0): Item => [en, ru, price];

const INDUSTRIES: Industry[] = [
  // Beauty
  { id: 'hair_salon', kind: 'booking', emoji: '💇‍♀️', category: 'Beauty', name: ['Hair salon', 'Парикмахерская'], brand: 'Velvet Hair Studio', tagline: ['Cuts, colour and care that suit you', 'Стрижки, окрашивание и уход, которые вам идут'], hours: 'six', items: [I('Haircut', 'Стрижка', 30), I('Colouring', 'Окрашивание', 60), I('Styling', 'Укладка', 25), I('Hair treatment', 'Уход за волосами', 40)] },
  { id: 'nail_studio', kind: 'booking', emoji: '💅', category: 'Beauty', name: ['Nail studio', 'Студия маникюра'], brand: 'Polish & Co', tagline: ['Neat nails, lasting colour', 'Аккуратные ногти и стойкий цвет'], hours: 'six', items: [I('Manicure', 'Маникюр', 25), I('Pedicure', 'Педикюр', 30), I('Gel polish', 'Гель-лак', 35), I('Nail art', 'Дизайн ногтей', 10)] },
  { id: 'spa', kind: 'booking', emoji: '🧖', category: 'Beauty', name: ['Spa and massage', 'Спа и массаж'], brand: 'Calm Waters Spa', tagline: ['Slow down and recharge', 'Замедлитесь и восстановите силы'], hours: 'daily', items: [I('Relaxing massage', 'Расслабляющий массаж', 50), I('Facial', 'Уход за лицом', 45), I('Sauna', 'Сауна', 20), I('Spa day', 'Спа-день', 120)] },
  { id: 'tattoo', kind: 'booking', emoji: '🖋️', category: 'Beauty', name: ['Tattoo studio', 'Тату-студия'], brand: 'Black Ink Studio', tagline: ['Custom tattoos, drawn with you', 'Авторские татуировки, нарисованные вместе с вами'], hours: 'six', items: [I('Consultation', 'Консультация', 10), I('Small tattoo', 'Небольшая татуировка', 80), I('Medium tattoo', 'Средняя татуировка', 150), I('Cover-up', 'Перекрытие', 200)] },
  { id: 'lash_brow', kind: 'booking', emoji: '👁️', category: 'Beauty', name: ['Lashes and brows', 'Ресницы и брови'], brand: 'Bloom Lash Bar', tagline: ['Frame your eyes', 'Подчеркните свой взгляд'], hours: 'six', items: [I('Lash lift', 'Ламинирование ресниц', 45), I('Lash extensions', 'Наращивание ресниц', 60), I('Brow shaping', 'Коррекция бровей', 20), I('Brow tint', 'Окрашивание бровей', 15)] },
  { id: 'makeup', kind: 'booking', emoji: '💄', category: 'Beauty', name: ['Makeup artist', 'Визажист'], brand: 'Studio Mira Makeup', tagline: ['Looks for every occasion', 'Образы на любой случай'], hours: 'six', items: [I('Day makeup', 'Дневной макияж', 40), I('Evening makeup', 'Вечерний макияж', 55), I('Bridal makeup', 'Свадебный макияж', 90), I('Makeup lesson', 'Урок макияжа', 60)] },
  // Health
  { id: 'dentist', kind: 'booking', emoji: '🦷', category: 'Health', name: ['Dentist', 'Стоматолог'], brand: 'Bright Smile Dental', tagline: ['A healthy smile, without the worry', 'Здоровая улыбка без тревоги'], hours: 'office', items: [I('Check-up', 'Осмотр', 30), I('Cleaning', 'Чистка', 50), I('Filling', 'Пломба', 70), I('Whitening', 'Отбеливание', 150)] },
  { id: 'physio', kind: 'booking', emoji: '🦵', category: 'Health', name: ['Physiotherapy', 'Физиотерапия'], brand: 'MoveWell Physio', tagline: ['Move without pain', 'Двигайтесь без боли'], hours: 'office', items: [I('Assessment', 'Первичный осмотр', 40), I('Therapy session', 'Сеанс терапии', 45), I('Sports massage', 'Спортивный массаж', 50), I('Rehab plan', 'План реабилитации', 90)] },
  { id: 'psychologist', kind: 'booking', emoji: '🧠', category: 'Health', name: ['Psychologist', 'Психолог'], brand: 'Open Mind Therapy', tagline: ['A calm space to talk', 'Спокойное место, чтобы поговорить'], hours: 'office', items: [I('First session', 'Первая встреча', 60), I('Session', 'Сеанс', 50), I('Couples session', 'Сеанс для пар', 80), I('Online session', 'Онлайн-сеанс', 45)] },
  { id: 'optician', kind: 'booking', emoji: '👓', category: 'Health', name: ['Optician', 'Оптика'], brand: 'ClearView Optics', tagline: ['See the world clearly', 'Смотрите на мир чётко'], hours: 'six', items: [I('Eye test', 'Проверка зрения', 25), I('Frame fitting', 'Подбор оправы', 15), I('Contact lens fitting', 'Подбор линз', 30), I('Glasses repair', 'Ремонт очков', 10)] },
  { id: 'vet', kind: 'booking', emoji: '🐕', category: 'Health', name: ['Vet clinic', 'Ветеринарная клиника'], brand: 'Happy Paws Vet', tagline: ['Care for your best friend', 'Забота о вашем лучшем друге'], hours: 'six', items: [I('Check-up', 'Осмотр', 35), I('Vaccination', 'Прививка', 30), I('Dental care', 'Уход за зубами', 60), I('Microchip', 'Чипирование', 40)] },
  // Sport
  { id: 'yoga', kind: 'booking', emoji: '🧘', category: 'Sport', name: ['Yoga studio', 'Студия йоги'], brand: 'Lotus Yoga', tagline: ['Breathe, stretch, reset', 'Дышите, растягивайтесь, перезагружайтесь'], hours: 'daily', items: [I('Drop-in class', 'Разовое занятие', 12), I('10-class pass', 'Абонемент на 10 занятий', 100), I('Private session', 'Индивидуальное занятие', 50), I('Monthly pass', 'Месячный абонемент', 80)] },
  { id: 'dance', kind: 'booking', emoji: '💃', category: 'Sport', name: ['Dance school', 'Школа танцев'], brand: 'Rhythm Dance School', tagline: ['Learn to move to the music', 'Учитесь двигаться под музыку'], hours: 'daily', items: [I('Trial class', 'Пробное занятие', 8), I('Group class', 'Групповое занятие', 12), I('Private lesson', 'Индивидуальный урок', 45), I('Monthly pass', 'Месячный абонемент', 70)] },
  { id: 'martial_arts', kind: 'booking', emoji: '🥋', category: 'Sport', name: ['Martial arts club', 'Клуб боевых искусств'], brand: 'Iron Fist Dojo', tagline: ['Strength, discipline, confidence', 'Сила, дисциплина, уверенность'], hours: 'daily', items: [I('Trial class', 'Пробное занятие', 5), I('Group class', 'Групповое занятие', 10), I('Private lesson', 'Индивидуальный урок', 40), I('Monthly pass', 'Месячный абонемент', 60)] },
  { id: 'climbing', kind: 'booking', emoji: '🧗', category: 'Sport', name: ['Climbing gym', 'Скалодром'], brand: 'Summit Climbing', tagline: ['Walls for every level', 'Трассы для любого уровня'], hours: 'daily', items: [I('Day pass', 'Разовый вход', 12), I('Gear rental', 'Аренда снаряжения', 5), I('Intro course', 'Вводный курс', 35), I('Monthly pass', 'Месячный абонемент', 55)] },
  { id: 'swimming', kind: 'booking', emoji: '🏊', category: 'Sport', name: ['Swimming school', 'Школа плавания'], brand: 'Blue Wave Swim', tagline: ['Confident in the water', 'Уверенно в воде'], hours: 'daily', items: [I('Kids lesson', 'Детский урок', 15), I('Adult lesson', 'Урок для взрослых', 18), I('Private lesson', 'Индивидуальный урок', 35), I('Pool entry', 'Вход в бассейн', 6)] },
  { id: 'personal_trainer', kind: 'booking', emoji: '🏋️', category: 'Sport', name: ['Personal trainer', 'Персональный тренер'], brand: 'Alex Fit Coaching', tagline: ['Training built around you', 'Тренировки, созданные под вас'], hours: 'six', items: [I('Intro session', 'Вводная тренировка', 20), I('Single session', 'Одна тренировка', 35), I('10 sessions', '10 тренировок', 300), I('Nutrition plan', 'План питания', 50)] },
  // Education
  { id: 'tutor', kind: 'booking', emoji: '📚', category: 'Education', name: ['Tutor', 'Репетитор'], brand: 'Bright Minds Tutoring', tagline: ['Lessons that help it click', 'Уроки, после которых всё становится понятно'], hours: 'office', items: [I('Maths lesson', 'Урок математики', 25), I('Language lesson', 'Урок языка', 25), I('Exam prep', 'Подготовка к экзамену', 35), I('Homework help', 'Помощь с домашним заданием', 20)] },
  { id: 'music_school', kind: 'booking', emoji: '🎸', category: 'Education', name: ['Music school', 'Музыкальная школа'], brand: 'Harmony Music School', tagline: ['Find your instrument', 'Найдите свой инструмент'], hours: 'six', items: [I('Guitar lesson', 'Урок гитары', 25), I('Piano lesson', 'Урок фортепиано', 28), I('Vocal lesson', 'Урок вокала', 28), I('Group class', 'Групповое занятие', 15)] },
  { id: 'driving_school', kind: 'booking', emoji: '🚗', category: 'Education', name: ['Driving school', 'Автошкола'], brand: 'SafeRoad Driving School', tagline: ['From first lesson to licence', 'От первого урока до прав'], hours: 'six', items: [I('Driving lesson', 'Урок вождения', 35), I('Theory course', 'Курс теории', 120), I('Mock exam', 'Пробный экзамен', 50), I('Refresher lesson', 'Повторный урок', 40)] },
  { id: 'art_school', kind: 'booking', emoji: '🎨', category: 'Education', name: ['Art classes', 'Художественная студия'], brand: 'Colour Lab Art Studio', tagline: ['Make something of your own', 'Создайте что-то своё'], hours: 'six', items: [I('Kids class', 'Детское занятие', 12), I('Adult class', 'Занятие для взрослых', 15), I('Private lesson', 'Индивидуальный урок', 40), I('Workshop', 'Мастер-класс', 25)] },
  { id: 'kids_club', kind: 'booking', emoji: '🎈', category: 'Education', name: ['Kids club', 'Детский клуб'], brand: 'Little Stars Club', tagline: ['A fun place for kids', 'Весёлое место для детей'], hours: 'daily', items: [I('Day care', 'Присмотр на день', 20), I('Birthday party', 'День рождения', 150), I('Workshop', 'Мастер-класс', 15), I('Holiday camp', 'Каникулярный лагерь', 90)] },
  // Food and drink
  { id: 'pizzeria', kind: 'order', emoji: '🍕', category: 'Food & drink', name: ['Pizzeria', 'Пиццерия'], brand: 'Forno Pizza', tagline: ['Stone-baked pizza, hot to your door', 'Пицца из печи, горячей к вашей двери'], hours: 'evening', items: [I('Margherita', 'Маргарита', 9), I('Pepperoni', 'Пепперони', 11), I('Four cheese', 'Четыре сыра', 12), I('Veggie', 'Вегетарианская', 10)] },
  { id: 'sushi', kind: 'order', emoji: '🍣', category: 'Food & drink', name: ['Sushi bar', 'Суши-бар'], brand: 'Sakura Sushi', tagline: ['Fresh rolls, made to order', 'Свежие роллы, приготовленные на заказ'], hours: 'evening', items: [I('Salmon roll', 'Ролл с лососем', 8), I('Tuna roll', 'Ролл с тунцом', 9), I('Veggie roll', 'Овощной ролл', 6), I('Sushi set', 'Сет суши', 24)] },
  { id: 'burger', kind: 'order', emoji: '🍔', category: 'Food & drink', name: ['Burger place', 'Бургерная'], brand: 'Stack Burgers', tagline: ['Big burgers, no fuss', 'Большие бургеры без лишней суеты'], hours: 'evening', items: [I('Classic burger', 'Классический бургер', 9), I('Cheeseburger', 'Чизбургер', 10), I('Veggie burger', 'Вегетарианский бургер', 9), I('Fries', 'Картофель фри', 4)] },
  { id: 'ice_cream', kind: 'order', emoji: '🍦', category: 'Food & drink', name: ['Ice cream shop', 'Мороженое'], brand: 'Scoop & Smile', tagline: ['Handmade ice cream', 'Мороженое ручной работы'], hours: 'daily', items: [I('Single scoop', 'Один шарик', 2), I('Double scoop', 'Два шарика', 4), I('Ice cream cake', 'Торт-мороженое', 25), I('Sorbet', 'Сорбет', 3)] },
  { id: 'food_truck', kind: 'order', emoji: '🚚', category: 'Food & drink', name: ['Food truck', 'Фудтрак'], brand: 'Wheels & Tacos', tagline: ['Street food on the move', 'Уличная еда на колёсах'], hours: 'evening', items: [I('Taco', 'Тако', 4), I('Burrito', 'Буррито', 8), I('Nachos', 'Начос', 6), I('Lemonade', 'Лимонад', 3)] },
  { id: 'catering', kind: 'enquiry', emoji: '🍽️', category: 'Food & drink', name: ['Catering', 'Кейтеринг'], brand: 'Table & Co Catering', tagline: ['Food for every event', 'Еда для любого события'], hours: 'office', items: [I('Party buffet', 'Фуршет'), I('Wedding catering', 'Свадебный кейтеринг'), I('Office lunches', 'Обеды для офиса'), I('Cocktail reception', 'Коктейльный приём')] },
  { id: 'coffee_roastery', kind: 'order', emoji: '☕', category: 'Food & drink', name: ['Coffee roastery', 'Кофейная обжарка'], brand: 'Ember Coffee Roasters', tagline: ['Roasted this week, ground your way', 'Обжарено на этой неделе, помол на ваш вкус'], hours: 'six', items: [I('House blend', 'Фирменная смесь', 12), I('Single origin', 'Моносорт', 15), I('Decaf', 'Без кофеина', 12), I('Coffee subscription', 'Подписка на кофе', 40)] },
  { id: 'juice_bar', kind: 'order', emoji: '🥤', category: 'Food & drink', name: ['Juice bar', 'Фреш-бар'], brand: 'Fresh Press Juice Bar', tagline: ['Cold-pressed and full of life', 'Холодного отжима и полный жизни'], hours: 'daily', items: [I('Orange juice', 'Апельсиновый сок', 4), I('Green juice', 'Зелёный сок', 5), I('Smoothie', 'Смузи', 5), I('Juice cleanse', 'Детокс-программа', 30)] },
  { id: 'brewery', kind: 'order', emoji: '🍺', category: 'Food & drink', name: ['Craft brewery', 'Крафтовая пивоварня'], brand: 'Hop Yard Brewery', tagline: ['Small-batch beer', 'Пиво малыми партиями'], hours: 'evening', items: [I('Pale ale', 'Светлый эль', 4), I('Stout', 'Стаут', 5), I('IPA', 'IPA', 5), I('Tasting set', 'Дегустационный сет', 15)] },
  { id: 'winery', kind: 'order', emoji: '🍷', category: 'Food & drink', name: ['Winery', 'Винодельня'], brand: 'Old Vine Winery', tagline: ['Wines from our own vineyard', 'Вина с нашего виноградника'], hours: 'six', items: [I('Red wine', 'Красное вино', 15), I('White wine', 'Белое вино', 14), I('Rosé', 'Розовое вино', 13), I('Tasting visit', 'Дегустация', 25)] },
  // Shops
  { id: 'florist', kind: 'order', emoji: '💐', category: 'Shop', name: ['Florist', 'Цветочный магазин'], brand: 'Petal & Stem', tagline: ['Fresh flowers, delivered with care', 'Свежие цветы с заботливой доставкой'], hours: 'six', items: [I('Rose bouquet', 'Букет роз', 35), I('Seasonal bouquet', 'Сезонный букет', 28), I('Wedding flowers', 'Свадебные цветы', 150), I('Flower subscription', 'Подписка на цветы', 30)] },
  { id: 'bookstore', kind: 'order', emoji: '📖', category: 'Shop', name: ['Bookstore', 'Книжный магазин'], brand: 'Paper Moon Books', tagline: ['Stories worth sharing', 'Истории, которыми хочется делиться'], hours: 'six', items: [I('New releases', 'Новинки', 15), I('Used books', 'Книги б/у', 5), I('Gift card', 'Подарочная карта', 20), I('Book club box', 'Коробка книжного клуба', 30)] },
  { id: 'gift_shop', kind: 'order', emoji: '🎁', category: 'Shop', name: ['Gift shop', 'Магазин подарков'], brand: 'Wrapped Gift Shop', tagline: ['Gifts that mean something', 'Подарки со смыслом'], hours: 'six', items: [I('Gift box', 'Подарочный набор', 25), I('Greeting card', 'Открытка', 4), I('Candle', 'Свеча', 12), I('Gift wrapping', 'Подарочная упаковка', 3)] },
  { id: 'boutique', kind: 'order', emoji: '👗', category: 'Shop', name: ['Clothing boutique', 'Бутик одежды'], brand: 'Thread & Thimble', tagline: ['Clothes picked with care', 'Одежда, выбранная с заботой'], hours: 'six', items: [I('Dress', 'Платье', 60), I('Shirt', 'Рубашка', 35), I('Jacket', 'Куртка', 90), I('Accessories', 'Аксессуары', 15)] },
  { id: 'jewellery', kind: 'order', emoji: '💍', category: 'Shop', name: ['Jeweller', 'Ювелирный магазин'], brand: 'Gold Leaf Jewellery', tagline: ['Jewellery made to last', 'Украшения, созданные на века'], hours: 'six', items: [I('Ring', 'Кольцо', 120), I('Necklace', 'Колье', 90), I('Earrings', 'Серьги', 60), I('Engraving', 'Гравировка', 15)] },
  { id: 'toy_shop', kind: 'order', emoji: '🧸', category: 'Shop', name: ['Toy shop', 'Магазин игрушек'], brand: 'Little Bear Toys', tagline: ['Toys that spark play', 'Игрушки, которые рождают игру'], hours: 'six', items: [I('Plush toy', 'Мягкая игрушка', 15), I('Puzzle', 'Пазл', 12), I('Board game', 'Настольная игра', 25), I('Gift set', 'Подарочный набор', 30)] },
  { id: 'plant_shop', kind: 'order', emoji: '🪴', category: 'Shop', name: ['Plant shop', 'Магазин растений'], brand: 'Green Corner Plants', tagline: ['Bring the green indoors', 'Принесите зелень в дом'], hours: 'six', items: [I('Small plant', 'Небольшое растение', 8), I('Large plant', 'Крупное растение', 35), I('Plant pot', 'Горшок', 12), I('Care kit', 'Набор для ухода', 15)] },
  { id: 'bike_shop', kind: 'order', emoji: '🚲', category: 'Shop', name: ['Bike shop', 'Веломагазин'], brand: 'Spoke & Chain', tagline: ['Bikes, parts and repairs', 'Велосипеды, запчасти и ремонт'], hours: 'six', items: [I('City bike', 'Городской велосипед', 350), I('Helmet', 'Шлем', 40), I('Tune-up', 'Профилактика', 35), I('Puncture repair', 'Ремонт прокола', 10)] },
  // Home and auto
  { id: 'plumber', kind: 'enquiry', emoji: '🔧', category: 'Home & auto', name: ['Plumber', 'Сантехник'], brand: 'QuickFix Plumbing', tagline: ['Leaks fixed fast', 'Протечки устраняем быстро'], hours: 'daily', items: [I('Leak repair', 'Устранение протечек'), I('Boiler service', 'Обслуживание котла'), I('Bathroom fitting', 'Установка сантехники'), I('Emergency call-out', 'Аварийный вызов')] },
  { id: 'electrician', kind: 'enquiry', emoji: '💡', category: 'Home & auto', name: ['Electrician', 'Электрик'], brand: 'Bright Spark Electrics', tagline: ['Safe wiring, done right', 'Безопасная проводка, сделанная правильно'], hours: 'daily', items: [I('Sockets and lights', 'Розетки и освещение'), I('Fuse box check', 'Проверка щитка'), I('New wiring', 'Новая проводка'), I('Emergency call-out', 'Аварийный вызов')] },
  { id: 'cleaning', kind: 'enquiry', emoji: '🧹', category: 'Home & auto', name: ['Cleaning service', 'Клининг'], brand: 'Sparkle Cleaning', tagline: ['A spotless home, without the effort', 'Чистый дом без усилий'], hours: 'six', items: [I('Home cleaning', 'Уборка дома'), I('Deep cleaning', 'Генеральная уборка'), I('Office cleaning', 'Уборка офиса'), I('Window cleaning', 'Мытьё окон')] },
  { id: 'locksmith', kind: 'enquiry', emoji: '🔑', category: 'Home & auto', name: ['Locksmith', 'Слесарь по замкам'], brand: 'KeyPoint Locksmith', tagline: ['Locked out? We are on our way', 'Заперлись? Мы уже едем'], hours: 'daily', items: [I('Door unlocking', 'Вскрытие двери'), I('Lock change', 'Замена замка'), I('Key cutting', 'Изготовление ключей'), I('Safe opening', 'Вскрытие сейфа')] },
  { id: 'car_wash', kind: 'booking', emoji: '🚿', category: 'Home & auto', name: ['Car wash', 'Автомойка'], brand: 'Shine Car Wash', tagline: ['A clean car in minutes', 'Чистая машина за минуты'], hours: 'daily', items: [I('Quick wash', 'Быстрая мойка', 10), I('Full wash', 'Полная мойка', 20), I('Interior cleaning', 'Химчистка салона', 30), I('Wax polish', 'Полировка воском', 40)] },
  { id: 'auto_repair', kind: 'enquiry', emoji: '🛠️', category: 'Home & auto', name: ['Auto repair', 'Автосервис'], brand: 'Gear Up Garage', tagline: ['Honest repairs, fair prices', 'Честный ремонт по справедливым ценам'], hours: 'six', items: [I('Oil change', 'Замена масла'), I('Brake service', 'Обслуживание тормозов'), I('Tyre change', 'Замена шин'), I('Full inspection', 'Полная диагностика')] },
  // Professionals
  { id: 'lawyer', kind: 'enquiry', emoji: '⚖️', category: 'Professionals', name: ['Law office', 'Юридическая контора'], brand: 'Clarke & Moore Law', tagline: ['Clear advice you can act on', 'Понятные советы, по которым можно действовать'], hours: 'office', items: [I('Contracts', 'Договоры'), I('Family law', 'Семейное право'), I('Property law', 'Недвижимость'), I('Business advice', 'Консультации для бизнеса')] },
  { id: 'accountant', kind: 'enquiry', emoji: '🧾', category: 'Professionals', name: ['Accountant', 'Бухгалтер'], brand: 'Balance Accounting', tagline: ['Your numbers, in good order', 'Ваши цифры в порядке'], hours: 'office', items: [I('Tax returns', 'Налоговые декларации'), I('Bookkeeping', 'Ведение учёта'), I('Payroll', 'Расчёт зарплаты'), I('Business setup', 'Открытие бизнеса')] },
  { id: 'photographer', kind: 'enquiry', emoji: '📷', category: 'Professionals', name: ['Photographer', 'Фотограф'], brand: 'Lumen Photography', tagline: ['Moments worth keeping', 'Моменты, которые стоит сохранить'], hours: 'six', items: [I('Portrait session', 'Портретная съёмка'), I('Family session', 'Семейная съёмка'), I('Event coverage', 'Съёмка мероприятий'), I('Product photos', 'Предметная съёмка')] },
  { id: 'interior_design', kind: 'enquiry', emoji: '🛋️', category: 'Professionals', name: ['Interior designer', 'Дизайнер интерьеров'], brand: 'Nook Interior Design', tagline: ['Rooms that feel like you', 'Комнаты, в которых чувствуешь себя собой'], hours: 'office', items: [I('Room redesign', 'Редизайн комнаты'), I('Full home design', 'Дизайн всего дома'), I('Colour consultation', 'Консультация по цвету'), I('Furniture sourcing', 'Подбор мебели')] },
];

export interface IndustryTemplate {
  id: string;
  name: string;
  emoji: string;
  category: string;
  description: string;
}
export interface IndustryBundle extends IndustryTemplate {
  flow: FlowNode[];
  app: MiniApp;
}
export interface IndustryApp extends IndustryTemplate {
  app: MiniApp;
}

const ADDRESS = '12 Main Street';
const PHONE = '+1 555 0100';
const address = () => tr(ADDRESS, '12 Main Street');
const withPrice = (item: Item, sep: string): [string, string] => [item[2] ? `${item[0]}${sep}${item[2]}€` : item[0], item[2] ? `${item[1]}${sep}${item[2]}€` : item[1]];
/** A button for an item: its name, and its price when it has one */
const buttonLabel = (item: Item) => tr(...withPrice(item, ' · '));
/** One line per item, with its price, as one text (texts are translated whole) */
const priceLines = (items: readonly Item[]) => tr(items.map((item) => withPrice(item, ' ')[0]).join('\n'), items.map((item) => withPrice(item, ' ')[1]).join('\n'));
const bulletLines = (items: readonly Item[]) => tr(items.map((item) => `• ${item[0]}`).join('\n'), items.map((item) => `• ${item[1]}`).join('\n'));
/** Opening hours and the address, as one text */
const hoursAndAddress = (hours: Pair) => tr(`${hours[0]}\n${ADDRESS}`, `${hours[1]}\n12 Main Street`);

// ---- The chat ----

function flowOf(i: Industry): FlowNode[] {
  tr(i.brand, i.brand);
  const welcome = tr(`Hi {{first_name}}! ${i.emoji} Welcome to ${i.brand}. ${i.tagline[0]}`, `Привет, {{first_name}}! ${i.emoji} Добро пожаловать в ${i.brand}. ${i.tagline[1]}`);
  const BACK = [{ id: 'back', label: tr('⬅️ Back to the menu', '⬅️ Назад в меню'), next: 'home' }];
  const start: FlowNode = { id: 'start', type: 'start', trigger: '/start', description: tr('Open the menu', 'Открыть меню'), next: 'home' };
  const hoursNode: FlowNode = { id: 'hours', type: 'message', text: hoursAndAddress(HOURS[i.hours]), buttons: BACK };
  const hoursButton = { id: 'hours', label: tr('🕒 Hours and address', '🕒 Часы работы и адрес'), next: 'hours' };
  const question = (id: string, text: string, variable: string, inputType: 'text' | 'phone', next: string): FlowNode => ({ id, type: 'question', text, variable, inputType, next });
  const name = (next: string) => question('name', tr('Your name?', 'Ваше имя?'), 'name', 'text', next);
  const phone = (next: string) => question('phone', tr('Phone number?', 'Номер телефона?'), 'phone', 'phone', next);

  if (i.kind === 'booking') {
    return [
      start,
      {
        id: 'home',
        type: 'message',
        text: welcome,
        buttons: [
          { id: 'app', label: tr('📱 Book in the app', '📱 Записаться в приложении'), openOwnApp: true },
          { id: 'quick', label: tr('⚡ Quick booking here', '⚡ Быстрая запись здесь'), next: 'service' },
          { id: 'prices', label: tr('💰 Prices', '💰 Цены'), next: 'prices' },
          hoursButton,
        ],
      },
      { id: 'prices', type: 'message', text: priceLines(i.items), buttons: BACK },
      hoursNode,
      {
        id: 'service',
        type: 'message',
        text: tr('Which service would you like?', 'Какая услуга вам нужна?'),
        buttons: i.items.map((item, n) => ({ id: `s${n + 1}`, label: buttonLabel(item), next: 'when' })),
      },
      question('when', tr('{{last_choice}}: which day and time suits you?', '{{last_choice}}: какой день и время вам подходят?'), 'when', 'text', 'name'),
      name('phone'),
      phone('save'),
      { id: 'save', type: 'form', formName: tr('Bookings', 'Записи'), fields: ['last_choice', 'when', 'name', 'phone'], next: 'notify' },
      { id: 'notify', type: 'notify', text: tr('New booking: {{last_choice}}, {{when}} ({{name}}, {{phone}})', 'Новая запись: {{last_choice}}, {{when}} ({{name}}, {{phone}})'), next: 'done' },
      { id: 'done', type: 'message', text: tr("Thanks {{name}}! We'll confirm {{when}} here in the chat. ✅", 'Спасибо, {{name}}! Мы подтвердим {{when}} здесь, в чате. ✅') },
    ];
  }

  if (i.kind === 'order') {
    return [
      start,
      {
        id: 'home',
        type: 'message',
        text: welcome,
        buttons: [
          { id: 'app', label: tr('📱 Order in the app', '📱 Заказать в приложении'), openOwnApp: true },
          { id: 'quick', label: tr('⚡ Order here', '⚡ Заказать здесь'), next: 'pick' },
          { id: 'list', label: tr('📋 Price list', '📋 Прайс-лист'), next: 'list' },
          hoursButton,
        ],
      },
      { id: 'list', type: 'message', text: priceLines(i.items), buttons: BACK },
      hoursNode,
      {
        id: 'pick',
        type: 'message',
        text: tr('What would you like to order?', 'Что бы вы хотели заказать?'),
        buttons: i.items.map((item, n) => ({ id: `p${n + 1}`, label: buttonLabel(item), next: 'name' })),
      },
      name('phone'),
      phone('when'),
      question('when', tr('When would you like to collect it, or have it delivered?', 'Когда вам удобно забрать заказ или получить доставку?'), 'when', 'text', 'save'),
      { id: 'save', type: 'form', formName: tr('Orders', 'Заказы'), fields: ['last_choice', 'name', 'phone', 'when'], next: 'notify' },
      { id: 'notify', type: 'notify', text: tr('New order: {{last_choice}} for {{name}} ({{phone}}), {{when}}', 'Новый заказ: {{last_choice}} для {{name}} ({{phone}}), {{when}}'), next: 'done' },
      { id: 'done', type: 'message', text: tr('Thank you {{name}}! Your order is saved. You pay when you collect or receive it. 🛍️', 'Спасибо, {{name}}! Ваш заказ сохранён. Оплата при получении. 🛍️') },
    ];
  }

  return [
    start,
    {
      id: 'home',
      type: 'message',
      text: welcome,
      buttons: [
        { id: 'app', label: tr('📱 Send a request in the app', '📱 Оставить заявку в приложении'), openOwnApp: true },
        { id: 'quick', label: tr('💬 Send a request here', '💬 Оставить заявку здесь'), next: 'topic' },
        { id: 'what', label: tr('🧰 What we do', '🧰 Чем мы занимаемся'), next: 'what' },
        hoursButton,
      ],
    },
    { id: 'what', type: 'message', text: bulletLines(i.items), buttons: BACK },
    hoursNode,
    {
      id: 'topic',
      type: 'message',
      text: tr('What do you need help with?', 'С чем вам нужна помощь?'),
      buttons: i.items.map((item, n) => ({ id: `t${n + 1}`, label: t([item[0], item[1]]), next: 'details' })),
    },
    question('details', tr('{{last_choice}}: tell us a bit more.', '{{last_choice}}: расскажите немного подробнее.'), 'details', 'text', 'name'),
    name('phone'),
    phone('save'),
    { id: 'save', type: 'form', formName: tr('Requests', 'Заявки'), fields: ['last_choice', 'details', 'name', 'phone'], next: 'notify' },
    { id: 'notify', type: 'notify', text: tr('New request: {{last_choice}} from {{name}} ({{phone}}): {{details}}', 'Новая заявка: {{last_choice}} от {{name}} ({{phone}}): {{details}}'), next: 'done' },
    { id: 'done', type: 'message', text: tr("Thanks {{name}}! We'll call you soon. 📞", 'Спасибо, {{name}}! Скоро вам позвоним. 📞') },
  ];
}

// ---- The Mini App ----

const field = (name: string, text: Pair, type: 'text' | 'phone' | 'longtext', required = false) => ({ name, label: t(text), type, ...(required ? { required } : null) });
const NAME: Pair = ['Your name', 'Ваше имя'];
const PHONE_LABEL: Pair = ['Phone', 'Телефон'];

function appOf(i: Industry, withChat: boolean, index: number): MiniApp {
  const hours = t(HOURS[i.hours]);
  const header = { id: 'h', type: 'header' as const, title: tr(i.brand, i.brand), subtitle: t(i.tagline) };
  const contact = { id: 'c', type: 'contact' as const, phone: PHONE, address: address(), hours, ...(i.kind === 'enquiry' ? { email: 'hello@example.com' } : null) };
  const back = withChat ? [{ id: 'back', type: 'button' as const, label: tr('Back to the chat', 'Вернуться в чат'), action: 'close' as const }] : [];
  const accent = ACCENTS[index % ACCENTS.length]!;
  const priceRows = i.items.map((item) => ({ label: t([item[0], item[1]]), value: `${item[2]}€` }));

  if (i.kind === 'booking') {
    return {
      version: 1,
      buttonText: tr('Book a visit', 'Записаться'),
      accent,
      blocks: [
        header,
        { id: 'pr', type: 'rows', title: tr('Prices', 'Цены'), rows: priceRows },
        {
          id: 'l',
          type: 'list',
          title: tr('Why people come back', 'Почему к нам возвращаются'),
          items: [
            { emoji: '⭐', title: tr('Experienced team', 'Опытная команда'), text: tr('Years of practice', 'Годы практики') },
            { emoji: '🤝', title: tr('Friendly service', 'Доброжелательный сервис'), text: tr('Real people answer', 'Вам отвечают живые люди') },
          ],
        },
        {
          id: 'f',
          type: 'form',
          formName: tr('Bookings', 'Записи'),
          submitLabel: tr('Book a slot', 'Записаться'),
          successText: tr("Thanks! We'll confirm your slot soon.", 'Спасибо! Скоро подтвердим вашу запись.'),
          fields: [field('name', NAME, 'text', true), field('phone', PHONE_LABEL, 'phone', true), field('when', ['Preferred day and time', 'Удобный день и время'], 'longtext', true)],
        },
        contact,
        ...back,
      ],
    };
  }

  if (i.kind === 'order') {
    return {
      version: 1,
      buttonText: tr('Order now', 'Заказать'),
      accent,
      blocks: [
        header,
        { id: 'pr', type: 'rows', title: tr('Price list', 'Прайс-лист'), rows: priceRows },
        { id: 't', type: 'text', text: tr('Order ahead and pay when you collect or receive it.', 'Заказывайте заранее, а платите при получении.') },
        {
          id: 'f',
          type: 'form',
          formName: tr('Orders', 'Заказы'),
          submitLabel: tr('Place order', 'Сделать заказ'),
          successText: tr('Thank you! Your order is saved.', 'Спасибо! Ваш заказ сохранён.'),
          fields: [field('name', NAME, 'text', true), field('phone', PHONE_LABEL, 'phone', true), field('order', ['What would you like?', 'Что бы вы хотели?'], 'longtext', true), field('when', ['Pickup or delivery time', 'Время получения или доставки'], 'text')],
        },
        contact,
        ...back,
      ],
    };
  }

  return {
    version: 1,
    buttonText: tr('Get in touch', 'Связаться'),
    accent,
    blocks: [
      header,
      { id: 'l', type: 'list', title: tr('What we do', 'Чем мы занимаемся'), items: i.items.map((item) => ({ emoji: '✔️', title: t([item[0], item[1]]) })) },
      {
        id: 'f',
        type: 'form',
        formName: tr('Requests', 'Заявки'),
        submitLabel: tr('Send request', 'Отправить заявку'),
        successText: tr("Thanks! We'll call you soon.", 'Спасибо! Скоро вам позвоним.'),
        fields: [field('name', NAME, 'text', true), field('phone', PHONE_LABEL, 'phone', true), field('topic', ['What do you need help with?', 'С чем вам нужна помощь?'], 'text', true), field('details', ['Details', 'Подробности'], 'longtext')],
      },
      contact,
      ...back,
    ],
  };
}

const BUNDLE_BLURB: Record<Kind, Pair> = {
  booking: ['A chat menu with prices and quick booking, and an app with the price list and booking form.', 'Меню в чате с ценами и быстрой записью и приложение с прайс-листом и формой записи.'],
  order: ['A chat menu with the price list and quick orders, and an app with the full order form.', 'Меню в чате с прайс-листом и быстрыми заказами и приложение с полной формой заказа.'],
  enquiry: ['A chat that explains what you do and takes requests, and an app with the full request form.', 'Чат, который рассказывает, чем вы занимаетесь, и принимает заявки, и приложение с полной формой заявки.'],
};
const APP_BLURB: Record<Kind, Pair> = {
  booking: ['A price list, why people come back, a booking form and your address and hours.', 'Прайс-лист, причины возвращаться, форма записи, адрес и часы работы.'],
  order: ['The price list, an order form and your hours. Customers pay when they collect or receive it.', 'Прайс-лист, форма заказа и часы работы. Клиенты платят при получении.'],
  enquiry: ['What you do, a request form and your contact details.', 'Чем вы занимаетесь, форма заявки и ваши контакты.'],
};

const category = (i: Industry) => tr(i.category, CATEGORY_RU[i.category]!);

/** Chat and Mini App together, for the "Chat + app" templates (and, taken apart, the chat-only and app-only ones) */
export const INDUSTRY_BUNDLES: IndustryBundle[] = INDUSTRIES.map((i, n) => ({
  id: i.id,
  name: t(i.name),
  emoji: i.emoji,
  category: category(i),
  description: t(BUNDLE_BLURB[i.kind]),
  flow: flowOf(i),
  app: appOf(i, true, n),
}));

/** The Mini App of each, on its own (no way back to a chat that is not there) */
export const INDUSTRY_APPS: IndustryApp[] = INDUSTRIES.map((i, n) => ({
  id: i.id,
  name: t(i.name),
  emoji: i.emoji,
  category: category(i),
  description: t(APP_BLURB[i.kind]),
  app: appOf(i, false, n),
}));
