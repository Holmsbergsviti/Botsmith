import type { FlowNode, MiniApp } from '@hob/flow';
import { APP_TEMPLATES } from '../components/miniapp/appBlocks';
import { INDUSTRY_BUNDLES } from './industries';
import { LARP_BUNDLES } from './larp';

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

const BASE_BUNDLES: Bundle[] = [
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
  {
    id: 'gym',
    name: 'Gym and classes',
    emoji: '🏋️',
    category: 'Fitness',
    description: 'A chat with the timetable and free trial booking, and an app with the passes, photos and trial form.',
    app: appOf('gym'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🏋️ Welcome to Iron House Gym.',
        buttons: [
          { id: 'app', label: '📱 Timetable and passes', openOwnApp: true },
          { id: 'timetable', label: '🗓️ This week', next: 'timetable' },
          { id: 'trial', label: '⚡ Book a free class', next: 'name' },
        ],
      },
      {
        id: 'timetable',
        type: 'message',
        text: 'Mon 18:00 HIIT\nTue 19:00 Yoga\nWed 18:00 Strength\nThu 19:00 Boxing\nSat 10:00 Open gym',
        buttons: BACK,
      },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'class' },
      { id: 'class', type: 'question', text: 'Which class would you like to try?', variable: 'class', inputType: 'text', next: 'phone' },
      { id: 'phone', type: 'question', text: 'Phone number?', variable: 'phone', inputType: 'phone', next: 'save' },
      { id: 'save', type: 'form', formName: 'Free trial', fields: ['name', 'class', 'phone'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'Free trial: {{name}}, {{class}}, {{phone}}', next: 'done' },
      { id: 'done', type: 'message', text: "Booked! We'll confirm your time in the chat." },
    ],
  },
  {
    id: 'apartment',
    name: 'Apartment rental',
    emoji: '🏠',
    category: 'Real estate',
    description: 'A chat with the key facts and quick date requests, and an app with photos, amenities and the request form.',
    app: appOf('apartment'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🏠 Welcome to the Sunny loft by the river.',
        buttons: [
          { id: 'app', label: '📱 See photos and book', openOwnApp: true },
          { id: 'facts', label: 'ℹ️ Key facts', next: 'facts' },
          { id: 'prices', label: '💰 Prices per night', next: 'prices' },
          { id: 'ask', label: '⚡ Request dates here', next: 'dates' },
        ],
      },
      { id: 'facts', type: 'message', text: '2 guests · 1 bedroom · free Wi-Fi, air conditioning, free parking and a washing machine.', buttons: BACK },
      { id: 'prices', type: 'message', text: 'Sun–Thu 45 €\nFri–Sat 60 €\n7+ nights -15%', buttons: BACK },
      { id: 'dates', type: 'question', text: 'Which dates do you want to stay?', variable: 'dates', inputType: 'text', next: 'guests' },
      { id: 'guests', type: 'question', text: 'How many guests?', variable: 'guests', inputType: 'number', next: 'name' },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Booking requests', fields: ['dates', 'guests', 'name'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'Booking request: {{name}}, {{dates}}, {{guests}} guests', next: 'done' },
      { id: 'done', type: 'message', text: "Thanks! We'll confirm availability in the chat." },
    ],
  },
  {
    id: 'coffee_shop',
    name: 'Café menu',
    emoji: '☕',
    category: 'Restaurants',
    description: 'A chat with the menu and opening hours that can hand over to you, and an app with photos, prices and reviews.',
    app: appOf('coffee_shop'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! ☕ Welcome to Bean & Leaf.',
        buttons: [
          { id: 'app', label: '📱 Open the full menu', openOwnApp: true },
          { id: 'coffee', label: '☕ Coffee prices', next: 'coffee' },
          { id: 'bakery', label: '🥐 Bakery prices', next: 'bakery' },
          { id: 'hours', label: '🕒 Hours and address', next: 'hours' },
          { id: 'human', label: '🙋 Talk to a person', next: 'human' },
        ],
      },
      { id: 'coffee', type: 'message', text: 'Espresso 2.00 €\nCappuccino 3.00 €\nFlat white 3.50 €\nIced latte 3.80 €', buttons: BACK },
      { id: 'bakery', type: 'message', text: 'Croissant 2.20 €\nCinnamon roll 2.80 €\nBanana bread 3.00 €', buttons: BACK },
      { id: 'hours', type: 'message', text: 'Every day 7:30–20:00\nKralja Petra 12, Belgrade', buttons: BACK },
      { id: 'human', type: 'human', text: "I'm connecting you with our team. We usually reply within a few minutes." },
    ],
  },
  {
    id: 'clinic',
    name: 'Clinic appointments',
    emoji: '🦷',
    category: 'Services',
    description: 'A chat with prices and quick appointment requests, and an app with services, answers and the full request form.',
    app: appOf('clinic'),
    flow: [
      START('Open the menu'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🦷 Welcome to Smile Dental. How can we help?',
        buttons: [
          { id: 'app', label: '📱 Book a visit', openOwnApp: true },
          { id: 'prices', label: '💰 Services and prices', next: 'prices' },
          { id: 'cancel', label: '❓ Can I cancel?', next: 'cancel' },
          { id: 'quick', label: '⚡ Request a visit here', next: 'name' },
        ],
      },
      { id: 'prices', type: 'message', text: 'Check-up 25 €\nCleaning 40 €\nFilling from 50 €\nWhitening 150 €', buttons: BACK },
      { id: 'cancel', type: 'message', text: 'Yes, up to 24 hours before, free of charge.', buttons: BACK },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'phone' },
      { id: 'phone', type: 'question', text: 'Phone number?', variable: 'phone', inputType: 'phone', next: 'when' },
      { id: 'when', type: 'question', text: 'Which day and time suits you?', variable: 'when', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Appointments', fields: ['name', 'phone', 'when'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New appointment request: {{name}}, {{phone}}, {{when}}', next: 'done' },
      { id: 'done', type: 'message', text: "Thanks! We'll confirm the time in the chat." },
    ],
  },
  {
    id: 'digital_shop',
    name: 'Digital shop',
    emoji: '🛍️',
    category: 'Shop',
    description: 'Sell in the chat or in the app: the chat takes a Stars payment for one product, the app shows the whole shop.',
    app: appOf('digital_shop'),
    flow: [
      START('Open the shop'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🛍️ Welcome to our shop. Everything is digital and arrives right here.',
        buttons: [
          { id: 'app', label: '📱 Open the whole shop', openOwnApp: true },
          { id: 'planner', label: '⭐ Buy the Notion planner (75 Stars)', next: 'pay' },
          { id: 'what', label: '❓ How does it work?', next: 'how' },
        ],
      },
      { id: 'how', type: 'message', text: 'After paying, your download link arrives in this chat within a minute.', buttons: BACK },
      { id: 'pay', type: 'payment', title: 'Notion planner', description: 'Plan your week, habits and goals', amount: 75, currency: 'XTR', next: 'tag' },
      { id: 'tag', type: 'tag', add: ['customer'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New sale: Notion planner (75 ⭐)', next: 'deliver' },
      {
        id: 'deliver',
        type: 'message',
        text: 'Thank you! 🎉 Here is your planner. Want to see more in the shop?',
        buttons: [
          { id: 'dl', label: '⬇️ Download', url: 'https://example.com/planner.pdf' },
          { id: 'more', label: '📱 More in the shop', openOwnApp: true },
        ],
      },
    ],
  },
  {
    id: 'newsletter',
    name: 'Newsletter sign-up',
    emoji: '📰',
    category: 'Marketing',
    description: 'Subscribe in the chat or in the app, with every address in one list.',
    app: appOf('newsletter'),
    flow: [
      START('Subscribe'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 📰 The 5 best things in tech, every Sunday.',
        buttons: [
          { id: 'join', label: '📬 Subscribe here', next: 'email' },
          { id: 'app', label: '📱 Read more in the app', openOwnApp: true },
        ],
      },
      { id: 'email', type: 'question', text: 'Which email should we send it to?', variable: 'email', inputType: 'email', next: 'tag' },
      { id: 'tag', type: 'tag', add: ['subscriber'], next: 'save' },
      { id: 'save', type: 'form', formName: 'Newsletter', fields: ['email'], next: 'done' },
      { id: 'done', type: 'message', text: "You're in! The next issue lands on Sunday." },
    ],
  },
  {
    id: 'feedback',
    name: 'Feedback survey',
    emoji: '📝',
    category: 'Support',
    description: 'Collect feedback in the chat or in the app, with every answer in one list and an alert for each.',
    app: appOf('feedback'),
    flow: [
      START('Share your feedback'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! How did we do? It takes 30 seconds.',
        buttons: [
          { id: 'chat', label: '💬 Answer here in the chat', next: 'rating' },
          { id: 'app', label: '📱 Fill it in the app', openOwnApp: true },
        ],
      },
      { id: 'rating', type: 'question', text: 'Rating from 1 to 5?', variable: 'rating', inputType: 'number', errorText: 'Please send a number from 1 to 5.', next: 'liked' },
      { id: 'liked', type: 'question', text: 'What did you like?', variable: 'liked', inputType: 'text', next: 'improve' },
      { id: 'improve', type: 'question', text: 'What should we improve?', variable: 'improve', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Feedback', fields: ['rating', 'liked', 'improve'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New feedback, rating {{rating}}: {{improve}}', next: 'done' },
      { id: 'done', type: 'message', text: 'Thank you! Every answer is read by our team. 🙏' },
    ],
  },
  {
    id: 'webinar',
    name: 'Webinar sign-up',
    emoji: '🎓',
    category: 'Education',
    description: 'Register in the chat or in the app, where a countdown and teaser wait. Both sign-ups land in one list.',
    app: appOf('webinar'),
    flow: [
      START('Register for the workshop'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🎓 Join our free live workshop: Grow on Telegram.',
        buttons: [
          { id: 'reg', label: '⚡ Register here', next: 'name' },
          { id: 'app', label: '📱 Countdown and details', openOwnApp: true },
          { id: 'free', label: '❓ Is it free?', next: 'free' },
        ],
      },
      { id: 'free', type: 'message', text: 'Yes, completely. Everyone who registers also gets the recording.', buttons: BACK },
      { id: 'name', type: 'question', text: 'Your name?', variable: 'name', inputType: 'text', next: 'email' },
      { id: 'email', type: 'question', text: 'Your email?', variable: 'email', inputType: 'email', next: 'tag' },
      { id: 'tag', type: 'tag', add: ['webinar'], next: 'save' },
      { id: 'save', type: 'form', formName: 'Webinar', fields: ['name', 'email'], next: 'done' },
      { id: 'done', type: 'message', text: "You're registered! We'll send the link here." },
    ],
  },
  {
    id: 'trivia',
    name: 'Trivia night',
    emoji: '🧩',
    category: 'Fun',
    description: 'Play a quick scored quiz in the chat, then join the next live night: team sign-up in the chat or in the app.',
    app: appOf('trivia_night'),
    flow: [
      START('Play trivia'),
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 🧩 Welcome to Trivia Night.',
        buttons: [
          { id: 'play', label: '🎮 Play a quick round', next: 'q1' },
          { id: 'team', label: '⚡ Register a team here', next: 'team' },
          { id: 'app', label: '📱 Join the next live night', openOwnApp: true },
        ],
      },
      {
        id: 'q1',
        type: 'quiz',
        text: '1/3 Which planet is the biggest?',
        resetScore: true,
        options: [
          { id: 'a', label: 'Jupiter' },
          { id: 'b', label: 'Saturn' },
          { id: 'c', label: 'Earth' },
        ],
        correct: 'a',
        next: 'q2',
      },
      {
        id: 'q2',
        type: 'quiz',
        text: '2/3 How many legs does a spider have?',
        options: [
          { id: 'a', label: '6' },
          { id: 'b', label: '8' },
          { id: 'c', label: '10' },
        ],
        correct: 'b',
        next: 'q3',
      },
      {
        id: 'q3',
        type: 'quiz',
        text: '3/3 Which is the longest river?',
        options: [
          { id: 'a', label: 'Amazon' },
          { id: 'b', label: 'Danube' },
          { id: 'c', label: 'Nile' },
        ],
        correct: 'c',
        explanation: 'The Nile is about 6,650 km long, just ahead of the Amazon.',
        next: 'check',
      },
      { id: 'check', type: 'condition', variable: 'score', operator: 'gt', value: '2', next: 'top', elseNext: 'result' },
      {
        id: 'top',
        type: 'message',
        text: '🏆 Perfect score: {{score}} of {{quiz_total}}! Bring a team to the next live night.',
        buttons: [{ id: 'app', label: '📱 Join the next live night', openOwnApp: true }, ...BACK],
      },
      {
        id: 'result',
        type: 'message',
        text: 'You scored {{score}} of {{quiz_total}}. Come and beat it with a team on the next live night!',
        buttons: [{ id: 'app', label: '📱 Join the next live night', openOwnApp: true }, ...BACK],
      },
      { id: 'team', type: 'question', text: 'What is your team name?', variable: 'team', inputType: 'text', next: 'members' },
      { id: 'members', type: 'question', text: 'How many players?', variable: 'members', inputType: 'number', next: 'email' },
      { id: 'email', type: 'question', text: 'Your email?', variable: 'email', inputType: 'email', next: 'save' },
      { id: 'save', type: 'form', formName: 'Trivia teams', fields: ['team', 'members', 'email'], next: 'notify' },
      { id: 'notify', type: 'notify', text: 'New team: {{team}}, {{members}} players, {{email}}', next: 'done' },
      { id: 'done', type: 'message', text: 'Your team is in! See you on Friday. 🧩' },
    ],
  },
];

/** Every chat + app template: the hand-made ones, then one for each kind of business, then the games */
export const BUNDLES: Bundle[] = [...BASE_BUNDLES, ...INDUSTRY_BUNDLES, ...LARP_BUNDLES];

/** The chat of a bundle on its own: the buttons that open the Mini App are left out, since there is no app to open */
export function chatOnly(nodes: FlowNode[]): FlowNode[] {
  return nodes.map((node) => {
    if (node.type !== 'message' || !node.buttons?.some((b) => b.openOwnApp)) return node;
    const buttons = node.buttons.filter((b) => !b.openOwnApp);
    const { buttons: _gone, ...rest } = node;
    return buttons.length ? { ...rest, buttons } : rest;
  });
}

export const BUNDLE_CATEGORIES = [...new Set(BUNDLES.map((b) => b.category))];
