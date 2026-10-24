import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, Zap, Shield, Star, Check, ArrowRight, MessageSquare, Users, Globe } from 'lucide-react';
import Button from '../components/ui/Button';
import { waitlistApi } from '../lib/api';
import Navbar from '../components/layout/Navbar';
import { FLOW_TEMPLATES } from '../components/flow/templates';
import { APP_TEMPLATES } from '../components/miniapp/appBlocks';

const TEMPLATE_COUNT = FLOW_TEMPLATES.length + APP_TEMPLATES.length;
import { useAuth } from '../context/AuthContext';
import PricingPlans from '../components/pricing/PricingPlans';
import { PLANS } from '@hob/flow';
import { useT } from '../i18n';

// Only list what the product really does today

export default function LandingPage() {
  const { user } = useAuth();
  const { t } = useT();
  const location = useLocation();
  // Links like /#pricing scroll to their section
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [location.hash]);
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
    } catch (err) {
      // The server's own message (invalid email, too many tries) is already in the reader's language
      setJoinError((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Something went wrong. Please try again.'));
    } finally {
      setJoining(false);
    }
  };

  const howItWorks = [
    {
      step: '01',
      title: t('Say what your bot is for'),
      description: t('Pick a goal and a starting template and you get a draft bot in seconds. No Telegram bot needed yet.'),
      icon: <MessageSquare className="w-6 h-6" />,
    },
    {
      step: '02',
      title: t('Build it and try it'),
      description: t('Edit it step by step or as a Mini App, and try it in the built-in test chat. No code required.'),
      icon: <Zap className="w-6 h-6" />,
    },
    {
      step: '03',
      title: t('Publish to Telegram'),
      description: t('When you like it, press Publish and we walk you through @BotFather. Hosting, uptime and delivery are on us.'),
      icon: <Globe className="w-6 h-6" />,
    },
  ];

  return (
    <div className="bg-hob-cream min-h-screen">
      <Navbar />
      {/* Hero */}
      <section className="relative overflow-hidden bg-hob-indigo text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(245,185,71,0.15),_transparent_60%)]" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center relative">
          <motion.div
            initial={{ opacity: 0.6, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="inline-flex items-center gap-2 bg-white/10 text-hob-gold text-sm font-medium px-4 py-1.5 rounded-full mb-8">
              <Star className="w-4 h-4" /> {t('Now in public beta')}
            </div>
            <h1 className="font-serif text-5xl sm:text-7xl font-bold leading-tight mb-6">
              {t('Every bot has')}
              <br />
              <span className="text-hob-gold italic">{t('a home.')}</span>
            </h1>
            <p className="text-lg sm:text-xl text-white/80 max-w-2xl mx-auto mb-10">
              {t('Build, host, and manage Telegram bots without writing a single line of code.')}{' '}
              {t('From simple FAQ bots to complex menus — launch in minutes.')}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to={user && !user.isGuest ? '/dashboard' : '/welcome'}>
                <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                  {user && !user.isGuest ? t('Go to your bots') : t("Start building — it's free")} <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link to="/templates">
                <Button
                  size="lg"
                  variant="ghost"
                  className="w-full sm:w-auto border-white/30 text-white hover:bg-white/10 hover:text-white"
                >
                  {t('Browse templates')}
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="text-center mb-16">
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-hob-indigo mb-4">
            {t('Up and running in 3 steps')}
          </h2>
          <p className="text-gray-500 text-lg">{t('No DevOps, no servers, no surprises.')}</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {howItWorks.map((item) => (
            <div
              key={item.step}
              className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100"
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="text-5xl font-serif font-bold text-hob-gold/30">{item.step}</span>
                <div className="bg-hob-indigo/10 text-hob-indigo p-2 rounded-xl">{item.icon}</div>
              </div>
              <h3 className="font-serif text-xl font-semibold text-hob-indigo mb-2">{item.title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features highlight */}
      <section className="bg-white py-24">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-hob-indigo mb-6">
                {t("Everything your bot needs, nothing it doesn't.")}
              </h2>
              <ul className="space-y-4">
                {[
                  { icon: <Zap className="w-5 h-5" />, text: t('Drag-and-drop flows with menus, questions and forms') },
                  { icon: <Globe className="w-5 h-5" />, text: t('Mini Apps that open right inside Telegram') },
                  { icon: <Star className="w-5 h-5" />, text: t('Sell with Telegram Stars, no payment setup') },
                  { icon: <Users className="w-5 h-5" />, text: t('Inbox, broadcasts and tags for your audience') },
                  { icon: <Shield className="w-5 h-5" />, text: t('Bot tokens encrypted at rest with AES-256') },
                  { icon: <Bot className="w-5 h-5" />, text: t('{count} ready-made templates to start fast', { count: TEMPLATE_COUNT }) },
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
                <span className="ml-2">{t('Bot Editor')}</span>
              </div>
              <div className="space-y-3 text-sm font-mono">
                <div className="bg-white/10 rounded-lg p-3">
                  <span className="text-hob-gold">/start</span>
                  <span className="text-white/60 ml-2">→</span>
                  <span className="text-white/80 ml-2">👋 {t('Welcome to AcmeBot!')}</span>
                </div>
                <div className="bg-white/10 rounded-lg p-3">
                  <span className="text-hob-gold">/help</span>
                  <span className="text-white/60 ml-2">→</span>
                  <span className="text-white/80 ml-2">{t("Here's what I can do...")}</span>
                </div>
                <div className="bg-white/10 rounded-lg p-3">
                  <span className="text-hob-gold">/menu</span>
                  <span className="text-white/60 ml-2">→</span>
                  <span className="text-white/80 ml-2">🍽️ {t('Our menu... [buttons]')}</span>
                </div>
                <div className="text-center mt-4">
                  <span className="inline-flex items-center gap-1 bg-green-500/20 text-green-300 text-xs px-3 py-1 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400" /> {t('Live')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="text-center mb-10">
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-hob-indigo mb-4">{t('Pay for the people you reach')}</h2>
          <p className="text-gray-500 text-lg">{t('Start free. As you grow, you pay more in total and less for each person.')}</p>
        </div>
        <PricingPlans
          action={(plan, recommended) => (
            // Signed-in people manage their plan from the account page
            <Link to={user && !user.isGuest ? '/account#plan' : '/register'}>
              <Button variant={recommended ? 'primary' : 'ghost'} className="w-full">
                {user && !user.isGuest ? t('See {plan}', { plan: PLANS[plan].name }) : plan === 'FREE' ? t('Start free') : t('Start free, grow later')}
              </Button>
            </Link>
          )}
        />
      </section>

      {/* Product news sign-up */}
      <section className="bg-hob-indigo text-white pt-16 pb-12 sm:pt-24 sm:pb-16">
        <div className="max-w-xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-4">{t('Get notified about new features')}</h2>
          <p className="text-white/70 mb-8">
            {t("New blocks and features are on the way. Leave your email and we'll tell you when they launch.")}
          </p>
          {joined ? (
            <div className="bg-white/10 rounded-2xl p-6 animate-fade-up">
              <CheckCircleIcon className="w-12 h-12 text-hob-gold mx-auto mb-3" />
              <p className="text-lg font-semibold">{t("You're on the list!")} 🎉</p>
              <p className="text-white/60 text-sm mt-1">{t("We'll email you when there's news.")}</p>
            </div>
          ) : (
            <form onSubmit={handleWaitlist} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                aria-label={t('Email')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="h-12 w-full sm:flex-1 min-w-0 px-4 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-white/40 outline-none transition-colors focus:border-hob-gold focus:bg-white/15"
              />
              <Button type="submit" variant="secondary" size="lg" loading={joining} className="h-12 sm:px-8">
                {t('Notify me')}
              </Button>
            </form>
          )}
          {joinError && <p className="text-sm text-red-300 mt-3" role="alert">{joinError}</p>}
          {!joined && <p className="text-xs text-white/40 mt-4">{t('One email when there is real news. No spam.')}</p>}
        </div>
      </section>

      {/* Footer: continues the indigo block above, with a hairline instead of a second dark band */}
      <footer className="bg-hob-indigo text-white/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 border-t border-white/10 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-hob-gold" />
              <span className="font-serif font-bold text-white">Botsmith</span>
              <span className="hidden md:inline text-sm italic text-white/50 ml-3">{t('Your bots deserve a proper home.')}</span>
            </div>
            <nav className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs min-[460px]:gap-x-5 min-[460px]:text-sm">
              <Link to="/login" className="hover:text-white transition-colors">{t('Log in')}</Link>
              <Link to="/register" className="hover:text-white transition-colors">{t('Sign up')}</Link>
              <Link to="/templates" className="hover:text-white transition-colors">{t('Templates')}</Link>
              <Link to="/whats-new" className="hover:text-white transition-colors">{t("What's new")}</Link>
              <Link to="/terms" className="hover:text-white transition-colors">{t('Terms')}</Link>
              <Link to="/privacy" className="hover:text-white transition-colors">{t('Privacy')}</Link>
            </nav>
          </div>
          <p className="mt-6 text-center sm:text-left text-xs text-white/40">© {new Date().getFullYear()} Botsmith</p>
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
