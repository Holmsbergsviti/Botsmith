import {
  Heading,
  Type,
  Image as ImageIcon,
  MousePointerClick,
  ShoppingBag,
  ClipboardList,
  Target,
  Trophy,
  Minus,
  type LucideIcon,
} from 'lucide-react';
import type { AppBlock, AppBlockType, MiniApp } from '@hob/flow';

export const APP_BLOCKS: Record<AppBlockType, { label: string; hint: string; icon: LucideIcon }> = {
  header: { label: 'Header', hint: 'Title, subtitle and round picture', icon: Heading },
  text: { label: 'Text', hint: 'A paragraph', icon: Type },
  image: { label: 'Picture', hint: 'A full-width image', icon: ImageIcon },
  button: { label: 'Button', hint: 'Open a link or close the app', icon: MousePointerClick },
  product: { label: 'Product', hint: 'Sell something for Stars', icon: ShoppingBag },
  form: { label: 'Form', hint: 'Collect details into Submissions', icon: ClipboardList },
  progress: { label: 'Goal bar', hint: 'Progress toward a target', icon: Target },
  leaderboard: { label: 'Leaderboard', hint: 'Top supporters by Stars', icon: Trophy },
  divider: { label: 'Divider', hint: 'A thin line', icon: Minus },
};

export const APP_PALETTE: AppBlockType[] = ['header', 'text', 'image', 'button', 'product', 'form', 'progress', 'leaderboard', 'divider'];

const newId = () => Math.random().toString(36).slice(2, 8);

