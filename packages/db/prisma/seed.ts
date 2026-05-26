import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding templates...');

  // 1. Welcome Bot
  await prisma.template.upsert({
    where: { id: 'tpl_welcome' },
    update: {},
    create: {
      id: 'tpl_welcome',
      name: 'Welcome Bot',
      description: 'A simple bot that greets users and introduces itself.',
      category: 'General',
      previewText: '👋 Welcome! I\'m {BotName}. How can I help you today?',
      commands: {
        create: [
          {
            trigger: '/start',
            responseText: '👋 Welcome! I\'m {BotName}. How can I help you today?\n\nType /help to see what I can do.',
            sortOrder: 0,
          },
          {
            trigger: '/help',
            responseText: 'Here\'s what I can do:\n\n/start — Get started\n/help — Show this help message',
            sortOrder: 1,
          },
        ],
      },
    },
  });

  // 2. FAQ Bot
  await prisma.template.upsert({
    where: { id: 'tpl_faq' },
    update: {},
    create: {
      id: 'tpl_faq',
      name: 'FAQ Bot',
      description: 'Answers common questions with inline button navigation.',
      category: 'Support',
      previewText: 'Hello! Ask me anything. Use the buttons below to explore.',
      commands: {
        create: [
          {
            trigger: '/start',
            responseText: 'Hello! Ask me anything. Use the buttons below to explore. 👇',
            replyMarkup: {
              inline_keyboard: [
                [
                  { text: 'What is this bot?', callback_data: '/faq_what' },
                  { text: 'What can you do?', callback_data: '/faq_can' },
                ],
                [
                  { text: 'Contact support', callback_data: '/faq_contact' },
                ],
              ],
            },
            sortOrder: 0,
          },
          {
            trigger: '/faq_what',
            responseText: '🤖 This is an FAQ bot built with House of Bots. It helps answer your most common questions automatically, 24/7.',
            sortOrder: 1,
          },
          {
            trigger: '/faq_can',
            responseText: '✨ I can:\n• Answer frequently asked questions\n• Guide you to the right resources\n• Connect you with support\n\nJust type a command or tap a button!',
            sortOrder: 2,
          },
          {
            trigger: '/faq_contact',
            responseText: '📬 To reach our support team:\n\nEmail: support@example.com\nHours: Mon–Fri, 9am–5pm\n\nWe\'ll get back to you within 24 hours.',
            sortOrder: 3,
          },
        ],
      },
    },
  });

  // 3. Contact Bot
  await prisma.template.upsert({
    where: { id: 'tpl_contact' },
    update: {},
    create: {
      id: 'tpl_contact',
      name: 'Contact Bot',
      description: 'Collects messages and provides contact information.',
      category: 'Support',
      previewText: 'Get in touch with us directly through this bot.',
      commands: {
        create: [
          {
            trigger: '/start',
            responseText: '👋 Hi there! Welcome to our contact bot.\n\nYou can reach us directly here. Simply type your message and we\'ll get back to you as soon as possible.\n\nType /help for more options.',
            sortOrder: 0,
          },
          {
            trigger: '/help',
            responseText: '📋 How to use this bot:\n\n• Type any message to send us a note\n• Use /contact for our contact details\n• Use /hours to see our business hours',
            sortOrder: 1,
          },
          {
            trigger: '/contact',
            responseText: '📞 Contact Information:\n\n🌐 Website: https://example.com\n📧 Email: hello@example.com\n📱 Phone: +1 (555) 000-0000\n📍 Address: 123 Main Street, City, Country',
            sortOrder: 2,
          },
          {
            trigger: '/hours',
            responseText: '🕐 Business Hours:\n\nMonday – Friday: 9:00 AM – 6:00 PM\nSaturday: 10:00 AM – 4:00 PM\nSunday: Closed\n\nAll times in UTC.',
            sortOrder: 3,
          },
        ],
      },
    },
  });

  // 4. Menu Bot
  await prisma.template.upsert({
    where: { id: 'tpl_menu' },
    update: {},
    create: {
      id: 'tpl_menu',
      name: 'Menu Bot',
      description: 'Displays a navigable menu with categories and items.',
      category: 'Business',
      previewText: 'Here\'s our menu 🍽️ — tap a category to explore!',
      commands: {
        create: [
          {
            trigger: '/start',
            responseText: '🍽️ Welcome to our menu bot!\n\nBrowse our offerings using the menu below. Use /menu to see all categories.',
            sortOrder: 0,
          },
          {
            trigger: '/menu',
            responseText: 'Here\'s our menu 🍽️ — tap a category to explore!',
            replyMarkup: {
              inline_keyboard: [
                [
                  { text: '🥗 Starters', callback_data: '/menu_starters' },
                  { text: '🍖 Mains', callback_data: '/menu_mains' },
                ],
                [
                  { text: '🍰 Desserts', callback_data: '/menu_desserts' },
                  { text: '🥤 Drinks', callback_data: '/menu_drinks' },
                ],
              ],
            },
            sortOrder: 1,
          },
          {
            trigger: '/menu_starters',
            responseText: '🥗 *Starters*\n\n• Caesar Salad — $8\n• Garlic Bread — $5\n• Soup of the Day — $7\n• Bruschetta — $9\n\nType /menu to go back.',
            sortOrder: 2,
          },
          {
            trigger: '/menu_mains',
            responseText: '🍖 *Main Courses*\n\n• Grilled Chicken — $18\n• Pasta Carbonara — $16\n• Veggie Burger — $14\n• Salmon Fillet — $22\n\nType /menu to go back.',
            sortOrder: 3,
          },
          {
            trigger: '/menu_desserts',
            responseText: '🍰 *Desserts*\n\n• Chocolate Lava Cake — $9\n• Tiramisu — $8\n• Ice Cream (3 scoops) — $6\n• Cheesecake — $8\n\nType /menu to go back.',
            sortOrder: 4,
          },
          {
            trigger: '/menu_drinks',
            responseText: '🥤 *Drinks*\n\n• Soft Drinks — $3\n• Fresh Juice — $5\n• Craft Beer — $7\n• House Wine — $9\n\nType /menu to go back.',
            sortOrder: 5,
          },
        ],
      },
    },
  });

  // 5. Link-in-Bio Bot
  await prisma.template.upsert({
    where: { id: 'tpl_linkinbio' },
    update: {},
    create: {
      id: 'tpl_linkinbio',
      name: 'Link-in-Bio Bot',
      description: 'Share all your important links in one place.',
      category: 'Personal',
      previewText: 'Here are my links 🔗 — tap to visit!',
      commands: {
        create: [
          {
            trigger: '/start',
            responseText: '🔗 Here are all my links — tap to visit!',
            replyMarkup: {
              inline_keyboard: [
                [{ text: '🌐 Website', url: 'https://example.com' }],
                [{ text: '📸 Instagram', url: 'https://instagram.com/example' }],
                [{ text: '🐦 Twitter / X', url: 'https://twitter.com/example' }],
                [{ text: '💼 LinkedIn', url: 'https://linkedin.com/in/example' }],
                [{ text: '📺 YouTube', url: 'https://youtube.com/@example' }],
              ],
            },
            sortOrder: 0,
          },
          {
            trigger: '/links',
            responseText: '🔗 Here are my links — tap to visit!',
            replyMarkup: {
              inline_keyboard: [
                [{ text: '🌐 Website', url: 'https://example.com' }],
                [{ text: '📸 Instagram', url: 'https://instagram.com/example' }],
                [{ text: '🐦 Twitter / X', url: 'https://twitter.com/example' }],
                [{ text: '💼 LinkedIn', url: 'https://linkedin.com/in/example' }],
                [{ text: '📺 YouTube', url: 'https://youtube.com/@example' }],
              ],
            },
            sortOrder: 1,
          },
          {
            trigger: '/about',
            responseText: '👋 Hey! I\'m a creator sharing my work across the web.\n\nUse /start to see all my links, or /links for a quick list.',
            sortOrder: 2,
          },
        ],
      },
    },
  });

  console.log('✅ Templates seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
