import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/** `member`: also needs a real account; a guest (someone building before signing up) is sent to sign up first */
export default function ProtectedRoute({ children, member = false }: { children: React.ReactNode; member?: boolean }) {
  const { user, isLoading, adopting } = useAuth();
  const location = useLocation();

  // Right after signing up from a guest draft: wait until the draft's bots are in the account, so they are found
  if (isLoading || adopting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-hob-cream">
        <div className="w-8 h-8 border-4 border-hob-indigo border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (member && user.isGuest) {
    return <Navigate to="/register" state={{ next: location.pathname + location.search }} replace />;
  }

  return <>{children}</>;
}
