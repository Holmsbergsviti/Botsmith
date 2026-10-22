import { useEffect } from 'react';
import { authApi } from '../lib/api';
import { GUEST_KEY } from '../lib/guest';
import { queryClient } from '../lib/queryClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useT } from '../i18n';

// One move at a time, even if React runs the effect twice
let adopting = false;

/**
 * Renders nothing. When someone who built as a guest has signed up or in, brings their bots over to the account
 * they are signed in to now. If the plan has no room the guest's token stays, so a later sign-in can try again.
 * Two tabs may both try (a Telegram sign-in opens a new one): the second finds nothing left to move and stays quiet.
 */
export default function GuestAdopter() {
  const { user, doneAdopting } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const signedIn = !!user && !user.isGuest;

  useEffect(() => {
    if (!signedIn) return;
    const guestToken = localStorage.getItem(GUEST_KEY);
    if (!guestToken) return doneAdopting();
    if (adopting) return;
    adopting = true;
    authApi
      .adopt(guestToken)
      .then(() => {
        localStorage.removeItem(GUEST_KEY);
        void queryClient.invalidateQueries();
        toast(t('Your draft is in your account now.'), 'success');
      })
      .catch((err) => {
        const status = (err as { response?: { status?: number } })?.response?.status;
        const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
        // 409: no room on the plan, keep the token to try again and say so. Anything else: nothing is left to move
        // (another tab did it, or the draft is gone), so forget it without a message
        if (status === 409) {
          if (message) toast(message, 'error');
        } else {
          localStorage.removeItem(GUEST_KEY);
        }
      })
      .finally(() => {
        adopting = false;
        doneAdopting();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  return null;
}
