import type { FlowNode, MiniApp } from '@hob/flow';
import { APP_TEMPLATES } from '../components/miniapp/appBlocks';

// A bundle is a chat bot and a Mini App for the same business, made to go together: the chat
// has a button that opens the app, the app has a way back to the chat, and where both collect
// the same thing (bookings, tickets, sign-ups) they use the same form name and fields, so
// every answer lands in one Submissions list. The app side is the matching APP_TEMPLATES
// entry, so its texts live in one place. Texts here reach the screen through t(), so
// data.test.ts checks their Russian.

export interface Bundle {
  id: string;
  name: string;
  emoji: string;
  category: string;
  description: string;
  flow: FlowNode[];
  app: MiniApp;
}

/** The app of a Mini App template, with a way back to the chat at the bottom if it has none. */
const appOf = (id: string): MiniApp => {
  const template = APP_TEMPLATES.find((tpl) => tpl.id === id);
  if (!template) throw new Error(`No Mini App template "${id}"`);
  const app = template.app;
  const hasWayBack = app.blocks.some((b) => b.type === 'button' && b.action === 'close');
  if (hasWayBack) return app;
  return { ...app, blocks: [...app.blocks, { id: 'back', type: 'button', label: 'Back to the chat', action: 'close' }] };
};

const START = (description: string, next = 'home'): FlowNode => ({ id: 'start', type: 'start', trigger: '/start', description, next });
const BACK = [{ id: 'back', label: '⬅️ Back to the menu', next: 'home' }];

