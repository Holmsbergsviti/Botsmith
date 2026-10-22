import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, type User } from '../lib/api';
import { queryClient } from '../lib/queryClient';
import { GUEST_KEY } from '../lib/guest';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  /** Start as a guest, so someone can build before signing up */
  startGuest: () => Promise<void>;
  /** A guest's bots are being moved to the account that just signed in; pages that load bots wait for it */
  adopting: boolean;
  doneAdopting: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('hob_token'));
  const [isLoading, setIsLoading] = useState(true);
  const [adopting, setAdopting] = useState(false);
  const doneAdopting = useCallback(() => setAdopting(false), []);

  const logout = useCallback(() => {
    localStorage.removeItem('hob_token');
    // The next person to sign in on this browser must not see this account's bots
    queryClient.clear();
    setToken(null);
    setUser(null);
  }, []);

  const login = useCallback((newToken: string, newUser: User) => {
    // A guest's token is kept in this browser (see startGuest). Signing up or in with it still there means the draft
    // follows the person: pages wait while it moves (see GuestAdopter). This does not depend on what this tab knows,
    // because a Telegram sign-in opens in a new tab.
    if (!newUser.isGuest && localStorage.getItem(GUEST_KEY)) setAdopting(true);
    localStorage.setItem('hob_token', newToken);
    queryClient.clear();
    setToken(newToken);
    setUser(newUser);
  }, []);

  const startGuest = useCallback(async () => {
    const res = await authApi.guest();
    localStorage.setItem(GUEST_KEY, res.data.token);
    login(res.data.token, res.data.user);
  }, [login]);

  // Signing in or out in another tab of this browser: follow it, so the tab the person came from carries on
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'hob_token') {
        queryClient.clear();
        setIsLoading(!!e.newValue);
        setToken(e.newValue);
        if (!e.newValue) setUser(null);
        else if (localStorage.getItem(GUEST_KEY)) setAdopting(true);
      } else if (e.key === GUEST_KEY && !e.newValue) {
        // The other tab finished moving the draft
        setAdopting(false);
        void queryClient.invalidateQueries();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    authApi
      .me()
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem('hob_token');
        setToken(null);
      })
      .finally(() => setIsLoading(false));
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, startGuest, adopting, doneAdopting }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
