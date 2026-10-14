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
  description: string;
  app: MiniApp;
}

export const APP_TEMPLATES: AppTemplate[] = [
  {
    id: 'fundraiser',
    name: 'Fundraiser',
    emoji: '🎯',
    description: 'A goal bar, pledge buttons in Stars and a leaderboard of top supporters.',
    app: {
      version: 1,
      buttonText: 'Support us',
      accent: '#E11D48',
      blocks: [
        { id: 'h', type: 'header', title: 'Help us reach the goal!', subtitle: 'Every Star counts 💛' },
        { id: 'g', type: 'progress', label: 'Raised so far', goal: 5000, source: 'stars' },
        { id: 't', type: 'text', text: 'Pick an amount below. The top supporter gets a special prize when we hit the goal.' },
        { id: 'p1', type: 'product', title: 'Small pledge', description: 'Chip in', price: 50 },
        { id: 'p2', type: 'product', title: 'Big pledge', description: 'Make a real difference', price: 250 },
        { id: 'p3', type: 'product', title: 'Hero pledge', description: 'Go to the top of the board', price: 1000 },
        { id: 'l', type: 'leaderboard', title: '🏆 Top supporters', limit: 10 },
      ],
    },
  },
  {
    id: 'shop',
    name: 'Mini shop',
    emoji: '🛍️',
    description: 'Products with pictures, bought with Telegram Stars.',
    app: {
      version: 1,
      buttonText: 'Shop',
      accent: '#0F766E',
      blocks: [
        { id: 'h', type: 'header', title: 'Our shop', subtitle: 'Pay with Telegram Stars in one tap' },
        {
          id: 'p1',
          type: 'product',
          title: 'Coffee beans 250 g',
          description: 'Freshly roasted every week',
          imageUrl: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800',
          price: 100,
        },
        {
          id: 'p2',
          type: 'product',
          title: 'Ceramic mug',
          description: 'Handmade, 300 ml',
          imageUrl: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=800',
          price: 150,
        },
        { id: 'd', type: 'divider' },
        { id: 'b', type: 'button', label: 'Questions? Message us', action: 'close' },
      ],
    },
  },
  {
    id: 'signup',
    name: 'Sign-up page',
    emoji: '📝',
    description: 'An event or waitlist page with a form and a live counter.',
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
];
