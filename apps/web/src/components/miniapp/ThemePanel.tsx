import React from 'react';
import { appCorners, appFonts, type AppTheme, type MiniApp } from '@hob/flow';
import { useT } from '../../i18n';
import { APP_FONTS } from './partStyle';
import { ColorField } from './StyleControls';
import { THEME_PRESETS, currentPreset, themeCss } from './themes';

interface Props {
  app: MiniApp;
  onChange: (patch: Partial<MiniApp>) => void;
}

const CORNER_LABEL = { sharp: 'Square', soft: 'Soft', round: 'Round' } as const;

const segment = (active: boolean) =>
  `flex-1 px-2 py-1.5 text-sm rounded-lg ${active ? 'bg-hob-indigo text-white' : 'text-gray-600 hover:text-hob-indigo'}`;

/** The look of the whole app: pick a ready-made theme, then change any colour, the font or the corners */
export default function ThemePanel({ app, onChange }: Props) {
  const { t } = useT();
  const active = currentPreset(app);
  const theme: AppTheme = app.theme ?? {};
  // Changing one value; a theme with nothing left in it is dropped, so the app goes back to Telegram's own colours
  const set = (patch: Partial<AppTheme>) => {
    const next = Object.fromEntries(Object.entries({ ...theme, ...patch }).filter(([, v]) => v !== undefined)) as AppTheme;
    onChange({ theme: Object.keys(next).length ? next : undefined });
  };

  return (
    <div className="space-y-3 border-t border-gray-100 pt-4">
      <div>
        <p className="text-sm font-semibold text-hob-charcoal">{t('Theme')}</p>
        <p className="text-xs text-gray-500">{t('Colours, font and corners for the whole app. Changes you make to a block still win.')}</p>
      </div>

      <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('Theme')}>
        {THEME_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={active?.id === preset.id}
            onClick={() => onChange({ accent: preset.accent, theme: preset.theme })}
            className={`overflow-hidden rounded-xl border text-left ${active?.id === preset.id ? 'border-hob-indigo ring-2 ring-hob-indigo/30' : 'border-gray-200 hover:border-hob-indigo/50'}`}
          >
            {/* A little page in that theme: a title, a card and a button */}
            <span
              className="block space-y-1.5 p-2"
              style={{ ...themeCss(preset.theme), background: 'var(--tg-theme-bg-color, #ffffff)', color: 'var(--tg-theme-text-color, #1f2937)' }}
            >
              <span className="block text-sm font-bold leading-tight">Aa</span>
              <span className="block h-4 rounded" style={{ background: 'var(--tg-theme-secondary-bg-color, #f3f4f6)' }} />
              <span className="block h-4 rounded-md" style={{ background: preset.accent }} />
            </span>
            <span className="block bg-white px-2 py-1.5 text-xs font-medium text-hob-charcoal">{t(preset.name)}</span>
          </button>
        ))}
      </div>

      <details className="rounded-xl border border-gray-200 bg-white p-2">
        <summary className="cursor-pointer text-sm font-medium text-hob-charcoal">{t('Fine-tune the theme')}</summary>
        <div className="mt-3 space-y-3">
          <ColorField label={t('Page colour')} value={theme.bg} fallback="#ffffff" onValue={(bg) => set({ bg })} />
          <ColorField label={t('Text colour')} value={theme.text} fallback="#1f2937" onValue={(text) => set({ text })} />
          <ColorField label={t('Card colour')} value={theme.card} fallback="#f3f4f6" onValue={(card) => set({ card })} />
          <ColorField label={t('Hint colour')} value={theme.hint} fallback="#6b7280" onValue={(hint) => set({ hint })} />
          <label className="block text-sm font-medium text-hob-charcoal">
            {t('Font')}
            <select
              aria-label={t('Font')}
              value={theme.font ?? ''}
              onChange={(e) => set({ font: (e.target.value || undefined) as AppTheme['font'] })}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">{t('Default')}</option>
              {appFonts.map((f) => (
                <option key={f} value={f}>
                  {t(APP_FONTS[f].label)}
                </option>
              ))}
            </select>
          </label>
          <div>
            <p className="mb-1 text-sm font-medium text-hob-charcoal">{t('Corners')}</p>
            <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Corners')}>
              {appCorners.map((corners) => {
                const on = (theme.corners ?? 'soft') === corners;
                return (
                  <button key={corners} type="button" aria-pressed={on} className={segment(on)} onClick={() => set({ corners: corners === 'soft' ? undefined : corners })}>
                    {t(CORNER_LABEL[corners])}
                  </button>
                );
              })}
            </div>
          </div>
          {app.theme && (
            <button type="button" className="text-xs text-gray-500 underline hover:text-hob-indigo" onClick={() => onChange({ theme: undefined })}>
              {t("Use Telegram's own colours again")}
            </button>
          )}
        </div>
      </details>
    </div>
  );
}
