import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, LogOut, LayoutDashboard, BookTemplate, Plus, UserCircle, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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

          {user ? (
            // On phones (and inside Telegram) the menu shows icons only; labels stay as tooltips
            <nav className="flex items-center gap-3 md:gap-4">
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
    </header>
  );
}
