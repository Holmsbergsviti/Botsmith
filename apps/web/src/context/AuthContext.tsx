import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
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

  // The signed-in account as `login` last saw it, to tell a guest who is signing up from a normal sign-in
  const current = useRef<User | null>(null);
  current.current = user;

  const login = useCallback((newToken: string, newUser: User) => {
    // A guest signing up or in: remember the guest's token so what they built can follow them (see GuestAdopter)
    const before = localStorage.getItem('hob_token');
    if (before && before !== newToken && current.current?.isGuest && !newUser.isGuest) {
      localStorage.setItem(GUEST_KEY, before);
      setAdopting(true);
    }
    localStorage.setItem('hob_token', newToken);
    queryClient.clear();
    setToken(newToken);
    setUser(newUser);
  }, []);

  const startGuest = useCallback(async () => {
    const res = await authApi.guest();
    login(res.data.token, res.data.user);
  }, [login]);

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
