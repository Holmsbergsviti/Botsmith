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
  HelpCircle,
  LayoutGrid,
  Timer,
  Phone,
  PlayCircle,
  ListChecks,
  Star,
  Rows3,
  Bookmark,
  CalendarClock,
  type LucideIcon,
} from 'lucide-react';
import type { AppBlock, AppBlockType, AppNavStyle, MiniApp } from '@hob/flow';
import { english, type TFn } from '../../i18n';
import { INDUSTRY_APPS } from '../../content/industries';
import { LARP_APPS } from '../../content/larp';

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
  faq: { label: 'FAQ', hint: 'Questions people tap to open', icon: HelpCircle },
  gallery: { label: 'Gallery', hint: 'Pictures in a grid', icon: LayoutGrid },
  countdown: { label: 'Countdown', hint: 'Time left until a date', icon: Timer },
  contact: { label: 'Contact', hint: 'Tap to call, email or open the map', icon: Phone },
  video: { label: 'Video', hint: 'YouTube, Vimeo or a video file', icon: PlayCircle },
  list: { label: 'Feature list', hint: 'Points with an emoji each', icon: ListChecks },
  reviews: { label: 'Reviews', hint: 'What customers say, with stars', icon: Star },
  mylist: { label: 'My list', hint: 'Each person saves their own items, like films to watch', icon: Bookmark },
  rows: { label: 'Price list', hint: 'Two columns: prices, hours, a schedule', icon: Rows3 },
  booking: { label: 'Booking', hint: 'People pick a service, a day and a free time', icon: CalendarClock },
};

/** The builder's Add menu, in groups. */
export const APP_PALETTE_GROUPS: { title: string; types: AppBlockType[] }[] = [
  { title: 'Content', types: ['header', 'text', 'image', 'gallery', 'video', 'list', 'faq', 'divider'] },
  { title: 'Business', types: ['booking', 'product', 'form', 'rows', 'contact', 'reviews', 'button'] },
  { title: 'Live', types: ['countdown', 'progress', 'leaderboard', 'mylist'] },
];

export const APP_PALETTE: AppBlockType[] = APP_PALETTE_GROUPS.flatMap((g) => g.types);

const newId = () => Math.random().toString(36).slice(2, 8);

