import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bot, LogOut, LayoutDashboard, BookTemplate, Plus, UserCircle, Sparkles, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Phones: the links live in a menu that drops down from the top bar
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="bg-hob-indigo text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 font-serif font-bold text-xl" title="Home">
            <Bot className="w-7 h-7 text-hob-gold" />
            <span>Botsmith</span>
          </Link>

          {user && (
            <div className="flex md:hidden items-center gap-2">
              <Link
                to="/bots/new"
                className="flex items-center gap-1 bg-hob-gold text-hob-charcoal text-sm font-semibold px-3 py-2 rounded-lg"
              >
                <Plus className="w-4 h-4" /> New bot
              </Link>
              <button
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
                className="p-2 -mr-2 rounded-lg hover:bg-white/10"
              >
                {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          )}
          {user ? (
            <nav className="hidden md:flex items-center gap-4">
              <Link
                to="/dashboard"
                title="Dashboard"
                className="flex items-center gap-1.5 text-sm hover:text-hob-gold transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden md:inline">Dashboard</span>
              </Link>
              <Link
                to="/templates"
                title="Templates"
                className="flex items-center gap-1.5 text-sm hover:text-hob-gold transition-colors"
              >
                <BookTemplate className="w-4 h-4" />
                <span className="hidden md:inline">Templates</span>
              </Link>
              <Link
                to="/whats-new"
                title="What's new"
                className="flex items-center gap-1.5 text-sm hover:text-hob-gold transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span className="hidden md:inline">What's new</span>
              </Link>
              <Link
                to="/bots/new"
                title="New bot"
                className="flex items-center gap-1.5 bg-hob-gold text-hob-charcoal text-sm font-semibold px-3 py-1.5 rounded-lg hover:bg-yellow-400 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden md:inline">New Bot</span>
              </Link>
              <Link
                to="/account"
                className="flex items-center gap-1.5 text-sm hover:text-hob-gold transition-colors"
                title={user.email ?? user.telegramName ?? undefined}
              >
                <UserCircle className="w-4 h-4" />
                <span className="hidden md:inline">Account</span>
              </Link>
              <button
                onClick={handleLogout}
                title="Log out"
                className="flex items-center gap-1.5 text-sm text-white/70 hover:text-white transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden md:inline">Logout</span>
              </button>
            </nav>
          ) : (
            <nav className="flex items-center gap-3">
              <Link to="/whats-new" className="hidden sm:inline text-sm hover:text-hob-gold transition-colors">
                What's new
              </Link>
              <Link to="/login" className="text-sm hover:text-hob-gold transition-colors">
                Log in
              </Link>
              <Link
                to="/register"
                className="bg-hob-gold text-hob-charcoal text-sm font-semibold px-4 py-2 rounded-lg hover:bg-yellow-400 transition-colors"
              >
                Get started
              </Link>
            </nav>
          )}
        </div>
      </div>
      {user && menuOpen && (
        <nav className="md:hidden border-t border-white/10 px-2 pb-3" aria-label="Menu">
          {[
            { to: '/dashboard', label: 'Your bots', icon: <LayoutDashboard className="w-5 h-5" /> },
            { to: '/templates', label: 'Templates', icon: <BookTemplate className="w-5 h-5" /> },
            { to: '/whats-new', label: "What's new", icon: <Sparkles className="w-5 h-5" /> },
            { to: '/account', label: 'Account', icon: <UserCircle className="w-5 h-5" /> },
          ].map((item) => (
            <Link key={item.to} to={item.to} className="flex items-center gap-3 px-3 py-3 rounded-lg text-base hover:bg-white/10">
              <span className="text-hob-gold">{item.icon}</span>
              {item.label}
            </Link>
          ))}
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-base text-white/70 hover:bg-white/10">
            <LogOut className="w-5 h-5" /> Log out
          </button>
        </nav>
      )}
    </header>
  );
}
