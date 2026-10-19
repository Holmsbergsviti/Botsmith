import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, Zap, Shield, Star, Check, ArrowRight, MessageSquare, Users, Globe } from 'lucide-react';
import Button from '../components/ui/Button';
import { waitlistApi } from '../lib/api';
import Navbar from '../components/layout/Navbar';
import { FLOW_TEMPLATES } from '../components/flow/templates';
import { APP_TEMPLATES } from '../components/miniapp/appBlocks';

const TEMPLATE_COUNT = FLOW_TEMPLATES.length + APP_TEMPLATES.length;
import { useAuth } from '../context/AuthContext';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Get your token from @BotFather',
    description: 'Create a bot on Telegram and copy your API token. Takes less than 2 minutes.',
    icon: <MessageSquare className="w-6 h-6" />,
  },
  {
    step: '02',
    title: 'Build with our visual editor',
    description: 'Start from a template, connect blocks, and try it in the built-in test chat. No code required.',
    icon: <Zap className="w-6 h-6" />,
  },
  {
    step: '03',
    title: 'Go live instantly',
    description: "Hit 'Activate' and your bot is live. We handle hosting, uptime, and delivery.",
    icon: <Globe className="w-6 h-6" />,
  },
];

// Only list what the product really does today
const TIERS = [
  {
    name: 'Guest',
    price: 'Free',
    period: '',
    description: 'Perfect for trying it out',
    color: 'border-gray-200',
    badge: '',
    features: [
      '1 bot',
      'Visual flow builder and test chat',
      'Mini App builder',
      'Inbox, broadcasts and alerts',
      'Payments in Telegram Stars',
    ],
  },
  {
    name: 'Resident',
    price: '$12',
    period: '/mo',
    description: 'For growing businesses',
    color: 'border-hob-indigo',
    badge: 'Popular',
    features: ['5 bots', 'Everything in Guest', 'Email support'],
  },
  {
    name: 'Noble',
    price: '$59',
    period: '/mo',
    description: 'For agencies with many clients',
    color: 'border-hob-gold',
    badge: 'Best value',
    features: ['Unlimited bots', 'Everything in Resident', 'Priority support'],
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [email, setEmail] = useState('');
  const [joined, setJoined] = useState(false);

  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // Saved on the server so the team can email people when paid plans launch
  const handleWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setJoining(true);
    setJoinError(null);
    try {
      await waitlistApi.join(email);
      setJoined(true);
    } catch {
      setJoinError('Something went wrong. Please try again.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="bg-hob-cream min-h-screen">
      <Navbar />
      {/* Hero */}
      <section className="relative overflow-hidden bg-hob-indigo text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(245,185,71,0.15),_transparent_60%)]" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center relative">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 bg-white/10 text-hob-gold text-sm font-medium px-4 py-1.5 rounded-full mb-8">
              <Star className="w-4 h-4" /> Now in public beta
            </div>
            <h1 className="font-serif text-5xl sm:text-7xl font-bold leading-tight mb-6">
              Every bot has
              <br />
              <span className="text-hob-gold italic">a home.</span>
            </h1>
            <p className="text-lg sm:text-xl text-white/80 max-w-2xl mx-auto mb-10">
              Build, host, and manage Telegram bots without writing a single line of code.
              From simple FAQ bots to complex menus — launch in minutes.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to={user ? '/dashboard' : '/register'}>
                <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                  {user ? 'Go to your bots' : "Start building — it's free"} <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link to="/templates">
                <Button
                  size="lg"
                  variant="ghost"
                  className="w-full sm:w-auto border-white/30 text-white hover:bg-white/10 hover:text-white"
                >
                  Browse templates
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="text-center mb-16">
          <h2 className="font-serif text-4xl font-bold text-hob-indigo mb-4">
            Up and running in 3 steps
          </h2>
          <p className="text-gray-500 text-lg">No DevOps, no servers, no surprises.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {HOW_IT_WORKS.map((item, i) => (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.15 }}
              viewport={{ once: true }}
              className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100"
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="text-5xl font-serif font-bold text-hob-gold/30">{item.step}</span>
                <div className="bg-hob-indigo/10 text-hob-indigo p-2 rounded-xl">{item.icon}</div>
              </div>
              <h3 className="font-serif text-xl font-semibold text-hob-indigo mb-2">{item.title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{item.description}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features highlight */}
      <section className="bg-white py-24">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="font-serif text-4xl font-bold text-hob-indigo mb-6">
                Everything your bot needs, nothing it doesn't.
              </h2>
              <ul className="space-y-4">
                {[
                  { icon: <Zap className="w-5 h-5" />, text: 'Drag-and-drop flows with menus, questions and forms' },
                  { icon: <Globe className="w-5 h-5" />, text: 'Mini Apps that open right inside Telegram' },
                  { icon: <Star className="w-5 h-5" />, text: 'Sell with Telegram Stars, no payment setup' },
                  { icon: <Users className="w-5 h-5" />, text: 'Inbox, broadcasts and tags for your audience' },
                  { icon: <Shield className="w-5 h-5" />, text: 'Bot tokens encrypted at rest with AES-256' },
                  { icon: <Bot className="w-5 h-5" />, text: `${TEMPLATE_COUNT} ready-made templates to start fast` },
                ].map((feat, i) => (
                  <li key={i} className="flex items-center gap-3 text-hob-charcoal">
                    <span className="text-hob-indigo">{feat.icon}</span>
                    {feat.text}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-hob-indigo rounded-2xl p-6 text-white shadow-xl">
              <div className="flex items-center gap-2 mb-4 text-xs text-white/50">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
                <span className="ml-2">Bot Editor</span>
              </div>
              <div className="space-y-3 text-sm font-mono">
                <div className="bg-white/10 rounded-lg p-3">
                  <span className="text-hob-gold">/start</span>
                  <span className="text-white/60 ml-2">→</span>
                  <span className="text-white/80 ml-2">👋 Welcome to AcmeBot!</span>
                </div>
                <div className="bg-white/10 rounded-lg p-3">
                  <span className="text-hob-gold">/help</span>
                  <span className="text-white/60 ml-2">→</span>
                  <span className="text-white/80 ml-2">Here's what I can do...</span>
                </div>
                <div className="bg-white/10 rounded-lg p-3">
                  <span className="text-hob-gold">/menu</span>
                  <span className="text-white/60 ml-2">→</span>
                  <span className="text-white/80 ml-2">🍽️ Our menu... [buttons]</span>
                </div>
                <div className="text-center mt-4">
                  <span className="inline-flex items-center gap-1 bg-green-500/20 text-green-300 text-xs px-3 py-1 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400" /> Live
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="text-center mb-16">
          <h2 className="font-serif text-4xl font-bold text-hob-indigo mb-4">Simple, honest pricing</h2>
          <p className="text-gray-500 text-lg">Start free. Upgrade when you grow.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {TIERS.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              viewport={{ once: true }}
              className={`bg-white rounded-2xl p-8 border-2 ${tier.color} shadow-sm relative`}
            >
              {tier.badge && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-hob-indigo text-white text-xs font-semibold px-3 py-1 rounded-full">
                  {tier.badge}
                </span>
              )}
              <div className="mb-6">
                <h3 className="font-serif text-xl font-bold text-hob-indigo">{tier.name}</h3>
                <p className="text-gray-500 text-sm mt-1">{tier.description}</p>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-hob-charcoal">{tier.price}</span>
                  <span className="text-gray-400 text-sm">{tier.period}</span>
                </div>
              </div>
              <ul className="space-y-3 mb-8">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-gray-600">
                    <Check className="w-4 h-4 text-hob-sage shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              {/* Signed-in people manage their plan from the account page */}
              <Link to={user ? '/account#plan' : '/register'}>
                <Button
                  variant={i === 1 ? 'primary' : 'ghost'}
                  className="w-full"
                >
                  {user ? (i === 0 ? 'Your plan' : `Choose ${tier.name}`) : 'Get started'}
                </Button>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Waitlist */}
      <section className="bg-hob-indigo text-white py-20">
        <div className="max-w-xl mx-auto px-6 text-center">
          <h2 className="font-serif text-3xl font-bold mb-4">Get notified about new features</h2>
          <p className="text-white/70 mb-8">
            Paid plans and new blocks are on the way. Leave your email and we'll tell you when they launch.
          </p>
          {joined ? (
            <div className="bg-white/10 rounded-xl p-6">
              <CheckCircleIcon className="w-12 h-12 text-hob-gold mx-auto mb-3" />
              <p className="text-lg font-semibold">You're on the list! 🎉</p>
              <p className="text-white/60 text-sm mt-1">We'll email you when there's news.</p>
            </div>
          ) : (
            <form onSubmit={handleWaitlist} className="flex gap-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-white/40 outline-none focus:border-hob-gold"
              />
              <Button type="submit" variant="secondary" loading={joining}>
                Notify me
              </Button>
            </form>
          )}
          {joinError && <p className="text-sm text-red-300 mt-3">{joinError}</p>}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-hob-charcoal text-white/60 py-12">
        <div className="max-w-5xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-hob-gold" />
            <span className="font-serif font-bold text-white">Botsmith</span>
          </div>
          <p className="text-sm italic">Your bots deserve a proper home.</p>
          <div className="flex gap-4 text-sm">
            <Link to="/login" className="hover:text-white transition-colors">Login</Link>
            <Link to="/register" className="hover:text-white transition-colors">Sign up</Link>
            <Link to="/templates" className="hover:text-white transition-colors">Templates</Link>
            <Link to="/whats-new" className="hover:text-white transition-colors">What's new</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function CheckCircleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