/** A new block with starter texts in the editor's language (`t`), since they become the owner's app */
export function createAppBlock(type: AppBlockType, t: TFn = english): AppBlock {
  const id = newId();
  switch (type) {
    case 'header':
      return { id, type, title: t('My app'), subtitle: t('A short tagline') };
    case 'text':
      return { id, type, text: t('Tell people what this is about.') };
    case 'image':
      return { id, type, url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800' };
    case 'button':
      return { id, type, label: t('Visit website'), action: 'link', url: 'https://example.com' };
    case 'product':
      return { id, type, title: t('Product name'), description: t('What the customer gets'), price: 50 };
    case 'form':
      return {
        id,
        type,
        formName: t('Signups'),
        submitLabel: t('Send'),
        successText: t('Thanks! We will be in touch.'),
        fields: [
          { name: 'name', label: t('Your name'), type: 'text', required: true },
          { name: 'phone', label: t('Phone'), type: 'phone' },
        ],
      };
    case 'progress':
      return { id, type, label: t('Raised so far'), goal: 1000, source: 'stars' };
    case 'leaderboard':
      return { id, type, title: t('Top supporters'), limit: 10 };
    case 'divider':
      return { id, type };
    case 'faq':
      return {
        id,
        type,
        title: t('Questions'),
        items: [
          { q: t('How do I order?'), a: t('Pick what you like and pay in Telegram Stars.') },
          { q: t('When do I get it?'), a: t('Right away, in this chat.') },
        ],
      };
    case 'gallery':
      return {
        id,
        type,
        images: [
          { url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800' },
          { url: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800' },
        ],
      };
    case 'countdown':
      return { id, type, label: t('Starts in'), until: new Date(Date.now() + 7 * 86_400_000).toISOString(), doneText: t("We're live! 🎉") };
    case 'contact':
      return { id, type, phone: '+381 11 123 4567', email: 'hello@example.com', address: t('Main Street 1, Belgrade'), hours: t('Mon–Fri 9:00–18:00') };
    case 'video':
      return { id, type, url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', caption: t('Watch our story') };
    case 'list':
      return {
        id,
        type,
        title: t('Why us'),
        items: [
          { emoji: '⚡', title: t('Fast'), text: t('Done in minutes') },
          { emoji: '💛', title: t('Friendly'), text: t('Real people answer') },
        ],
      };
    case 'reviews':
      return { id, type, title: t('What people say'), items: [{ name: t('Ana'), text: t('Loved it, would recommend!'), rating: 5 }] };
    case 'mylist':
      return { id, type, title: t('My watchlist'), list: t('Films'), placeholder: t('A film to watch…') };
    case 'booking':
      return {
        id,
        type,
        title: t('Book a visit'),
        formName: t('Bookings'),
        services: [
          { name: t('Haircut'), price: '20 €', minutes: 45 },
          { name: t('Beard trim'), price: '10 €', minutes: 15 },
        ],
        days: [1, 2, 3, 4, 5],
        opens: '09:00',
        closes: '17:00',
        stepMinutes: 30,
        daysAhead: 14,
        // The owner's own clock, so times mean the same to everyone who books
        utcOffset: Math.round(-new Date().getTimezoneOffset()),
        askPhone: true,
        submitLabel: t('Book'),
        successText: t('Booked! See you then.'),
      };
    case 'rows':
      return {
        id,
        type,
        title: t('Prices'),
        rows: [
          { label: t('Espresso'), value: '2 €' },
          { label: t('Cappuccino'), value: '3 €' },
        ],
      };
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
const SINGLE_PAGE_TEMPLATES: AppTemplate[] = [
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
  {
    id: 'coffee_shop',
    name: 'Café menu',
    emoji: '☕',
    category: 'Restaurants',
    description: 'Photos, a price list, opening hours and reviews for a café or bakery.',
    app: {
      version: 1,
      buttonText: 'Menu',
      accent: '#7C4A2D',
      blocks: [
        { id: 'h', type: 'header', title: 'Bean & Leaf', subtitle: 'Specialty coffee · fresh pastries every morning' },
        { id: 'g', type: 'gallery', images: [{ url: img('photo-1495474472287-4d71bcdd2085'), caption: 'Flat white' }, { url: img('photo-1509042239860-f550ce710b93'), caption: 'Pour-over' }] },
        { id: 'r1', type: 'rows', title: '☕ Coffee', rows: [{ label: 'Espresso', value: '2.00 €' }, { label: 'Cappuccino', value: '3.00 €' }, { label: 'Flat white', value: '3.50 €' }, { label: 'Iced latte', value: '3.80 €' }] },
        { id: 'r2', type: 'rows', title: '🥐 Bakery', rows: [{ label: 'Croissant', value: '2.20 €' }, { label: 'Cinnamon roll', value: '2.80 €' }, { label: 'Banana bread', value: '3.00 €' }] },
        { id: 'rv', type: 'reviews', title: 'Regulars say', items: [{ name: 'Mila', text: 'Best flat white in town, and the staff remember your order.', rating: 5 }, { name: 'Jovan', text: 'Cozy spot to work for a few hours.', rating: 4 }] },
        { id: 'c', type: 'contact', address: 'Kralja Petra 12, Belgrade', hours: 'Every day 7:30–20:00', phone: '+381 11 123 4567' },
      ],
    },
  },
  {
    id: 'gym',
    name: 'Gym and classes',
    emoji: '💪',
    category: 'Fitness',
    description: 'Class timetable, a monthly pass for Stars and a free trial sign-up.',
    app: {
      version: 1,
      buttonText: 'Timetable',
      accent: '#DC2626',
      blocks: [
        { id: 'h', type: 'header', title: 'Iron House Gym', subtitle: 'Strength · HIIT · Yoga', imageUrl: img('photo-1534438327276-14e5300c3a48') },
        { id: 's', type: 'rows', title: '🗓 This week', rows: [{ label: 'Mon 18:00', value: 'HIIT' }, { label: 'Tue 19:00', value: 'Yoga' }, { label: 'Wed 18:00', value: 'Strength' }, { label: 'Thu 19:00', value: 'Boxing' }, { label: 'Sat 10:00', value: 'Open gym' }] },
        { id: 'l', type: 'list', title: 'Why train with us', items: [{ emoji: '🏋️', title: 'New equipment', text: 'Racks, plates and machines for every level' }, { emoji: '👟', title: 'Small groups', text: 'At most 12 people per class' }, { emoji: '🕖', title: 'Open early', text: 'From 6:00 on weekdays' }] },
        { id: 'p', type: 'product', title: 'Monthly pass', description: 'Unlimited classes for 30 days', price: 800 },
        { id: 'f', type: 'form', formName: 'Free trial', submitLabel: 'Book a free class', successText: "Booked! We'll confirm your time in the chat.", fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'class', label: 'Which class?', type: 'text', required: true }, { name: 'phone', label: 'Phone', type: 'phone' }] },
      ],
    },
  },
  {
    id: 'apartment',
    name: 'Apartment rental',
    emoji: '🏠',
    category: 'Real estate',
    description: 'Photo gallery, amenities, nightly prices and a booking request form.',
    app: {
      version: 1,
      buttonText: 'See the flat',
      accent: '#0F766E',
      blocks: [
        { id: 'h', type: 'header', title: 'Sunny loft by the river', subtitle: '2 guests · 1 bedroom · free Wi-Fi' },
        { id: 'g', type: 'gallery', images: [{ url: img('photo-1502672260266-1c1ef2d93688'), caption: 'Living room' }, { url: img('photo-1505691938895-1758d7feb511'), caption: 'Bedroom' }, { url: img('photo-1522708323590-d24dbb6b0267'), caption: 'Kitchen' }, { url: img('photo-1560448204-e02f11c3d0e2'), caption: 'View' }] },
        { id: 'l', type: 'list', title: 'What you get', items: [{ emoji: '📶', title: 'Fast Wi-Fi' }, { emoji: '❄️', title: 'Air conditioning' }, { emoji: '🅿️', title: 'Free parking' }, { emoji: '🧺', title: 'Washing machine' }] },
        { id: 'r', type: 'rows', title: 'Prices per night', rows: [{ label: 'Sun–Thu', value: '45 €' }, { label: 'Fri–Sat', value: '60 €' }, { label: '7+ nights', value: '-15%' }] },
        { id: 'f', type: 'form', formName: 'Booking requests', submitLabel: 'Request dates', successText: "Thanks! We'll confirm availability in the chat.", fields: [{ name: 'dates', label: 'Dates', type: 'text', required: true }, { name: 'guests', label: 'Guests', type: 'number', required: true }, { name: 'name', label: 'Name', type: 'text', required: true }] },
        { id: 'c', type: 'contact', address: 'Karađorđeva 40, Belgrade', phone: '+381 64 111 2233' },
      ],
    },
  },
  {
    id: 'webinar',
    name: 'Webinar sign-up',
    emoji: '🎥',
    category: 'Education',
    description: 'A countdown to your live session, what people will learn and a registration form.',
    app: {
      version: 1,
      buttonText: 'Register',
      accent: '#2563EB',
      blocks: [
        { id: 'h', type: 'header', title: 'Grow on Telegram: live workshop', subtitle: 'Free · 60 minutes · Q&A at the end' },
        { id: 'cd', type: 'countdown', label: 'We go live in', until: '2027-02-04T18:00:00.000Z', doneText: "We're live now, join from the chat! 🎉" },
        { id: 'v', type: 'video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', caption: 'A 1-minute teaser' },
        { id: 'l', type: 'list', title: "You'll learn", items: [{ emoji: '📈', title: 'How to grow a channel from zero' }, { emoji: '🤖', title: 'Bots that answer customers for you' }, { emoji: '⭐', title: 'Selling with Telegram Stars' }] },
        { id: 'f', type: 'form', formName: 'Webinar', submitLabel: 'Save my seat', successText: "You're registered! We'll send the link here.", fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }] },
        { id: 'q', type: 'faq', title: 'Questions', items: [{ q: 'Is it free?', a: 'Yes, completely.' }, { q: 'Will there be a recording?', a: 'Yes, everyone who registers gets it.' }] },
      ],
    },
  },
  {
    id: 'launch',
    name: 'Product launch waitlist',
    emoji: '🚀',
    category: 'Marketing',
    description: 'Countdown, video and features, with a waitlist and a live sign-up counter.',
    app: {
      version: 1,
      buttonText: 'Join the waitlist',
      accent: '#7C3AED',
      blocks: [
        { id: 'h', type: 'header', title: 'Nova is coming', subtitle: 'The planner that plans for you' },
        { id: 'cd', type: 'countdown', label: 'Launching in', until: '2027-03-01T09:00:00.000Z', doneText: "It's out! Open the chat to get it." },
        { id: 'v', type: 'video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' },
        { id: 'l', type: 'list', items: [{ emoji: '🧠', title: 'Smart scheduling', text: 'Fits your tasks around your meetings' }, { emoji: '🔔', title: 'Gentle reminders', text: 'In Telegram, where you already are' }, { emoji: '🔒', title: 'Private', text: 'Your data stays yours' }] },
        { id: 'f', type: 'form', formName: 'Waitlist', submitLabel: 'Get early access', successText: "You're on the list! Early birds get 50% off.", fields: [{ name: 'email', label: 'Email', type: 'email', required: true }] },
        { id: 'p', type: 'progress', label: 'Early-access spots taken', goal: 500, source: 'submissions', formName: 'Waitlist' },
      ],
    },
  },
  {
    id: 'wedding',
    name: 'Wedding invitation',
    emoji: '💍',
    category: 'Events',
    description: 'Countdown, the day\'s schedule, the venue and an RSVP form for guests.',
    app: {
      version: 1,
      buttonText: 'Our wedding',
      accent: '#BE185D',
      blocks: [
        { id: 'h', type: 'header', title: 'Ana & Marko', subtitle: 'We are getting married! 💛', imageUrl: img('photo-1519741497674-611481863552') },
        { id: 'cd', type: 'countdown', label: 'The big day is in', until: '2027-06-12T15:00:00.000Z', doneText: 'Today is the day! 🥂' },
        { id: 's', type: 'rows', title: 'The day', rows: [{ label: '15:00', value: 'Ceremony' }, { label: '17:00', value: 'Drinks & photos' }, { label: '19:00', value: 'Dinner' }, { label: '21:00', value: 'Party' }] },
        { id: 'c', type: 'contact', address: 'Villa Maria, Novi Sad', hours: 'Free parking at the venue' },
        { id: 'f', type: 'form', formName: 'RSVP', submitLabel: 'Send RSVP', successText: "Thank you! We can't wait to see you.", fields: [{ name: 'name', label: 'Your name(s)', type: 'text', required: true }, { name: 'guests', label: 'How many of you?', type: 'number', required: true }, { name: 'food', label: 'Any food allergies?', type: 'longtext' }] },
      ],
    },
  },
  {
    id: 'portfolio',
    name: 'Portfolio',
    emoji: '🎨',
    category: 'Creators',
    description: 'Show your work, what clients say and take project inquiries.',
    app: {
      version: 1,
      buttonText: 'My work',
      accent: '#0F172A',
      blocks: [
        { id: 'h', type: 'header', title: 'Lena Novak', subtitle: 'Brand & web designer', imageUrl: img('photo-1544005313-94ddf0286df2') },
        { id: 'g', type: 'gallery', images: [{ url: img('photo-1561070791-2526d30994b5') }, { url: img('photo-1558655146-9f40138edfeb') }, { url: img('photo-1586717791821-3f44a563fa4c') }, { url: img('photo-1600132806370-bf17e65e942f') }] },
        { id: 'l', type: 'list', title: 'What I do', items: [{ emoji: '✏️', title: 'Logos and brand identity' }, { emoji: '🖥', title: 'Websites and landing pages' }, { emoji: '📱', title: 'Telegram Mini Apps' }] },
        { id: 'rv', type: 'reviews', title: 'Clients say', items: [{ name: 'Marko, café owner', text: 'Our new logo doubled our Instagram follows in a month.', rating: 5 }, { name: 'Iva, startup founder', text: 'Fast, thoughtful and easy to work with.', rating: 5 }] },
        { id: 'f', type: 'form', formName: 'Inquiries', submitLabel: 'Start a project', successText: "Thanks! I'll reply in the chat within a day.", fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'project', label: 'What do you need?', type: 'longtext', required: true }, { name: 'budget', label: 'Budget', type: 'text' }] },
      ],
    },
  },
  {
    id: 'clinic',
    name: 'Clinic appointments',
    emoji: '🩺',
    category: 'Services',
    description: 'Services and prices, answers to common questions and an appointment form.',
    app: {
      version: 1,
      buttonText: 'Book a visit',
      accent: '#0891B2',
      blocks: [
        { id: 'h', type: 'header', title: 'Smile Dental', subtitle: 'Gentle care for the whole family', imageUrl: img('photo-1576091160399-112ba8d25d1d') },
        { id: 'r', type: 'rows', title: 'Services', rows: [{ label: 'Check-up', value: '25 €' }, { label: 'Cleaning', value: '40 €' }, { label: 'Filling', value: 'from 50 €' }, { label: 'Whitening', value: '150 €' }] },
        { id: 'l', type: 'list', items: [{ emoji: '🕐', title: 'Evening appointments', text: 'Open until 20:00 on weekdays' }, { emoji: '👶', title: 'Kids welcome' }, { emoji: '💳', title: 'Pay by card or cash' }] },
        { id: 'q', type: 'faq', title: 'Good to know', items: [{ q: 'Do I need a referral?', a: 'No, just book a visit.' }, { q: 'Can I cancel?', a: 'Yes, up to 24 hours before, free of charge.' }] },
        { id: 'f', type: 'form', formName: 'Appointments', submitLabel: 'Request a visit', successText: "Thanks! We'll confirm the time in the chat.", fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'phone', label: 'Phone', type: 'phone', required: true }, { name: 'when', label: 'Preferred day and time', type: 'text' }] },
        { id: 'c', type: 'contact', address: 'Bulevar Oslobođenja 10, Novi Sad', phone: '+381 21 555 010', hours: 'Mon–Fri 8:00–20:00 · Sat 9:00–14:00' },
      ],
    },
  },
  {
    id: 'tour',
    name: 'Tours and trips',
    emoji: '🗺️',
    category: 'Travel',
    description: 'A trip page with photos, the itinerary, prices, a deposit and reviews.',
    app: {
      version: 1,
      buttonText: 'See the trip',
      accent: '#EA580C',
      blocks: [
        { id: 'h', type: 'header', title: 'Tara Mountain weekend', subtitle: '2 days · small group · guide included' },
        { id: 'g', type: 'gallery', images: [{ url: img('photo-1519681393784-d120267933ba') }, { url: img('photo-1469854523086-cc02fe5d8800') }] },
        { id: 'l', type: 'list', title: 'Itinerary', items: [{ emoji: '🚌', title: 'Day 1', text: 'Bus from Belgrade, canyon viewpoint, cabin dinner' }, { emoji: '🥾', title: 'Day 2', text: 'Hike to Banjska stena, lunch by the lake, back by 20:00' }] },
        { id: 'r', type: 'rows', title: 'Prices', rows: [{ label: 'Adult', value: '120 €' }, { label: 'Student', value: '95 €' }, { label: 'Child under 12', value: '60 €' }] },
        { id: 'p', type: 'product', title: 'Booking deposit', description: 'Holds your seat; the rest is paid on the day', price: 500 },
        { id: 'rv', type: 'reviews', items: [{ name: 'Petra', text: 'Amazing views and a great guide. Already booked the next one!', rating: 5 }] },
        { id: 'q', type: 'faq', items: [{ q: 'What should I bring?', a: 'Hiking shoes, a warm layer and a water bottle.' }] },
      ],
    },
  },
  {
    id: 'help_center',
    name: 'Help center',
    emoji: '🛟',
    category: 'Support',
    description: 'Answers to common questions, a support ticket form and ways to reach you.',
    app: {
      version: 1,
      buttonText: 'Help',
      accent: '#334155',
      blocks: [
        { id: 'h', type: 'header', title: 'How can we help?', subtitle: 'Most answers are right here' },
        { id: 'q', type: 'faq', items: [{ q: 'Where is my order?', a: 'Orders ship within 2 working days. You get a tracking link in this chat.' }, { q: 'How do I return something?', a: 'Send us the order number within 14 days and we will arrange a pickup.' }, { q: 'Can I change my address?', a: 'Yes, before the order ships. Write to us below.' }] },
        { id: 'f', type: 'form', formName: 'Support tickets', submitLabel: 'Send', successText: 'Got it! A person will reply in the chat.', fields: [{ name: 'order', label: 'Order number (if any)', type: 'text' }, { name: 'message', label: 'How can we help?', type: 'longtext', required: true }] },
        { id: 'c', type: 'contact', email: 'support@example.com', hours: 'We answer every day 9:00–21:00' },
      ],
    },
  },
  {
    id: 'language_school',
    name: 'Language school',
    emoji: '🗣️',
    category: 'Education',
    description: 'Courses, a weekly timetable, a paid trial lesson and student reviews.',
    app: {
      version: 1,
      buttonText: 'Courses',
      accent: '#16A34A',
      blocks: [
        { id: 'h', type: 'header', title: 'Lingo Club', subtitle: 'English · German · Spanish' },
        { id: 'l', type: 'list', title: 'Courses', items: [{ emoji: '🇬🇧', title: 'English B1–C1', text: 'Speaking-first, 2× a week' }, { emoji: '🇩🇪', title: 'German A1–B1', text: 'Grammar made friendly' }, { emoji: '🇪🇸', title: 'Spanish for travel', text: '8-week crash course' }] },
        { id: 'r', type: 'rows', title: 'Timetable', rows: [{ label: 'Mon & Wed 18:00', value: 'English' }, { label: 'Tue & Thu 18:00', value: 'German' }, { label: 'Sat 11:00', value: 'Spanish' }] },
        { id: 'p', type: 'product', title: 'Trial lesson', description: 'One 60-minute group lesson', price: 100 },
        { id: 'rv', type: 'reviews', items: [{ name: 'Nikola', text: 'Passed my B2 exam after one term!', rating: 5 }, { name: 'Sara', text: 'Small groups and lots of speaking.', rating: 5 }] },
        { id: 'f', type: 'form', formName: 'Level test', submitLabel: 'Book a free level test', successText: "Thanks! We'll pick a time in the chat.", fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'language', label: 'Language', type: 'text', required: true }] },
      ],
    },
  },
  {
    id: 'charity',
    name: 'Charity campaign',
    emoji: '🤝',
    category: 'Community',
    description: 'A video, a live donation goal, donation amounts and answers for donors.',
    app: {
      version: 1,
      buttonText: 'Donate',
      accent: '#059669',
      blocks: [
        { id: 'h', type: 'header', title: 'Warm Winter', subtitle: 'Coats and blankets for 300 families' },
        { id: 'v', type: 'video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', caption: 'Where your help goes' },
        { id: 'g', type: 'progress', label: 'Donated so far', goal: 20000, source: 'stars' },
        { id: 'p1', type: 'product', title: 'A blanket', description: 'Keeps one person warm', price: 150 },
        { id: 'p2', type: 'product', title: 'A winter coat', description: 'For a child or an adult', price: 500 },
        { id: 'p3', type: 'product', title: 'A family pack', description: 'Coats and blankets for a family of four', price: 2000 },
        { id: 'q', type: 'faq', items: [{ q: 'Where does the money go?', a: 'All of it buys coats and blankets, bought from local shops.' }, { q: 'Will I see the results?', a: 'Yes, we post photos and receipts in our channel.' }] },
        { id: 'l', type: 'leaderboard', title: '💚 Top donors', limit: 10 },
      ],
    },
  },
  {
    id: 'newsletter',
    name: 'Newsletter sign-up',
    emoji: '📬',
    category: 'Marketing',
    description: 'What subscribers get, what readers say, and an email sign-up form.',
    app: {
      version: 1,
      buttonText: 'Subscribe',
      accent: '#B45309',
      blocks: [
        { id: 'h', type: 'header', title: 'The Sunday Brief', subtitle: 'The 5 best things in tech, every Sunday' },
        { id: 'l', type: 'list', items: [{ emoji: '⏱', title: '5-minute read', text: 'No fluff, just the good stuff' }, { emoji: '🎁', title: 'Free forever', text: 'No spam, unsubscribe any time' }] },
        { id: 'rv', type: 'reviews', items: [{ name: 'Dejan', text: 'The only newsletter I actually read.', rating: 5 }] },
        { id: 'f', type: 'form', formName: 'Newsletter', submitLabel: 'Subscribe', successText: "You're in! The next issue lands on Sunday.", fields: [{ name: 'email', label: 'Email', type: 'email', required: true }] },
        { id: 'c', type: 'progress', label: 'Readers', goal: 10000, source: 'submissions', formName: 'Newsletter' },
      ],
    },
  },
  {
    id: 'barbershop',
    name: 'Barbershop',
    emoji: '💈',
    category: 'Services',
    description: 'A price list, why people come back, a booking form and your address and hours.',
    app: {
      version: 1,
      buttonText: 'Book a cut',
      accent: '#1F2937',
      blocks: [
        { id: 'h', type: 'header', title: 'Sharp Cuts Barbershop', subtitle: 'Walk-ins welcome · Book ahead and skip the wait' },
        { id: 'pr', type: 'rows', title: 'Prices', rows: [{ label: 'Haircut', value: '25€' }, { label: 'Beard trim', value: '15€' }, { label: 'Haircut and beard', value: '35€' }, { label: 'Kids cut', value: '18€' }] },
        { id: 'l', type: 'list', title: 'Why people come back', items: [{ emoji: '💈', title: 'Skilled barbers', text: 'Ten years of experience' }, { emoji: '☕', title: 'Free coffee', text: 'Relax while you wait' }] },
        { id: 'f', type: 'form', formName: 'Barber bookings', submitLabel: 'Book a slot', successText: "Thanks! We'll confirm your slot in the chat.", fields: [{ name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'phone', label: 'Phone', type: 'phone', required: true }, { name: 'when', label: 'Preferred day and time', type: 'longtext', required: true }] },
        { id: 'c', type: 'contact', phone: '+1 555 0100', address: '12 Main Street', hours: 'Mon–Sat 9:00–20:00' },
      ],
    },
  },
  {
    id: 'bakery',
    name: 'Bakery pre-orders',
    emoji: '🥐',
    category: 'Shop',
    description: "Today's bakes, a pre-order form and pickup hours. Customers pay when they collect.",
    app: {
      version: 1,
      buttonText: 'Pre-order',
      accent: '#B45309',
      blocks: [
        { id: 'h', type: 'header', title: 'Golden Crust Bakery', subtitle: 'Fresh bread every morning' },
        { id: 'r', type: 'rows', title: "Today's bakes", rows: [{ label: 'Sourdough loaf', value: '5€' }, { label: 'Croissant', value: '2€' }, { label: 'Cinnamon roll', value: '3€' }, { label: 'Baguette', value: '2€' }] },
        { id: 't', type: 'text', text: 'Pre-order by 8 pm and pick it up fresh from 7 am. You pay when you collect.' },
        { id: 'f', type: 'form', formName: 'Bakery pre-orders', submitLabel: 'Place pre-order', successText: 'Thank you! Your order is saved. See you in the morning. 🥐', fields: [{ name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'order', label: 'What would you like?', type: 'longtext', required: true }, { name: 'pickup', label: 'Pickup time', type: 'text' }] },
        { id: 'c', type: 'contact', address: '5 Baker Street', hours: 'Daily 7:00–19:00' },
      ],
    },
  },
  {
    id: 'podcast',
    name: 'Podcast',
    emoji: '🎙️',
    category: 'Creators',
    description: 'The latest episode, where to listen, recent episodes and an updates sign-up.',
    app: {
      version: 1,
      buttonText: 'Listen',
      accent: '#6D28D9',
      blocks: [
        { id: 'h', type: 'header', title: 'The Curious Hour', subtitle: 'Weekly conversations with makers and thinkers' },
        { id: 'v', type: 'video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', caption: 'Watch the latest episode' },
        { id: 'b1', type: 'button', label: 'Listen on Spotify', action: 'link', url: 'https://open.spotify.com' },
        { id: 'b2', type: 'button', label: 'Listen on Apple Podcasts', action: 'link', url: 'https://podcasts.apple.com' },
        { id: 'l', type: 'list', title: 'Recent episodes', items: [{ emoji: '🎧', title: 'Building in public', text: 'What happens when you share everything' }, { emoji: '🎧', title: 'Why we procrastinate', text: 'And what actually helps' }, { emoji: '🎧', title: 'The first hundred customers', text: 'Stories from the trenches' }] },
        { id: 'f', type: 'form', formName: 'Podcast updates', submitLabel: 'Subscribe', successText: "You're subscribed! New episodes land every Tuesday.", fields: [{ name: 'email', label: 'Email', type: 'email', required: true }] },
      ],
    },
  },
  {
    id: 'conference',
    name: 'Conference',
    emoji: '🎤',
    category: 'Events',
    description: 'A countdown, the schedule, the topics, a registration form and the venue.',
    app: {
      version: 1,
      buttonText: 'Register',
      accent: '#0369A1',
      blocks: [
        { id: 'h', type: 'header', title: 'DevDay 2027', subtitle: 'One day · 12 talks · 400 builders' },
        { id: 'cd', type: 'countdown', label: 'Starts in', until: '2027-05-20T08:00:00.000Z', doneText: "We're live! See you inside." },
        { id: 's', type: 'rows', title: 'Schedule', rows: [{ label: '09:00', value: 'Doors open' }, { label: '10:00', value: 'Opening keynote' }, { label: '12:30', value: 'Lunch and networking' }, { label: '14:00', value: 'Talks in two tracks' }, { label: '18:00', value: 'Closing party' }] },
        { id: 'l', type: 'list', title: 'Topics', items: [{ emoji: '⚙️', title: 'Developer tools', text: 'Faster builds, better debugging' }, { emoji: '🤖', title: 'AI in products', text: 'What works and what does not' }, { emoji: '🚀', title: 'Starting up', text: 'Lessons from founders' }] },
        { id: 'f', type: 'form', formName: 'Conference registration', submitLabel: 'Save my seat', successText: "You're registered! We'll send your ticket here in the chat.", fields: [{ name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'company', label: 'Company', type: 'text' }] },
        { id: 'c', type: 'contact', address: '1 Expo Square', mapUrl: 'https://maps.google.com', hours: 'Doors open at 8:00' },
      ],
    },
  },
  {
    id: 'pet_care',
    name: 'Pet care',
    emoji: '🐾',
    category: 'Services',
    description: 'Prices, reviews from happy owners, common questions and a request form.',
    app: {
      version: 1,
      buttonText: 'Book care',
      accent: '#059669',
      blocks: [
        { id: 'h', type: 'header', title: 'Happy Paws', subtitle: 'Walking, sitting and grooming' },
        { id: 'r', type: 'rows', title: 'Prices', rows: [{ label: 'Dog walk (30 min)', value: '12€' }, { label: 'Pet sitting (per day)', value: '30€' }, { label: 'Grooming', value: '40€' }] },
        { id: 'rv', type: 'reviews', items: [{ name: 'Maria', text: 'My dog loves his walker!', rating: 5 }, { name: 'Tom', text: 'Reliable and kind. Highly recommend.', rating: 5 }] },
        { id: 'q', type: 'faq', title: 'Good to know', items: [{ q: 'Are you insured?', a: 'Yes, every walker and sitter is insured and background checked.' }, { q: 'Can you give medicine?', a: 'Yes, just tell us the schedule when you book.' }] },
        { id: 'f', type: 'form', formName: 'Pet care requests', submitLabel: 'Send request', successText: "Thanks! We'll message you to arrange a meeting.", fields: [{ name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'phone', label: 'Phone', type: 'phone', required: true }, { name: 'pet', label: 'About your pet and what you need', type: 'longtext', required: true }] },
      ],
    },
  },
  {
    id: 'coaching',
    name: 'Coaching sessions',
    emoji: '🧭',
    category: 'Services',
    description: 'Sell single sessions or a pack for Stars, with reviews, questions and a free intro request.',
    app: {
      version: 1,
      buttonText: 'Book a session',
      accent: '#C2410C',
      blocks: [
        { id: 'h', type: 'header', title: 'Find your next step', subtitle: '1:1 coaching for career and life' },
        { id: 't', type: 'text', text: 'Sessions are 50 minutes on video. We start with a free chat to see if we are a fit.' },
        { id: 'p1', type: 'product', title: 'Single session', description: 'One 50-minute video call', price: 300 },
        { id: 'p2', type: 'product', title: 'Pack of 4', description: 'Four sessions, save 15%', price: 1020 },
        { id: 'rv', type: 'reviews', items: [{ name: 'Sam', text: 'I finally knew what to do next.', rating: 5 }] },
        { id: 'q', type: 'faq', items: [{ q: 'How do sessions work?', a: 'After paying, we agree a time in the chat and meet on video.' }, { q: 'Can I reschedule?', a: 'Yes, up to 24 hours before.' }] },
        { id: 'f', type: 'form', formName: 'Intro calls', submitLabel: 'Request a free intro', successText: "Thank you! I'll reply within a day.", fields: [{ name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'topic', label: 'What would you like help with?', type: 'longtext', required: true }] },
      ],
    },
  },
  {
    id: 'giveaway_app',
    name: 'Giveaway',
    emoji: '🎁',
    category: 'Marketing',
    description: 'A countdown to the draw, how it works, an entry form and a live counter of entries.',
    app: {
      version: 1,
      buttonText: 'Enter to win',
      accent: '#DB2777',
      blocks: [
        { id: 'h', type: 'header', title: 'Win a prize!', subtitle: 'Enter in 10 seconds' },
        { id: 'cd', type: 'countdown', label: 'Winner announced in', until: '2027-02-14T18:00:00.000Z', doneText: 'The giveaway has ended. Thanks for playing!' },
        { id: 'l', type: 'list', title: 'How it works', items: [{ emoji: '1️⃣', title: 'Fill in the form' }, { emoji: '2️⃣', title: 'Stay in the chat' }, { emoji: '3️⃣', title: 'We pick a winner' }] },
        { id: 'f', type: 'form', formName: 'Giveaway', submitLabel: 'Enter the giveaway', successText: "You're in! Good luck. 🍀", fields: [{ name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'contact', label: 'Email or Telegram username', type: 'text', required: true }] },
        { id: 'p', type: 'progress', label: 'People entered', goal: 1000, source: 'submissions', formName: 'Giveaway' },
      ],
    },
  },
  {
    id: 'guesthouse',
    name: 'Guesthouse',
    emoji: '🏨',
    category: 'Travel',
    description: 'What guests get, room prices, common questions, an availability form and the map.',
    app: {
      version: 1,
      buttonText: 'Book a room',
      accent: '#0E7490',
      blocks: [
        { id: 'h', type: 'header', title: 'Seaside Guesthouse', subtitle: 'Quiet rooms, five minutes from the beach' },
        { id: 'l', type: 'list', title: 'What you get', items: [{ emoji: '🛏️', title: 'Comfortable rooms', text: 'Private bathroom and a sea view' }, { emoji: '🍳', title: 'Breakfast included', text: 'Fresh and homemade' }, { emoji: '📶', title: 'Fast Wi-Fi', text: 'In every room' }] },
        { id: 'r', type: 'rows', title: 'Rooms per night', rows: [{ label: 'Single room', value: '60€' }, { label: 'Double room', value: '85€' }, { label: 'Family room', value: '120€' }] },
        { id: 'q', type: 'faq', items: [{ q: 'When is check-in?', a: 'From 14:00. Check-out is by 11:00.' }, { q: 'Do you allow pets?', a: 'Small pets are welcome for a small fee.' }] },
        { id: 'f', type: 'form', formName: 'Room requests', submitLabel: 'Ask for availability', successText: "Thank you! We'll confirm availability by email.", fields: [{ name: 'name', label: 'Your name', type: 'text', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'dates', label: 'Dates you want to stay', type: 'text', required: true }, { name: 'guests', label: 'Number of guests', type: 'number' }] },
        { id: 'c', type: 'contact', phone: '+1 555 0123', email: 'hello@example.com', address: '8 Beach Road', mapUrl: 'https://maps.google.com', hours: 'Reception 8:00–22:00' },
      ],
    },
  },
  {
    id: 'trivia_night',
    name: 'Trivia night',
    emoji: '🧩',
    category: 'Events',
    description: 'A countdown to the next live trivia night, how it works and a team sign-up with a live counter.',
    app: {
      version: 1,
      buttonText: 'Join in',
      accent: '#7C3AED',
      blocks: [
        { id: 'h', type: 'header', title: 'Trivia Night', subtitle: 'Teams of 2–5 · Every first Friday · Prizes for the top 3' },
        { id: 'cd', type: 'countdown', label: 'Next round starts in', until: '2027-03-05T19:00:00.000Z', doneText: "We're playing right now! Join from the chat." },
        { id: 'l', type: 'list', title: 'How it works', items: [{ emoji: '🧠', title: 'Six rounds', text: 'Ten questions each, from movies to geography' }, { emoji: '🤝', title: 'Play in teams', text: 'Two to five people per team' }, { emoji: '🏆', title: 'Win prizes', text: 'The top three teams take home something nice' }] },
        { id: 'f', type: 'form', formName: 'Trivia teams', submitLabel: 'Register my team', successText: 'Your team is in! See you on Friday. 🧩', fields: [{ name: 'team', label: 'Team name', type: 'text', required: true }, { name: 'members', label: 'Number of players', type: 'number', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }] },
        { id: 'p', type: 'progress', label: 'Teams registered', goal: 30, source: 'submissions', formName: 'Trivia teams' },
      ],
    },
  },
];

