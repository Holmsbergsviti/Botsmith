import React from 'react';
import { appFonts, fontWeights, shadows, stylePart, partStyle, textAligns, BLOCK_PART, type AppBlock, type PartStyle } from '@hob/flow';
import ImageField from '../ImageField';
import Input from '../ui/Input';
import { APP_FONTS } from './partStyle';
import { useT } from '../../i18n';

// The "Look" part of the block inspector: colours, text, box, border, shadow and an icon, for the block itself
// or for one part of it (a button). Everything left alone keeps the app's own look.

const WEIGHT_LABEL: Record<(typeof fontWeights)[number], string> = { normal: 'Normal', medium: 'Medium', bold: 'Bold' };
const ALIGN_LABEL: Record<(typeof textAligns)[number], string> = { left: 'Left', center: 'Center', right: 'Right' };
const SHADOW_LABEL: Record<(typeof shadows)[number], string> = { soft: 'Soft', medium: 'Medium', strong: 'Strong' };

const segment = (active: boolean) => `flex-1 px-2 py-1.5 text-sm rounded-lg ${active ? 'bg-hob-indigo text-white' : 'text-gray-600 hover:text-hob-indigo'}`;
const group = 'flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs text-gray-500">{label}</p>
      {children}
    </div>
  );
}

function ColorField({ label, value, fallback, onValue }: { label: string; value?: string; fallback: string; onValue: (value: string | undefined) => void }) {
  const { t } = useT();
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={label} value={value ?? fallback} onChange={(e) => onValue(e.target.value)} className="w-10 h-10 rounded-lg border border-gray-200" />
        <span className="text-sm text-gray-500">{value ?? t('Default')}</span>
        {value && (
          <button type="button" className="ml-auto text-xs text-gray-500 underline hover:text-hob-indigo" onClick={() => onValue(undefined)}>
            {t('Reset')}
          </button>
        )}
      </div>
    </Field>
  );
}

function Slider({ label, value, min, max, unit, onValue }: { label: string; value?: number; min: number; max: number; unit: string; onValue: (value: number | undefined) => void }) {
  const { t } = useT();
  return (
    <Field label={label}>
      <div className="flex items-center gap-3">
        <input type="range" aria-label={label} className="w-full accent-hob-indigo" min={min} max={max} value={value ?? min} onChange={(e) => onValue(Number(e.target.value))} />
        <span className="w-14 shrink-0 text-right text-sm tabular-nums text-gray-600">{value === undefined ? t('Auto') : `${value} ${unit}`}</span>
        {value !== undefined && (
          <button type="button" className="text-xs text-gray-500 underline hover:text-hob-indigo" onClick={() => onValue(undefined)}>
            {t('Reset')}
          </button>
        )}
      </div>
    </Field>
  );
}

/** Pick one of several, or none (click the chosen one again to clear it) */
function Choice<V extends string>({ label, value, options, onValue }: { label: string; value?: V; options: [V, string][]; onValue: (value: V | undefined) => void }) {
  return (
    <Field label={label}>
      <div className={group} role="group" aria-label={label}>
        {options.map(([key, text]) => (
          <button key={key} type="button" aria-pressed={value === key} className={segment(value === key)} onClick={() => onValue(value === key ? undefined : key)}>
            {text}
          </button>
        ))}
      </div>
    </Field>
  );
}

