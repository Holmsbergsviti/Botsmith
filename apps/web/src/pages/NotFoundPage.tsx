import React from 'react';
import { Link } from 'react-router-dom';
import { Bot, Home } from 'lucide-react';
import Button from '../components/ui/Button';
import { useT } from '../i18n';

export default function NotFoundPage() {
  const { t } = useT();
  return (
    <div className="min-h-screen bg-hob-cream flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <div className="inline-flex items-center justify-center bg-hob-indigo/10 text-hob-indigo p-5 rounded-2xl mb-6">
          <Bot className="w-14 h-14" />
        </div>
        <h1 className="font-serif text-6xl font-bold text-hob-indigo mb-4">404</h1>
        <p className="font-serif text-2xl text-hob-charcoal mb-3">{t('Page not found')}</p>
        <p className="text-gray-500 mb-8">
          {t("This bot couldn't find the page you were looking for. It might have been moved or deleted.")}
        </p>
        <Link to="/">
          <Button variant="primary" size="lg">
            <Home className="w-5 h-5" /> {t('Back to home')}
          </Button>
        </Link>
      </div>
    </div>
  );
}
