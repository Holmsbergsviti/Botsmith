import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import { LEGAL, PRIVACY, TERMS } from '../content/legal';

const PAGES = {
  terms: { title: 'Terms of service', sections: TERMS, other: { to: '/privacy', label: 'Privacy policy' } },
  privacy: { title: 'Privacy policy', sections: PRIVACY, other: { to: '/terms', label: 'Terms of service' } },
};

export default function LegalPage({ page }: { page: keyof typeof PAGES }) {
  const { title, sections, other } = PAGES[page];
  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-hob-indigo mb-2">{title}</h1>
        <p className="text-sm text-gray-500 mb-8">
          Last updated{' '}
          {new Date(`${LEGAL.updated}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
          {' · '}
          <Link to={other.to} className="text-hob-indigo underline">
            {other.label}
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