export function createAppBlock(type: AppBlockType): AppBlock {
  const id = newId();
  switch (type) {
    case 'header':
      return { id, type, title: 'My app', subtitle: 'A short tagline' };
    case 'text':
      return { id, type, text: 'Tell people what this is about.' };
    case 'image':
      return { id, type, url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800' };
    case 'button':
      return { id, type, label: 'Visit website', action: 'link', url: 'https://example.com' };
    case 'product':
      return { id, type, title: 'Product name', description: 'What the customer gets', price: 50 };
    case 'form':
      return {
        id,
        type,
        formName: 'Signups',
        submitLabel: 'Send',
        successText: 'Thanks! We will be in touch.',
        fields: [
          { name: 'name', label: 'Your name', type: 'text', required: true },
          { name: 'phone', label: 'Phone', type: 'phone' },
        ],
      };
    case 'progress':
      return { id, type, label: 'Raised so far', goal: 1000, source: 'stars' };
    case 'leaderboard':
      return { id, type, title: 'Top supporters', limit: 10 };
    case 'divider':
      return { id, type };
  }
}

export interface AppTemplate {
  id: string;
  name: string;
  emoji: string;
  category: string;
  description: string;
  app: MiniApp;
}

const img = (id: string) => `https://images.unsplash.com/${id}?w=800`;

// Stars are for digital goods and services only, so paid templates sell digital things.
export const APP_TEMPLATES: AppTemplate[] = [
  {
    id: 'fundraiser',
    name: 'Fundraiser',
    emoji: '🎯',
    category: 'Community',
    description: 'A goal bar, pledge buttons in Stars and a leaderboard of top supporters.',
    app: {
      version: 1,
      buttonText: 'Support us',
      accent: '#E11D48',
      blocks: [
        { id: 'h', type: 'header', title: 'Help us reach the goal!', subtitle: 'Every Star counts 💛' },
        { id: 'g', type: 'progress', label: 'Raised so far', goal: 5000, source: 'stars' },
        { id: 't', type: 'text', text: 'Pick an amount below. The top supporter gets a special thank-you when we hit the goal.' },
        { id: 'p1', type: 'product', title: 'Small pledge', description: 'Chip in', price: 50 },
        { id: 'p2', type: 'product', title: 'Big pledge', description: 'Make a real difference', price: 250 },
        { id: 'p3', type: 'product', title: 'Hero pledge', description: 'Go to the top of the board', price: 1000 },
        { id: 'l', type: 'leaderboard', title: '🏆 Top supporters', limit: 10 },
      ],
    },
  },
  {
    id: 'digital_shop',
    name: 'Digital shop',
    emoji: '🛍️',
    category: 'Shop',
    description: 'Sell e-books, presets or templates with pictures, paid in Telegram Stars.',
    app: {
      version: 1,
      buttonText: 'Shop',
      accent: '#0F766E',
      blocks: [
        { id: 'h', type: 'header', title: 'Our shop', subtitle: 'Pay with Telegram Stars in one tap' },
        { id: 'p1', type: 'product', title: 'Lightroom presets', description: '20 film-look presets for photos', imageUrl: img('photo-1452587925148-ce544e77e70d'), price: 150 },
        { id: 'p2', type: 'product', title: 'Recipe e-book', description: '50 quick weeknight dinners (PDF)', imageUrl: img('photo-1490645935967-10de6ba17061'), price: 100 },
        { id: 'p3', type: 'product', title: 'Notion planner', description: 'Plan your week, habits and goals', imageUrl: img('photo-1484480974693-6ca0a78fb36b'), price: 75 },
        { id: 'd', type: 'divider' },
        { id: 't', type: 'text', text: 'After paying, return to the chat. Your download link arrives there.' },
        { id: 'b', type: 'button', label: 'Back to the chat', action: 'close' },
      ],
    },
  },
  {
    id: 'course',
    name: 'Online course',
    emoji: '🎓',
    category: 'Education',
    description: 'A course landing page with what you will learn, pricing tiers and a questions form.',
    app: {
      version: 1,
      buttonText: 'Course',
      accent: '#7C3AED',
      blocks: [
        { id: 'h', type: 'header', title: 'Learn to Code in 30 Days', subtitle: 'Beginner friendly · 40 lessons · certificate', imageUrl: img('photo-1517694712202-14dd9538aa97') },
        { id: 't', type: 'text', text: "✅ HTML, CSS and JavaScript from zero\n✅ 5 real projects for your portfolio\n✅ Weekly live Q&A\n✅ Lifetime access" },
        { id: 'p1', type: 'product', title: 'Self-paced', description: 'All lessons and projects', price: 500 },
        { id: 'p2', type: 'product', title: 'With mentor', description: 'Everything + weekly code reviews', price: 1500 },
        { id: 'f', type: 'form', formName: 'Course questions', submitLabel: 'Ask', successText: "Thanks! We'll answer in the chat.", fields: [{ name: 'question', label: 'Your question', type: 'longtext', required: true }] },
      ],
    },
  },
  {
    id: 'restaurant',
    name: 'Restaurant menu',
    emoji: '🍽️',
    category: 'Restaurants',
    description: 'A good-looking menu with photos and a table reservation form.',
    app: {
      version: 1,
      buttonText: 'Menu',
      accent: '#B45309',
      blocks: [
        { id: 'h', type: 'header', title: 'Trattoria Bella', subtitle: 'Open daily 12:00–23:00 · Main St 5' },
        { id: 'i1', type: 'image', url: img('photo-1565299624946-b28f40a0ae38'), caption: 'Margherita · 9€' },
        { id: 'i2', type: 'image', url: img('photo-1551183053-bf91a1d81141'), caption: 'Tagliatelle al ragù · 12€' },
        { id: 'i3', type: 'image', url: img('photo-1571877227200-a0d98ea607e9'), caption: 'Tiramisu · 6€' },
        { id: 'd', type: 'divider' },
        {
          id: 'f',
          type: 'form',
          formName: 'Reservations',
          submitLabel: 'Reserve a table',
          successText: "Thanks! We'll confirm your table by phone.",
          fields: [
            { name: 'name', label: 'Name', type: 'text', required: true },
            { name: 'when', label: 'Day and time', type: 'text', required: true },
            { name: 'guests', label: 'Guests', type: 'number', required: true },
            { name: 'phone', label: 'Phone', type: 'phone', required: true },
          ],
        },
      ],
    },
  },
  {
    id: 'services',
    name: 'Services & booking',
    emoji: '💇',
    category: 'Services',
    description: 'Show your services and prices, and take booking requests.',
    app: {
      version: 1,
      buttonText: 'Book now',
      accent: '#DB2777',
      blocks: [
        { id: 'h', type: 'header', title: 'Studio Glow', subtitle: 'Hair · Nails · Make-up', imageUrl: img('photo-1560066984-138dadb4c035') },
        { id: 't', type: 'text', text: '✂️ Haircut · 25€\n🎨 Colouring · from 60€\n💅 Manicure · 20€\n💄 Event make-up · 40€' },
        {
          id: 'f',
          type: 'form',
          formName: 'Bookings',
          submitLabel: 'Request a booking',
          successText: "Thanks! We'll confirm your time shortly.",
          fields: [
            { name: 'service', label: 'Service', type: 'text', required: true },
            { name: 'when', label: 'Preferred day and time', type: 'text', required: true },
            { name: 'phone', label: 'Phone', type: 'phone', required: true },
          ],
        },
        { id: 'b', type: 'button', label: '📍 Find us on the map', action: 'link', url: 'https://maps.google.com' },
      ],
    },
  },
  {
    id: 'signup',
    name: 'Event sign-up',
    emoji: '🎟️',
    category: 'Events',
    description: 'An event page with a form and a live count of seats taken.',
    app: {
      version: 1,
      buttonText: 'Sign up',
      accent: '#4F46E5',
      blocks: [
        { id: 'h', type: 'header', title: 'Spring Meetup', subtitle: 'May 20 · 18:00 · City Hub' },
        { id: 'c', type: 'progress', label: 'Seats taken', goal: 50, source: 'submissions', formName: 'Meetup' },
        {
          id: 'f',
          type: 'form',
          formName: 'Meetup',
          submitLabel: 'Reserve my seat',
          successText: "You're in! See you there.",
          fields: [
            { name: 'name', label: 'Name', type: 'text', required: true },
            { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'note', label: 'Anything we should know?', type: 'longtext' },
          ],
        },
      ],
    },
  },
  {
    id: 'links',
    name: 'Link in bio',
    emoji: '🔗',
    category: 'Creators',
    description: 'Your photo, a short bio and buttons to all your channels and sites.',
    app: {
      version: 1,
      buttonText: 'My links',
      accent: '#111827',
      blocks: [
        { id: 'h', type: 'header', title: 'Alex Rivera', subtitle: 'Photographer · Belgrade 📸', imageUrl: img('photo-1500648767791-00dcc994a43e') },
        { id: 'b1', type: 'button', label: '📢 My Telegram channel', action: 'link', url: 'https://t.me/telegram' },
        { id: 'b2', type: 'button', label: '📷 Instagram', action: 'link', url: 'https://instagram.com' },
        { id: 'b3', type: 'button', label: '🌐 Portfolio', action: 'link', url: 'https://example.com' },
        { id: 'p', type: 'product', title: 'Buy me a coffee', description: 'Support my work', price: 25 },
      ],
    },
  },
  {
    id: 'feedback',
    name: 'Feedback form',
    emoji: '📋',
    category: 'Support',
    description: 'A short survey that lands in Submissions and alerts you in Telegram.',
    app: {
      version: 1,
      buttonText: 'Feedback',
      accent: '#0369A1',
      blocks: [
        { id: 'h', type: 'header', title: 'How did we do?', subtitle: 'It takes 30 seconds' },
        {
          id: 'f',
          type: 'form',
          formName: 'Feedback',
          submitLabel: 'Send feedback',
          successText: 'Thank you! Every answer is read by our team. 🙏',
          fields: [
            { name: 'rating', label: 'Rating from 1 to 5', type: 'number', required: true },
            { name: 'liked', label: 'What did you like?', type: 'longtext' },
            { name: 'improve', label: 'What should we improve?', type: 'longtext' },
          ],
        },
        { id: 'c', type: 'progress', label: 'Responses this season', goal: 100, source: 'submissions', formName: 'Feedback' },
      ],
    },
  },
];

export const APP_CATEGORIES = [...new Set(APP_TEMPLATES.map((t) => t.category))];
