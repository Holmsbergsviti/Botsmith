import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/layout/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import NewBotPage from './pages/NewBotPage';
import BotEditorPage from './pages/BotEditorPage';
import CommandFormPage from './pages/CommandFormPage';
import SubmissionsPage from './pages/SubmissionsPage';
import TemplatesPage from './pages/TemplatesPage';
import NotFoundPage from './pages/NotFoundPage';

// The canvas library is large, so the builder loads on demand
const FlowEditorPage = lazy(() => import('./pages/FlowEditorPage'));

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bots/new"
            element={
              <ProtectedRoute>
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
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </ToastProvider>
    </AuthProvider>
  );
}
