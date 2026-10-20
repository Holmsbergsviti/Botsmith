import React from 'react';
import { Link } from 'react-router-dom';
import { useT } from '../../i18n';

/** Compact logo for full-screen editors, linking back to the home page. */
export default function HomeLogo() {
  const { t } = useT();
  return (
    <Link to="/" title={t('Botsmith home')} className="shrink-0">
      <img src="/favicon.svg" alt="Botsmith" className="w-7 h-7" />
    </Link>
  );
}
