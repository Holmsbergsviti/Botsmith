import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import { LEGAL, PRIVACY, TERMS } from '../content/legal';
import { PRIVACY_RU, TERMS_RU } from '../content/legal.ru';
import { useT } from '../i18n';

const PAGES = {
  terms: { sections: { en: TERMS, ru: TERMS_RU }, other: '/privacy' },
  privacy: { sections: { en: PRIVACY, ru: PRIVACY_RU }, other: '/terms' },
};

export default function LegalPage({ page }: { page: keyof typeof PAGES }) {
  const { t, lang, locale } = useT();
  const { other } = PAGES[page];
  const sections = PAGES[page].sections[lang];
  const terms = t('Terms of service');
  const privacy = t('Privacy policy');
  const [title, otherLabel] = page === 'terms' ? [terms, privacy] : [privacy, terms];
  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-hob-indigo mb-2">{title}</h1>
        <p className="text-sm text-gray-500 mb-8">
          {t('Last updated {date}', {
            date: new Date(`${LEGAL.updated}T12:00:00`).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' }),
          })}
          {' · '}
          <Link to={other} className="text-hob-indigo underline">
            {otherLabel}
          </Link>
        </p>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-8 space-y-7">
          {sections.map((section, i) => (
            <section key={section.heading}>
              <h2 className="font-serif text-xl font-bold text-hob-indigo mb-2">
                {i + 1}. {section.heading}
              </h2>
              <div className="space-y-2 text-sm leading-relaxed text-gray-700">
                {section.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