interface PageLayout {
  nav: AppNavStyle;
  /** The home page keeps every block not named below */
  home: { title: string; icon: string; goTo: { page: string; label: string } };
  pages: { id: string; title: string; icon: string; blocks: string[] }[];
}

/** Splits a one-page template into pages: the named blocks move to their page, and the home page gets a button to the first page it points at */
function paged(app: MiniApp, layout: PageLayout): MiniApp {
  const moved = new Set(layout.pages.flatMap((p) => p.blocks));
  const byId = new Map(app.blocks.map((b) => [b.id, b]));
  return {
    ...app,
    nav: layout.nav,
    homeTitle: layout.home.title,
    homeIcon: layout.home.icon,
    blocks: [
      ...app.blocks.filter((b) => !moved.has(b.id)),
      { id: 'go', type: 'button', label: layout.home.goTo.label, action: 'page', page: layout.home.goTo.page },
    ],
    pages: layout.pages.map((p) => ({ id: p.id, title: p.title, icon: p.icon, blocks: p.blocks.map((id) => byId.get(id)!) })),
  };
}

// The bigger templates are split into pages, so people see one topic at a time
const PAGE_LAYOUTS: Record<string, PageLayout> = {
  restaurant: {
    nav: 'menu',
    home: { title: 'Menu', icon: '🍝', goTo: { page: 'book', label: '📅 Reserve a table' } },
    pages: [{ id: 'book', title: 'Book a table', icon: '📅', blocks: ['f'] }],
  },
  services: {
    nav: 'menu',
    home: { title: 'Services', icon: '✂️', goTo: { page: 'book', label: '📅 Book a time' } },
    pages: [
      { id: 'book', title: 'Book', icon: '📅', blocks: ['f'] },
      { id: 'find', title: 'Find us', icon: '📍', blocks: ['b'] },
    ],
  },
  coffee_shop: {
    nav: 'menu',
    home: { title: 'Menu', icon: '☕', goTo: { page: 'visit', label: '📍 Visit us' } },
    pages: [
      { id: 'reviews', title: 'Reviews', icon: '⭐', blocks: ['rv'] },
      { id: 'visit', title: 'Visit', icon: '📍', blocks: ['c'] },
    ],
  },
  gym: {
    nav: 'tabs',
    home: { title: 'Classes', icon: '🗓️', goTo: { page: 'trial', label: '⚡ Try a free class' } },
    pages: [
      { id: 'pass', title: 'Membership', icon: '💳', blocks: ['p'] },
      { id: 'trial', title: 'Free trial', icon: '⚡', blocks: ['f'] },
    ],
  },
  apartment: {
    nav: 'tabs',
    home: { title: 'Photos', icon: '🖼️', goTo: { page: 'book', label: '📅 Request your dates' } },
    pages: [
      { id: 'details', title: 'Details', icon: 'ℹ️', blocks: ['l', 'r'] },
      { id: 'book', title: 'Book', icon: '📅', blocks: ['f', 'c'] },
    ],
  },
  webinar: {
    nav: 'menu',
    home: { title: 'Workshop', icon: '🎓', goTo: { page: 'register', label: '✍️ Save my seat' } },
    pages: [
      { id: 'learn', title: 'What you will learn', icon: '📈', blocks: ['l', 'q'] },
      { id: 'register', title: 'Register', icon: '✍️', blocks: ['f'] },
    ],
  },
  course: {
    nav: 'menu',
    home: { title: 'The course', icon: '🎓', goTo: { page: 'pricing', label: '💳 See the prices' } },
    pages: [
      { id: 'pricing', title: 'Prices', icon: '💳', blocks: ['p1', 'p2'] },
      { id: 'ask', title: 'Ask us', icon: '❓', blocks: ['f'] },
    ],
  },
  clinic: {
    nav: 'tabs',
    home: { title: 'Services', icon: '🦷', goTo: { page: 'visit', label: '📅 Book a visit' } },
    pages: [
      { id: 'info', title: 'Good to know', icon: '❓', blocks: ['q'] },
      { id: 'visit', title: 'Book', icon: '📅', blocks: ['f', 'c'] },
    ],
  },
  guesthouse: {
    nav: 'menu',
    home: { title: 'Rooms', icon: '🛏️', goTo: { page: 'book', label: '📅 Ask for availability' } },
    pages: [
      { id: 'info', title: 'Good to know', icon: '❓', blocks: ['q'] },
      { id: 'book', title: 'Book', icon: '📅', blocks: ['f', 'c'] },
    ],
  },
  conference: {
    nav: 'tabs',
    home: { title: 'The event', icon: '🎤', goTo: { page: 'register', label: '🎟️ Save my seat' } },
    pages: [
      { id: 'schedule', title: 'Schedule', icon: '🗓️', blocks: ['s', 'l'] },
      { id: 'register', title: 'Register', icon: '🎟️', blocks: ['f', 'c'] },
    ],
  },
};

export const APP_TEMPLATES: AppTemplate[] = [
  ...SINGLE_PAGE_TEMPLATES.map((tpl) => (PAGE_LAYOUTS[tpl.id] ? { ...tpl, app: paged(tpl.app, PAGE_LAYOUTS[tpl.id]!) } : tpl)),
  // One for each kind of business (the same ones the Chat + app templates are made of)
  ...INDUSTRY_APPS,
  // Games for young people: LARP weekends, quests, dice
  ...LARP_APPS,
];


export const APP_CATEGORIES = [...new Set(APP_TEMPLATES.map((t) => t.category))];
