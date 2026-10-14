import type { FlowNode } from '@hob/flow';

export interface FlowTemplate {
  id: string;
  name: string;
  emoji: string;
  description: string;
  nodes: FlowNode[];
}

// Starter flows. Positions are left out so the editor lays them out automatically.
export const FLOW_TEMPLATES: FlowTemplate[] = [
  {
    id: 'menu',
    name: 'Main menu',
    emoji: '🏠',
    description: 'A welcome message with keyboard buttons that work like an app menu.',
    nodes: [
      { id: 'start', type: 'start', trigger: '/start', description: 'Main menu', next: 'home' },
      {
        id: 'home',
        type: 'message',
        text: 'Hi {{first_name}}! 👋 What would you like to do?',
        buttonStyle: 'keyboard',
        buttons: [
          { id: 'about', label: 'ℹ️ About us', next: 'about' },
          { id: 'hours', label: '🕒 Opening hours', next: 'hours' },
          { id: 'contact', label: '📞 Contact', next: 'contact' },
        ],
      },
      { id: 'about', type: 'message', text: 'We are a small team that loves what we do. Tell people your story here.' },
      { id: 'hours', type: 'message', text: 'Mon–Fri 9:00–18:00\nSat 10:00–16:00\nSun closed' },
      {
        id: 'contact',
        type: 'message',
        text: 'Write to us any time and we will get back to you.',
        buttons: [{ id: 'site', label: '🌐 Website', url: 'https://example.com' }],
      },
    ],
  },
  {
    id: 'leads',
    name: 'Collect leads',
    emoji: '📝',
    description: 'Ask for name, phone and email, then save them to Submissions.',
    nodes: [
      { id: 'start', type: 'start', trigger: '/start', description: 'Get in touch', next: 'intro' },
      {
        id: 'intro',
        type: 'message',
        text: 'Hi {{first_name}}! Leave your details and we will contact you.',
        buttons: [{ id: 'go', label: "✍️ Let's go", next: 'name' }],
      },
      { id: 'name', type: 'question', text: 'What is your name?', variable: 'name', inputType: 'text', next: 'phone' },
      { id: 'phone', type: 'question', text: 'Your phone number?', variable: 'phone', inputType: 'phone', next: 'email' },
      { id: 'email', type: 'question', text: 'And your email?', variable: 'email', inputType: 'email', next: 'save' },
      {
        id: 'save',
        type: 'form',
        formName: 'Leads',
        fields: ['name', 'phone', 'email'],
        successText: 'Thanks {{name}}! We will be in touch soon. ✅',
      },
    ],
  },
  {
    id: 'shop',
    name: 'Sell a product',
    emoji: '🛍️',
    description: 'Show a product with a picture and take payment in Telegram Stars.',
    nodes: [
      { id: 'start', type: 'start', trigger: '/start', description: 'Shop', next: 'product' },
      {
        id: 'product',
        type: 'message',
        text: '☕ Signature coffee beans, 250 g\nFreshly roasted every week.',
        imageUrl: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800',
        buttons: [{ id: 'buy', label: '⭐ Buy for 100 Stars', next: 'pay' }],
      },
      { id: 'pay', type: 'payment', title: 'Coffee beans', description: 'Signature blend, 250 g', amount: 100, currency: 'XTR', next: 'address' },
      { id: 'address', type: 'question', text: 'Thank you! 🎉 Where should we deliver?', variable: 'address', inputType: 'text', next: 'save' },
      { id: 'save', type: 'form', formName: 'Orders', fields: ['address'], successText: 'Your order is on its way to {{address}}.' },
    ],
  },
  {
    id: 'booking',
    name: 'Table booking',
    emoji: '📅',
    description: 'Take reservations, and send big groups to call instead.',
    nodes: [
      { id: 'start', type: 'start', trigger: '/start', description: 'Book a table', next: 'when' },
      { id: 'when', type: 'question', text: 'When would you like to come? (e.g. Fri 19:00)', variable: 'when', inputType: 'text', next: 'guests' },
      { id: 'guests', type: 'question', text: 'How many guests?', variable: 'guests', inputType: 'number', next: 'big' },
      { id: 'big', type: 'condition', variable: 'guests', operator: 'gt', value: '8', next: 'call', elseNext: 'save' },
      { id: 'call', type: 'message', text: 'For groups over 8 please call us at +1 555 0100.' },
      { id: 'save', type: 'form', formName: 'Bookings', fields: ['when', 'guests'], successText: 'Booked for {{guests}} on {{when}}. See you! 🍽️' },
    ],
  },
];