export const BUNDLES: Bundle[] = [
  {
    id: 'barbershop',
    name: 'Barbershop',
    emoji: '💈',
    category: 'Services',
    description: 'A chat menu with prices and quick booking, and an app with the full price list and booking form.',
    app: appOf('barbershop'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! ✂️ Welcome to Sharp Cuts. How can we help?',
        buttons: [
          { id: 'app', label: '📱 Book in the app', openOwnApp: true },
          { id: 'quick', label: '⚡ Quick booking here', next: 'name' },
          { id: 'prices', label: '💰 Prices', next: 'prices' },
          { id: 'hours', label: '🕒 Hours and address', next: 'hours' },
        ],
      },
      { id: 'prices', type: 'message', text: 'Haircut 25€\nBeard trim 15€\nHaircut and beard 35€\nKids cut 18€', buttons: BACK },
      { id: 'hours', type: 'message', text: 'Mon–Sat 9:00–20:00\n12 Main Street', buttons: BACK },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'phone' },
      { id: 'phone', type: 'question', text: 'Phone number?', variable: 'phone', inputType: 'phone', next: 'when' },
      { id: 'when', type: 'question', text: 'Which day and time suits you?', variable: 'when', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Barber bookings', fields: ['name', 'phone', 'when'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New booking: {{name}}, {{phone}}, {{when}}', next: 'done' },
      { id: 'done', type: 'message', text: "Thanks {{name}}! We'll confirm your slot here in the chat. ✂️" },
    ],
  },
  {
    id: 'bakery',
    name: 'Bakery pre-orders',
    emoji: '🥐',
    category: 'Shop',
    description: 'A chat menu with the bakes of the day and quick pre-orders, and an app with the full pre-order form.',
    app: appOf('bakery'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🥐 Fresh from the oven at Golden Crust. What would you like?',
        buttons: [
          { id: 'app', label: '📱 Pre-order in the app', openOwnApp: true },
          { id: 'quick', label: '⚡ Pre-order here', next: 'name' },
          { id: 'bakes', label: "🥐 Today's bakes", next: 'bakes' },
          { id: 'hours', label: '🕒 Hours and address', next: 'hours' },
        ],
      },
      { id: 'bakes', type: 'message', text: 'Sourdough loaf 5€\nCroissant 2€\nCinnamon roll 3€\nBaguette 2€', buttons: BACK },
      { id: 'hours', type: 'message', text: 'Daily 7:00–19:00\n5 Baker Street', buttons: BACK },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'order' },
      { id: 'order', type: 'question', text: 'What would you like to order?', variable: 'order', inputType: 'text', next: 'pickup' },
      { id: 'pickup', type: 'question', text: 'When will you pick it up?', variable: 'pickup', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Bakery pre-orders', fields: ['name', 'order', 'pickup'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New pre-order from {{name}}: {{order}} (pickup {{pickup}})', next: 'done' },
      { id: 'done', type: 'message', text: 'Thank you {{name}}! Your order is saved. See you at the bakery. 🥐' },
    ],
  },
  {
    id: 'coaching',
    name: 'Coaching sessions',
    emoji: '🧭',
    category: 'Services',
    description: 'A chat that explains how sessions work and takes intro requests, and an app that sells sessions for Stars.',
    app: appOf('coaching'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🧭 Ready to find your next step?',
        buttons: [
          { id: 'app', label: '📱 Book a session', openOwnApp: true },
          { id: 'how', label: '❓ How it works', next: 'how' },
          { id: 'intro', label: '📞 Free intro call', next: 'name' },
        ],
      },
      {
        id: 'how',
        type: 'message',
        text: 'Sessions are 50 minutes on video. After booking, we agree a time here in the chat and meet online. You can reschedule up to 24 hours before.',
        buttons: BACK,
      },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'topic' },
      { id: 'topic', type: 'question', text: 'What would you like help with?', variable: 'topic', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Intro calls', fields: ['name', 'topic'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New intro request from {{name}}: {{topic}}', next: 'done' },
      { id: 'done', type: 'message', text: 'Thank you {{name}}! I will reply within a day.' },
    ],
  },
  {
    id: 'pet_care',
    name: 'Pet care',
    emoji: '🐾',
    category: 'Services',
    description: 'A chat that answers price questions, takes requests or hands over to you, and an app with reviews and a request form.',
    app: appOf('pet_care'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🐾 Welcome to Happy Paws. How can we help?',
        buttons: [
          { id: 'app', label: '📱 Book care', openOwnApp: true },
          { id: 'prices', label: '💰 Prices', next: 'prices' },
          { id: 'quick', label: '⚡ Quick request here', next: 'name' },
          { id: 'human', label: '🙋 Talk to a person', next: 'human' },
        ],
      },
      { id: 'prices', type: 'message', text: 'Dog walk (30 min) 12€\nPet sitting (per day) 30€\nGrooming 40€', buttons: BACK },
      { id: 'human', type: 'human', text: "I'm connecting you with our team. We usually reply within a few minutes." },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'phone' },
      { id: 'phone', type: 'question', text: 'Phone number?', variable: 'phone', inputType: 'phone', next: 'pet' },
      { id: 'pet', type: 'question', text: 'Tell us about your pet and what you need.', variable: 'pet', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Pet care requests', fields: ['name', 'phone', 'pet'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New pet care request: {{name}}, {{phone}}: {{pet}}', next: 'done' },
      { id: 'done', type: 'message', text: "Thanks {{name}}! We'll message you to arrange a meeting. 🐾" },
    ],
  },
  {
    id: 'guesthouse',
    name: 'Guesthouse',
    emoji: '🏨',
    category: 'Travel',
    description: 'A chat with rooms, prices and check-in info and quick availability requests, and an app with the full details and map.',
    app: appOf('guesthouse'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🏨 Welcome to Seaside Guesthouse.',
        buttons: [
          { id: 'app', label: '📱 Book a room', openOwnApp: true },
          { id: 'rooms', label: '🛏️ Rooms and prices', next: 'rooms' },
          { id: 'info', label: '🕒 Check-in and Wi-Fi', next: 'info' },
          { id: 'ask', label: '⚡ Ask for availability', next: 'name' },
        ],
      },
      { id: 'rooms', type: 'message', text: 'Single room 60€\nDouble room 85€\nFamily room 120€', buttons: BACK },
      {
        id: 'info',
        type: 'message',
        text: 'Check-in from 14:00, check-out by 11:00. Breakfast is included and Wi-Fi is free in every room.',
        buttons: BACK,
      },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'email' },
      { id: 'email', type: 'question', text: 'Your email?', variable: 'email', inputType: 'email', next: 'dates' },
      { id: 'dates', type: 'question', text: 'Which dates do you want to stay?', variable: 'dates', inputType: 'text', next: 'guests' },
      { id: 'guests', type: 'question', text: 'How many guests?', variable: 'guests', inputType: 'number', next: 'save' },
      { id: 'save', type: 'form', formName: 'Room requests', fields: ['name', 'email', 'dates', 'guests'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'Room request: {{name}}, {{email}}, {{dates}}, {{guests}} guests', next: 'done' },
      { id: 'done', type: 'message', text: "Thank you {{name}}! We'll confirm availability by email." },
    ],
  },
  {
    id: 'conference',
    name: 'Conference',
    emoji: '🎤',
    category: 'Events',
    description: 'A chat with the schedule and venue and quick registration, and an app with the countdown, topics and full registration form.',
    app: appOf('conference'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🎤 Welcome to DevDay 2027.',
        buttons: [
          { id: 'app', label: '📱 Register in the app', openOwnApp: true },
          { id: 'schedule', label: '🗓️ Schedule', next: 'schedule' },
          { id: 'venue', label: '📍 Venue', next: 'venue' },
          { id: 'reg', label: '⚡ Register here', next: 'name' },
        ],
      },
      {
        id: 'schedule',
        type: 'message',
        text: '09:00 Doors open\n10:00 Opening keynote\n12:30 Lunch and networking\n14:00 Talks in two tracks\n18:00 Closing party',
        buttons: BACK,
      },
      { id: 'venue', type: 'message', text: '1 Expo Square. Doors open at 8:00.', buttons: BACK },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'email' },
      { id: 'email', type: 'question', text: 'Your email?', variable: 'email', inputType: 'email', next: 'company' },
      { id: 'company', type: 'question', text: 'Which company are you with?', variable: 'company', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Conference registration', fields: ['name', 'email', 'company'], next: 'tag' },
      { id: 'tag', type: 'tag', add: ['attendee'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New registration: {{name}}, {{company}}', next: 'done' },
      { id: 'done', type: 'message', text: "You're registered, {{name}}! We'll send your ticket here in the chat. 🎟️" },
    ],
  },
  {
    id: 'giveaway',
    name: 'Giveaway',
    emoji: '🎁',
    category: 'Marketing',
    description: 'Let people enter in the chat or in the app. Both entries land in one list, and the app shows a live counter.',
    app: appOf('giveaway_app'),
    flow: [
      START('Enter the giveaway'),
      {
        id: 'home',
        type: 'message',
        text: 'Win a prize! 🎁 Hi {{first_name}}, how would you like to enter?',
        buttons: [
          { id: 'app', label: '📱 Enter in the app', openOwnApp: true },
          { id: 'chat', label: '💬 Enter here in the chat', next: 'name' },
        ],
      },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'contact' },
      { id: 'contact', type: 'question', text: 'Your email or Telegram username, so we can reach the winner:', variable: 'contact', inputType: 'text', next: 'tag' },
      { id: 'tag', type: 'tag', add: ['giveaway'], next: 'save' },
      { id: 'save', type: 'form', formName: 'Giveaway', fields: ['name', 'contact'], next: 'done' },
      { id: 'done', type: 'message', text: "You're in, {{name}}! 🍀 The winner is announced here soon. Good luck!" },
    ],
  },
  {
    id: 'podcast',
    name: 'Podcast',
    emoji: '🎙️',
    category: 'Creators',
    description: 'A chat with links to your episodes and an updates sign-up, and an app with the latest episode and recent ones.',
    app: appOf('podcast'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🎙️ Welcome to The Curious Hour.',
        buttons: [
          { id: 'app', label: '📱 Open the app', openOwnApp: true },
          { id: 'latest', label: '🎧 Latest episode', next: 'latest' },
          { id: 'updates', label: '📬 Get updates', next: 'email' },
        ],
      },
      {
        id: 'latest',
        type: 'message',
        text: 'A new episode every Tuesday. Pick where you like to listen:',
        buttons: [
          { id: 'spotify', label: 'Spotify', url: 'https://open.spotify.com' },
          { id: 'apple', label: 'Apple Podcasts', url: 'https://podcasts.apple.com' },
          ...BACK,
        ],
      },
      { id: 'email', type: 'question', text: 'Which email should we send new episodes to?', variable: 'email', inputType: 'email', next: 'save' },
      { id: 'save', type: 'form', formName: 'Podcast updates', fields: ['email'], next: 'done' },
      { id: 'done', type: 'message', text: "You're subscribed! New episodes land every Tuesday." },
    ],
  },
  {
    id: 'launch',
    name: 'Product launch waitlist',
    emoji: '🚀',
    category: 'Marketing',
    description: 'Collect waitlist emails in the chat or in the app, with a countdown and live sign-up counter in the app.',
    app: appOf('launch'),
    flow: [
      START('Join the waitlist'),
      {
        id: 'home',
        type: 'message',
        text: 'Something new is coming 🚀 Be the first to know.',
        buttons: [
          { id: 'join', label: '🔔 Notify me', next: 'email' },
          { id: 'app', label: "📱 See what's coming", openOwnApp: true },
        ],
      },
      { id: 'email', type: 'question', text: 'Which email should we use?', variable: 'email', inputType: 'email', next: 'tag' },
      { id: 'tag', type: 'tag', add: ['waitlist'], next: 'save' },
      { id: 'save', type: 'form', formName: 'Waitlist', fields: ['email'], next: 'done' },
      { id: 'done', type: 'message', text: "You're on the list! 🎉 We'll message you the moment we launch." },
    ],
  },
  {
    id: 'help_center',
    name: 'Help center',
    emoji: '🛟',
    category: 'Support',
    description: 'A chat that answers the common questions and takes support tickets, and an app with the full help center.',
    app: appOf('help_center'),
    flow: [
      START('Get help'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🛟 How can we help?',
        buttons: [
          { id: 'app', label: '📱 Browse the help center', openOwnApp: true },
          { id: 'order', label: '📦 Where is my order?', next: 'order' },
          { id: 'returns', label: '↩️ Returns', next: 'returns' },
          { id: 'ticket', label: '🎫 Contact support', next: 'ticketOrder' },
        ],
      },
      { id: 'order', type: 'message', text: 'Orders ship within 2 working days. You get a tracking link in this chat.', buttons: BACK },
      { id: 'returns', type: 'message', text: 'Send us the order number within 14 days and we will arrange a pickup.', buttons: BACK },
      { id: 'ticketOrder', type: 'question', text: 'Your order number (or "none"):', variable: 'order', inputType: 'text', next: 'ticketMessage' },
      { id: 'ticketMessage', type: 'question', text: 'How can we help?', variable: 'message', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Support tickets', fields: ['order', 'message'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New ticket (order {{order}}): {{message}}', next: 'done' },
      { id: 'done', type: 'message', text: 'Got it! A person will reply in the chat.' },
    ],
  },
];
