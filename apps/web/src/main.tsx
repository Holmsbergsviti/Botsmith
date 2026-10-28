import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { queryClient } from './lib/queryClient';
import { LanguageProvider } from './i18n';
import ErrorBoundary from './components/ErrorBoundary';
import { watchForErrors } from './lib/errorReports';
import './index.css';

watchForErrors();

// Visitor counts for Botsmith itself (sign-ups, where people drop off) when VITE_PLAUSIBLE_DOMAIN is set at
// build time. Plausible keeps no cookies and follows page changes on its own. Mini App pages aren't counted.
const plausibleDomain = import.meta.env.VITE_PLAUSIBLE_DOMAIN as string | undefined;
if (plausibleDomain && !window.location.pathname.startsWith('/app/')) {
  const script = document.createElement('script');
  script.defer = true;
  script.dataset.domain = plausibleDomain;
  script.src = (import.meta.env.VITE_PLAUSIBLE_SCRIPT as string | undefined) ?? 'https://plausible.io/js/script.js';
  document.head.appendChild(script);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <LanguageProvider>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </LanguageProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
