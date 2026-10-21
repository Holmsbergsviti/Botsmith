import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConfirm } from '../context/ConfirmContext';
import { useT } from '../i18n';

/**
 * While `dirty`, asks before the person leaves a screen that holds changes nobody has saved:
 * closing or reloading the tab gets the browser's own warning, and clicking a link inside
 * Botsmith (the logo, Back, the menu) gets our "Leave without saving?" box.
 */
export function useUnsavedGuard(dirty: boolean) {
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { t } = useT();

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || link.target === '_blank' || link.origin !== window.location.origin) return;
      if (link.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      const to = link.pathname + link.search + link.hash;
      void confirm({
        title: t('Leave without saving?'),
        message: t('You have changes that are not saved. If you leave now, they are lost. Save draft keeps them for later.'),
        confirmLabel: t('Leave and lose changes'),
        danger: true,
      }).then((ok) => ok && navigate(to));
    };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty, confirm, navigate, t]);
}
