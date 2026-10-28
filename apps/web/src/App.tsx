import React, { Suspense, lazy } from 'react';
import { ConfirmProvider } from './context/ConfirmContext';
import { Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import GuestAdopter from './components/GuestAdopter';
import ProtectedRoute from './components/layout/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
// Every other screen loads on demand, so a first visit downloads only what it shows
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const WelcomePage = lazy(() => import('./pages/WelcomePage'));
const NewBotPage = lazy(() => import('./pages/NewBotPage'));
const BotEditorPage = lazy(() => import('./pages/BotEditorPage'));
const CommandFormPage = lazy(() => import('./pages/CommandFormPage'));
const SubmissionsPage = lazy(() => import('./pages/SubmissionsPage'));
const InboxPage = lazy(() => import('./pages/InboxPage'));
const ChannelsPage = lazy(() => import('./pages/ChannelsPage'));
const GroupsPage = lazy(() => import('./pages/GroupsPage'));
const GrowthPage = lazy(() => import('./pages/GrowthPage'));
const AiPage = lazy(() => import('./pages/AiPage'));
const MembersPage = lazy(() => import('./pages/MembersPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const InlinePage = lazy(() => import('./pages/InlinePage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const WhatsNewPage = lazy(() => import('./pages/WhatsNewPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const TelegramEntryPage = lazy(() => import('./pages/TelegramEntryPage'));
const TelegramLoginPage = lazy(() => import('./pages/TelegramLoginPage'));
const BroadcastsPage = lazy(() => import('./pages/BroadcastsPage'));
const TemplatesPage = lazy(() => import('./pages/TemplatesPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// The canvas library is large, so the builder loads on demand
const FlowEditorPage = lazy(() => import('./pages/FlowEditorPage'));
const AppBuilderPage = lazy(() => import('./pages/AppBuilderPage'));
// The page Telegram opens as a bot's Mini App; public, no dashboard login
const MiniAppPage = lazy(() => import('./pages/MiniAppPage'));

/** Fades the new page in when the address changes, instead of snapping to it. */
function Page({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="animate-fade-in">
      {children}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>
        <Page>
        <GuestAdopter />
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          {/* Open to everyone: a visitor starts building as a guest and signs up when they publish */}
          <Route path="/welcome" element={<WelcomePage />} />
          <Route
            path="/bots/new"
            element={
              <ProtectedRoute member>
                <NewBotPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id"
            element={
              <ProtectedRoute>
                <BotEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/flow"
            element={
              <ProtectedRoute>
                <Suspense fallback={null}>
                  <FlowEditorPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/app"
            element={
              <ProtectedRoute>
                <Suspense fallback={null}>
                  <AppBuilderPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/:botId"
            element={
              <Suspense fallback={null}>
                <MiniAppPage />
              </Suspense>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute member>
                <AccountPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/inline"
            element={
              <ProtectedRoute>
                <InlinePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/analytics"
            element={
              <ProtectedRoute>
                <AnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/members"
            element={
              <ProtectedRoute>
                <MembersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/ai"
            element={
              <ProtectedRoute>
                <AiPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/growth"
            element={
              <ProtectedRoute>
                <GrowthPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/groups"
            element={
              <ProtectedRoute>
                <GroupsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/channels"
            element={
              <ProtectedRoute>
                <ChannelsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/inbox"
            element={
              <ProtectedRoute>
                <InboxPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/broadcasts"
            element={
              <ProtectedRoute>
                <BroadcastsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/submissions"
            element={
              <ProtectedRoute>
                <SubmissionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/commands/new"
            element={
              <ProtectedRoute>
                <CommandFormPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/:id/commands/:cid/edit"
            element={
              <ProtectedRoute>
                <CommandFormPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/templates"
            element={<TemplatesPage />}
          />
          <Route path="/whats-new" element={<WhatsNewPage />} />
          <Route path="/terms" element={<LegalPage page="terms" />} />
          <Route path="/privacy" element={<LegalPage page="privacy" />} />
          <Route path="/tg" element={<TelegramEntryPage />} />
          <Route path="/tg-login" element={<TelegramLoginPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>
        </Page>
        </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