/** The controls for one style. `icon` adds the emoji / picture part (for buttons). */
export function StyleFields({ style = {}, onChange, icon, box }: { style?: PartStyle; onChange: (patch: Partial<PartStyle>) => void; icon?: boolean; box?: boolean }) {
  const { t } = useT();
  return (
    <div className="space-y-3">
      <ColorField label={t('Text colour')} value={style.color} fallback="#1f2937" onValue={(color) => onChange({ color })} />
      <ColorField label={t('Background')} value={style.bg} fallback="#ffffff" onValue={(bg) => onChange({ bg, ...(bg && box && style.pad === undefined ? { pad: 12 } : null) })} />
      <Slider label={t('Text size')} value={style.size} min={10} max={64} unit="px" onValue={(size) => onChange({ size })} />
      <Choice label={t('Weight')} value={style.weight} options={fontWeights.map((w) => [w, t(WEIGHT_LABEL[w])])} onValue={(weight) => onChange({ weight })} />
      <Field label={t('Style')}>
        <div className={group}>
          <button type="button" aria-pressed={!!style.italic} className={`${segment(!!style.italic)} italic`} onClick={() => onChange({ italic: style.italic ? undefined : true })}>
            {t('Italic')}
          </button>
        </div>
      </Field>
      <Choice label={t('Align')} value={style.align} options={textAligns.map((a) => [a, t(ALIGN_LABEL[a])])} onValue={(align) => onChange({ align })} />
      <Field label={t('Font')}>
        <select
          aria-label={t('Font')}
          value={style.font ?? ''}
          onChange={(e) => onChange({ font: (e.target.value || undefined) as PartStyle['font'] })}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">{t('Default')}</option>
          {appFonts.map((f) => (
            <option key={f} value={f}>
              {t(APP_FONTS[f].label)}
            </option>
          ))}
        </select>
      </Field>
      <Slider label={t('Corner radius')} value={style.radius} min={0} max={40} unit="px" onValue={(radius) => onChange({ radius })} />
      <Slider label={t('Space inside')} value={style.pad} min={0} max={48} unit="px" onValue={(pad) => onChange({ pad })} />
      <Slider label={t('Border')} value={style.borderWidth} min={0} max={8} unit="px" onValue={(borderWidth) => onChange({ borderWidth })} />
      {!!style.borderWidth && <ColorField label={t('Border colour')} value={style.borderColor} fallback="#000000" onValue={(borderColor) => onChange({ borderColor })} />}
      <Choice label={t('Shadow')} value={style.shadow} options={shadows.map((s) => [s, t(SHADOW_LABEL[s])])} onValue={(shadow) => onChange({ shadow })} />
      {icon && (
        <div className="space-y-3 border-t border-gray-100 pt-3">
          <p className="text-sm font-semibold text-hob-charcoal">{t('Icon')}</p>
          <Input label={t('Emoji')} value={style.emoji ?? ''} maxLength={8} onChange={(e) => onChange({ emoji: e.target.value || undefined })} />
          <ImageField label={t('Picture (instead of the emoji)')} value={style.imageUrl ?? ''} onValue={(v) => onChange({ imageUrl: v.trim() || undefined })} />
          {(style.emoji || style.imageUrl) && (
            <>
              <Slider label={t('Icon size')} value={style.iconSize} min={12} max={64} unit="px" onValue={(iconSize) => onChange({ iconSize })} />
              <Choice label={t('Icon side')} value={style.iconSide} options={[['left', t('Left')], ['right', t('Right')]]} onValue={(iconSide) => onChange({ iconSide })} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** The "Look" section of a block: the whole block's box and text, plus a button's own look */
export default function StyleControls({ block, onChange }: { block: AppBlock; onChange: (block: AppBlock) => void }) {
  const { t } = useT();
  const styled = Object.keys(block.styles ?? {}).length > 0;
  const part = (key: string) => (patch: Partial<PartStyle>) => onChange(stylePart(block, key, patch));
  return (
    <div className="space-y-4 border-t border-gray-100 pt-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-hob-charcoal">{t('Look')}</p>
        {styled && (
          <button type="button" className="text-xs text-gray-500 underline hover:text-hob-indigo" onClick={() => onChange({ ...block, styles: undefined })}>
            {t('Reset look')}
          </button>
        )}
      </div>
      {block.type === 'button' && (
        <details open className="space-y-3">
          <summary className="cursor-pointer text-sm font-medium text-gray-700">{t('The button')}</summary>
          <StyleFields style={partStyle(block, 'button')} onChange={part('button')} icon />
        </details>
      )}
      <details open={block.type !== 'button'} className="space-y-3">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">{t('The whole block')}</summary>
        <StyleFields style={partStyle(block, BLOCK_PART)} onChange={part(BLOCK_PART)} box />
      </details>
    </div>
  );
}
