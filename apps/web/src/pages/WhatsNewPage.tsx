import React from 'react';
import Navbar from '../components/layout/Navbar';
import BackButton from '../components/BackButton';
import { CHANGELOG } from '../content/changelog';
import { cn } from '../lib/utils';
import { useT } from '../i18n';

const TAG_STYLE: Record<string, string> = {
  New: 'bg-emerald-50 text-emerald-700',
  Improved: 'bg-sky-50 text-sky-700',
  Fixed: 'bg-amber-50 text-amber-700',
};

export default function WhatsNewPage() {
  const { t, locale } = useT();
  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <BackButton />
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-hob-indigo mb-2">{t("What's new")}</h1>
        <p className="text-gray-500 mb-10">{t('Recent changes to Botsmith, newest first.')}</p>
        <ol className="relative border-l-2 border-hob-indigo/10 ml-2 space-y-8">
          {CHANGELOG.map((entry, i) => (
            <li key={i} className="ml-6">
              <span className="absolute -left-[7px] mt-1.5 w-3 h-3 rounded-full bg-hob-gold border-2 border-white" />
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <time className="text-xs text-gray-400">
                  {new Date(`${entry.date}T12:00:00`).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' })}
                </time>
                <span className={cn('text-[11px] font-semibold rounded-full px-2 py-0.5', TAG_STYLE[entry.tag])}>{t(entry.tag)}</span>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h2 className="font-serif text-xl font-bold text-hob-indigo mb-2">{t(entry.title)}</h2>
                <ul className="list-disc pl-5 space-y-1 text-sm text-gray-600">
                  {entry.items.map((item) => (
                    <li key={item}>{t(item)}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
