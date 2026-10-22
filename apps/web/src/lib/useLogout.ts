import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { loadTelegramSdk } from './telegramSdk';

/**
 * Logs out and goes to the right front door: inside Telegram (the Botsmith bot's Mini App)
 * that is the "Choose how to continue" screen, in a browser it is the home page.
 */
export function useLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return useCallback(async () => {
    const sdk = await loadTelegramSdk();
    logout();
    navigate(sdk?.initData ? '/tg' : '/', { replace: true });
  }, [logout, navigate]);
}
