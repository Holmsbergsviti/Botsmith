import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { reportError } from '../lib/errorReports';
import { useT } from '../i18n';

function CrashScreen() {
  const { t } = useT();
  return (
    <div className="min-h-screen bg-hob-cream flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 max-w-md text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-hob-gold mx-auto" />
        <h1 className="font-serif text-2xl font-bold text-hob-indigo">{t('Something went wrong')}</h1>
        <p className="text-gray-500">{t('This page hit an error. Your saved work is safe. Reload to carry on.')}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center justify-center rounded-xl bg-hob-indigo text-white font-semibold px-5 py-2.5 hover:opacity-90"
        >
          {t('Reload the page')}
        </button>
      </div>
    </div>
  );
}

/** Shows a way back instead of a blank page when a screen crashes, and reports the crash. */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    reportError(error, 'Page crashed', { componentStack: info.componentStack?.slice(0, 2000) });
  }

  render() {
    return this.state.failed ? <CrashScreen /> : this.props.children;
  }
}
