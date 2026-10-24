import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Bell, Bot, LogIn, LogOut, LayoutDashboard, BookTemplate, Plus, UserCircle, Sparkles, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLogout } from '../../lib/useLogout';
import { LanguageSwitch, useT } from '../../i18n';
import { notificationsApi } from '../../lib/api';
import NewBadge from '../NewBadge';

export default function Navbar() {
  const { user: account } = useAuth();
  // A guest (someone building before signing up) gets the visitor's menu, plus a way back to their draft
  const guest = !!account?.isGuest;
  const user = guest ? null : account;
  const { t } = useT();
  const location = useLocation();
  // Phones: the links live in a menu that drops down from the top bar
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  // Unread notices: checked every minute while the site is open
  const { data: inbox } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list().then((r) => r.data),
    enabled: !!user,
    refetchInterval: 60_000,
  });
  const unread = inbox?.unread ?? 0;

  const handleLogout = useLogout();

  return (
    <>
      <header className="relative z-40 bg-hob-indigo text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex shrink-0 items-center gap-2 font-serif font-bold text-lg sm:text-xl" title={t('Home')}>
              <Bot className="w-7 h-7 text-hob-gold" />
              <span>Botsmith</span>
            </Link>

            {user && (
              <div className="flex md:hidden items-center gap-2">
                <Link
                  to="/welcome"
                  aria-label={t('New bot')}
                  className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-hob-gold px-2.5 min-[520px]:px-3 text-sm font-semibold text-hob-charcoal shadow-sm"
                >
                  <Plus className="w-4 h-4" /> <span className="hidden min-[520px]:inline">{t('New bot')}</span>
                </Link>
                <LanguageSwitch dark />
                <Link to="/notifications" aria-label={t('Notifications')} className="relative p-2 rounded-lg hover:bg-white/10">
                  <Bell className="w-5 h-5" />
                  <NewBadge count={unread} className="absolute -right-0.5 -top-0.5 !bg-hob-gold !text-hob-charcoal" />
                </Link>
                <button
                  aria-label={menuOpen ? t('Close menu') : t('Open menu')}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((o) => !o)}
                  className="-mr-2 flex h-10 w-10 items-center justify-center rounded-xl transition-colors aria-expanded:bg-white/10"
                >
                  {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              </div>
            )}
            {user ? (
              <nav className="hidden md:flex items-center gap-5">
                <Link to="/dashboard" className="flex items-center gap-1.5 text-sm hover:text-hob-gold transition-colors">
                  <LayoutDashboard className="w-4 h-4" /> {t('Your bots')}
                </Link>
                <Link to="/templates" className="flex items-center gap-1.5 text-sm hover:text-hob-gold transition-colors">
                  <BookTemplate className="w-4 h-4" /> {t('Templates')}
                </Link>
                <Link
                  to="/welcome"
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-hob-gold px-4 text-sm font-semibold text-hob-charcoal shadow-sm transition-all hover:-translate-y-px hover:bg-yellow-400 hover:shadow-md active:translate-y-0"
                >
                  <Plus className="w-4 h-4" /> {t('New bot')}
                </Link>
                {/* Less used: icons with tooltips */}
                <span className="flex items-center gap-1 pl-2 border-l border-white/15">
                  <Link to="/notifications" title={t('Notifications')} aria-label={t('Notifications')} className="relative p-2 rounded-lg text-white/70 hover:text-hob-gold hover:bg-white/10">
                    <Bell className="w-4 h-4" />
                    <NewBadge count={unread} className="absolute -right-0.5 -top-0.5 !bg-hob-gold !text-hob-charcoal" />
                  </Link>
                  <Link to="/whats-new" title={t("What's new")} aria-label={t("What's new")} className="p-2 rounded-lg text-white/70 hover:text-hob-gold hover:bg-white/10">
                    <Sparkles className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/account"
                    title={`${t('Account')}${user.email || user.telegramName ? ` (${user.email ?? user.telegramName})` : ''}`}
                    aria-label={t('Account')}
                    className="p-2 rounded-lg text-white/70 hover:text-hob-gold hover:bg-white/10"
                  >
                    <UserCircle className="w-5 h-5" />
                  </Link>
                  <button onClick={handleLogout} title={t('Log out')} aria-label={t('Log out')} className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
                    <LogOut className="w-4 h-4" />
                  </button>
                  <LanguageSwitch dark className="p-2 rounded-lg text-xs font-semibold text-white/70 hover:text-white hover:bg-white/10" />
                </span>
              </nav>
            ) : (
              <nav className="flex items-center gap-1.5 min-[400px]:gap-3">
                <LanguageSwitch dark />
                {guest && (
                  <Link to="/dashboard" className="inline-flex h-9 items-center rounded-full px-3 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap">
                    {t('Your draft')}
                  </Link>
                )}
                <Link to="/#pricing" className="hidden sm:inline-flex h-9 items-center rounded-full px-3 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors">
                  {t('Pricing')}
                </Link>
                {/* On narrow phones the header must fit in one row, so Log in shrinks to an icon */}
                <Link to="/login" aria-label={t('Log in')} title={t('Log in')} className="inline-flex h-9 items-center rounded-full px-2 min-[480px]:px-3 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap">
                  <LogIn className="w-5 h-5 min-[480px]:hidden" />
                  <span className="hidden min-[480px]:inline">{t('Log in')}</span>
                </Link>
                <Link
                  to="/register"
                  className="group inline-flex h-9 items-center gap-1.5 rounded-full bg-hob-gold px-3 min-[400px]:px-4 text-sm font-semibold text-hob-charcoal whitespace-nowrap shadow-sm transition-all hover:-translate-y-px hover:bg-yellow-400 hover:shadow-md active:translate-y-0"
                >
                  {guest ? t('Sign up') : t('Get started')}
                  <ArrowRight className="hidden min-[400px]:block w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </nav>
            )}
          </div>
        </div>
        {user && menuOpen && (
          <nav
            className="md:hidden absolute inset-x-3 top-full mt-2 rounded-2xl bg-white p-2 text-hob-charcoal shadow-xl ring-1 ring-black/5 animate-scale-in"
            aria-label={t('Menu')}
          >
            {[
              { to: '/dashboard', label: 'Your bots', icon: <LayoutDashboard className="w-5 h-5" /> },
              { to: '/templates', label: 'Templates', icon: <BookTemplate className="w-5 h-5" /> },
              { to: '/notifications', label: 'Notifications', icon: <Bell className="w-5 h-5" />, badge: unread },
              { to: '/whats-new', label: "What's new", icon: <Sparkles className="w-5 h-5" /> },
              { to: '/account', label: 'Account', icon: <UserCircle className="w-5 h-5" /> },
            ].map((item) => {
              const here = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={here ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-xl px-2 py-2.5 text-base transition-colors active:bg-hob-indigo/10 ${here ? 'bg-hob-indigo/5 font-semibold text-hob-indigo' : ''}`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-hob-indigo/10 text-hob-indigo">{item.icon}</span>
                  <span className="flex-1">{t(item.label)}</span>
                  {!!item.badge && <NewBadge count={item.badge} />}
                </Link>
              );
            })}
            <div className="my-1 border-t border-gray-100" />
            <button onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-base text-gray-500 transition-colors active:bg-gray-100">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100"><LogOut className="w-5 h-5" /></span>
              {t('Log out')}
            </button>
          </nav>
        )}
      </header>
      {/* Tapping anywhere outside the menu closes it; the top bar stays above the dimming */}
      {user && menuOpen && <div className="md:hidden fixed inset-0 z-30 bg-black/40 animate-fade-in" aria-hidden onClick={() => setMenuOpen(false)} />}
    </>
  );
}
