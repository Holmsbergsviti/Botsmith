// Your bots, New bot wizard and the Templates page
const ru: Record<string, string> = {
  // Your bots
  Published: 'Опубликованные',
  Drafts: 'Черновики',
  'Live in Telegram': 'Работают в Telegram',
  'Build and test here, publish when you are ready': 'Собирайте и проверяйте здесь, публикуйте, когда будете готовы',
  'Created {date}': 'Создан {date}',
  '1 user': '1 пользователь',
  '{count} people': '{count} человек|{count} человека|{count} человек',
  '{used} of {limit} people': '{used} из {limit} человек',
  'See details': 'Подробнее',
  'Welcome back, {name} 👋': 'С возвращением, {name} 👋',
  'Welcome back 👋': 'С возвращением 👋',
  'Manage your bots and track performance.': 'Управляйте ботами и следите за результатами.',
  'Bot paused': 'Бот поставлен на паузу',
  'Bot activated! 🚀': 'Бот включён! 🚀',
  'Failed to toggle bot status': 'Не удалось изменить состояние бота',
  'Second copy': 'Вторая копия',
  'Shared with you': 'Доступен вам',
  '{count} users': '{count} пользователь|{count} пользователя|{count} пользователей',
  '{count} commands': '{count} команда|{count} команды|{count} команд',
  "You haven't built a bot yet.": 'У вас пока нет ботов.',
  "Let's change that.": 'Давайте это исправим.',
  'Create your first Telegram bot in under 5 minutes. No code required.':
    'Создайте первого Telegram-бота меньше чем за 5 минут. Код не нужен.',
  'Create your first bot': 'Создать первого бота',

  // New bot
  "Welcome! I'm ready to help.": 'Добро пожаловать! Я готов помочь.',
  'Please enter a bot token': 'Введите токен бота',
  'This bot was already set up in another Botsmith account. You now share it and edit the same bot.':
    'Этот бот уже подключён в другом аккаунте Botsmith. Теперь он доступен и вам — вы редактируете одного и того же бота.',
  'Invalid token': 'Неверный токен',
  'Bot creation failed': 'Не удалось создать бота',
  'Your bot is live! 🚀': 'Ваш бот запущен! 🚀',
  'Setup failed': 'Не удалось завершить настройку',
  'Connect token': 'Токен',
  Customize: 'Настройка',
  'Choose template': 'Шаблон',
  'Create a new bot': 'Новый бот',
  'Get your bot up and running in 2 steps.': 'Запустите бота за 2 шага.',
  'Connect your bot token': 'Подключите токен бота',
  '1. Open Telegram and search for {botfather}': '1. Откройте Telegram и найдите {botfather}',
  '2. Send {command} and follow the prompts.': '2. Отправьте {command} и следуйте подсказкам.',
  '3. Copy the API token and paste it below.': '3. Скопируйте API-токен и вставьте его ниже.',
  'Bot token': 'Токен бота',
  'Your token is encrypted before storage. We never expose raw tokens.':
    'Токен шифруется перед сохранением. Мы никогда не показываем его в открытом виде.',
  'Verified! Connected to {bot}': 'Готово! Подключён {bot}',
  'Verify & continue': 'Проверить и продолжить',
  'No bot yet, or just looking around?': 'Ещё нет бота или просто осматриваетесь?',
  'Customize your bot': 'Настройте бота',
  'Give your bot a name and a welcome message.': 'Задайте боту имя и приветственное сообщение.',
  'Connected to {bot}': 'Подключён {bot}',
  'Bot display name': 'Отображаемое имя бота',
  'Welcome message': 'Приветственное сообщение',
  'Sent when a user starts a conversation with your bot.': 'Отправляется, когда человек начинает разговор с ботом.',
  'Choose a template': 'Выберите шаблон',
  'Start with a template or launch from scratch.': 'Начните с шаблона или с чистого листа.',
  'Start from scratch': 'С чистого листа',
  'Add commands manually in the bot editor.': 'Команды добавите вручную в редакторе бота.',
  'Launch bot': 'Запустить бота',

  // Starter templates stored in the database (packages/db/prisma/seed.ts)
  'Welcome Bot': 'Бот-приветствие',
  'A simple bot that greets users and introduces itself.': 'Простой бот, который здоровается и рассказывает о себе.',
  'FAQ Bot': 'Бот с ответами на вопросы',
  'Answers common questions with inline button navigation.': 'Отвечает на частые вопросы, навигация кнопками.',
  'Contact Bot': 'Бот для связи',
  'Collects messages and provides contact information.': 'Принимает сообщения и даёт контактную информацию.',
  'Menu Bot': 'Бот-меню',
  'Displays a navigable menu with categories and items.': 'Показывает меню с разделами и пунктами.',
  'Link-in-Bio Bot': 'Бот со ссылками',
  'Share all your important links in one place.': 'Все важные ссылки в одном месте.',
  General: 'Общее',
  Support: 'Поддержка',
  Business: 'Бизнес',
  Personal: 'Личное',

  // Templates page
  'Start from a ready-made bot or Mini App, then change the texts, buttons and pictures to fit your business.':
    'Начните с готового бота или мини-приложения, а потом поменяйте тексты, кнопки и картинки под свой бизнес.',
  'Chat bots ({count})': 'Чат-боты ({count})',
  'Mini Apps ({count})': 'Мини-приложения ({count})',
  'Use in': 'Использовать в',
  'Use in {bot}': 'Использовать в {bot}',
  'Sign up to use this': 'Зарегистрируйтесь, чтобы использовать',
  'Add a bot first': 'Сначала добавьте бота',

  'Key problem': 'Проблема с ключом',
  'Fix the key': 'Исправить ключ',

  'Paused, not used for 30 days': 'На паузе: не использовался 30 дней',

  '{count} new': '{count} нов.',
};

export default ru;
