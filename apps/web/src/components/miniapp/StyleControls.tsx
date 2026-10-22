import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { appFonts, fontWeights, shadows, stylePart, partStyle, textAligns, BLOCK_PART, rowGroup, rowPart, type AppBlock, type PartStyle } from '@hob/flow';
import ImageField from '../ImageField';
import Input from '../ui/Input';
import { APP_FONTS } from './partStyle';
import { hasPickableParts, partInfo, partsOf, rowGroupOf, type PartKind } from './parts';
import ApplyTo from './ApplyTo';
import { withFontOf, withLookOf, type ApplyScope } from './applyScope';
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

export function ColorField({ label, value, fallback, onValue }: { label: string; value?: string; fallback: string; onValue: (value: string | undefined) => void }) {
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

/**
 * The controls for one style. A picture only gets corners, border and shadow; text and buttons also get an icon;
 * a block or a box gets everything but the icon.
 */
export function StyleFields({ style = {}, onChange, kind }: { style?: PartStyle; onChange: (patch: Partial<PartStyle>) => void; kind: PartKind | 'block' | 'menu' | 'panel' }) {
  const { t } = useT();
  const picture = kind === 'picture';
  // The menu button (☰) has an icon and a box but no text
  const menu = kind === 'menu';
  const icon = kind === 'text' || kind === 'button' || menu;
  const box = kind === 'block';
  return (
    <div className="space-y-3">
      {menu && (
        <>
          <ColorField label={t('Icon colour')} value={style.color} fallback="#1f2937" onValue={(color) => onChange({ color })} />
          <ColorField label={t('Background')} value={style.bg} fallback="#ffffff" onValue={(bg) => onChange({ bg })} />
          <Slider label={t('Icon size')} value={style.iconSize} min={12} max={64} unit="px" onValue={(iconSize) => onChange({ iconSize })} />
        </>
      )}
      {!picture && !menu && <>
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
      </>}
      <Slider label={t('Corner radius')} value={style.radius} min={0} max={40} unit="px" onValue={(radius) => onChange({ radius })} />
      {!picture && kind !== 'panel' && <Slider label={t('Space inside')} value={style.pad} min={0} max={48} unit="px" onValue={(pad) => onChange({ pad })} />}
      <Slider label={t('Border')} value={style.borderWidth} min={0} max={8} unit="px" onValue={(borderWidth) => onChange({ borderWidth })} />
      {!!style.borderWidth && <ColorField label={t('Border colour')} value={style.borderColor} fallback="#000000" onValue={(borderColor) => onChange({ borderColor })} />}
      <Choice label={t('Shadow')} value={style.shadow} options={shadows.map((s) => [s, t(SHADOW_LABEL[s])])} onValue={(shadow) => onChange({ shadow })} />
      {icon && (
        <div className="space-y-3 border-t border-gray-100 pt-3">
          <p className="text-sm font-semibold text-hob-charcoal">{t('Icon')}</p>
          <Input label={t('Emoji')} value={style.emoji ?? ''} maxLength={8} onChange={(e) => onChange({ emoji: e.target.value || undefined })} />
          <ImageField label={t('Picture (instead of the emoji)')} value={style.imageUrl ?? ''} onValue={(v) => onChange({ imageUrl: v.trim() || undefined })} />
          {(style.emoji || style.imageUrl) && !menu && (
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
export default function StyleControls({
  block,
  onChange,
  onPart,
  onApply,
  selectedCount = 1,
}: {
  block: AppBlock;
  onChange: (block: AppBlock) => void;
  onPart?: (part: string) => void;
  /** Gives other blocks (all, the same kind, the selected ones) what this block's look has */
  onApply?: (scope: ApplyScope, change: (block: AppBlock) => AppBlock) => void;
  selectedCount?: number;
}) {
  const { t } = useT();
  const parts = hasPickableParts(block.type) ? partsOf(block.type) : [];
  const rows = rowGroupOf(block);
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
      {parts.length > 0 && onPart && (
        <Field label={t('Style one part: click it in the preview, or choose it here')}>
          <div className="flex flex-wrap gap-1.5">
            {parts.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => onPart(p.key)}
                className={`rounded-full border px-3 py-1 text-sm ${partStyle(block, p.key) ? 'border-hob-indigo text-hob-indigo' : 'border-gray-200 text-gray-600'} hover:border-hob-indigo`}
              >
                {t(p.label)}
              </button>
            ))}
          </div>
        </Field>
      )}
      {rows && onPart && (
        <Field label={t('Or style one thing in all rows at once')}>
          <div className="flex flex-wrap gap-1.5">
            {rows.parts.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => onPart(rowGroup(rows.array, p.key))}
                className={`rounded-full border px-3 py-1 text-sm ${partStyle(block, rowGroup(rows.array, p.key)) ? 'border-hob-indigo text-hob-indigo' : 'border-gray-200 text-gray-600'} hover:border-hob-indigo`}
              >
                {t(p.label)}
              </button>
            ))}
          </div>
        </Field>
      )}
      {block.type === 'button' && (
        <details open className="space-y-3">
          <summary className="cursor-pointer text-sm font-medium text-gray-700">{t('The button')}</summary>
          <StyleFields style={partStyle(block, 'button')} onChange={part('button')} kind="button" />
        </details>
      )}
      <details open={block.type !== 'button'} className="space-y-3">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">{t('The whole block')}</summary>
        <StyleFields style={partStyle(block, BLOCK_PART)} onChange={part(BLOCK_PART)} kind="block" />
        {onApply && partStyle(block, BLOCK_PART) && (
          <div className="space-y-2">
            <ApplyTo label={t('Give this look to other blocks')} selectedCount={selectedCount} onApply={(scope) => onApply(scope, withLookOf(partStyle(block, BLOCK_PART)))} />
            <ApplyTo label={t('Give only the font to other blocks')} selectedCount={selectedCount} onApply={(scope) => onApply(scope, withFontOf(partStyle(block, BLOCK_PART)))} />
          </div>
        )}
      </details>
    </div>
  );
}

/** Styling one part of a block (its title, a button, a picture, a row's text...): replaces the block's editor while it is open */
export function PartPanel({ block, part, onChange, onBack, onPart, extra }: { block: AppBlock; part: string; onChange: (block: AppBlock) => void; onBack: () => void; onPart: (part: string) => void; /** Settings that belong with this part but are not about its look (where a button goes) */ extra?: React.ReactNode }) {
  const { t } = useT();
  const info = partInfo(block, part);
  if (!info) return null;
  const row = info.row;
  const field = part.split('.').pop()!;
  const clear = () => onChange(stylePart({ ...block }, part, Object.fromEntries(Object.keys(partStyle(block, part) ?? {}).map((key) => [key, undefined]))));
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-hob-indigo">
        <ChevronLeft className="w-4 h-4" /> {t('Back to the block')}
      </button>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-bold text-hob-indigo">{t(info.label)}</h2>
          {row && <p className="text-xs text-gray-500">{row.index === undefined ? t('All rows') : `${t(row.noun)} ${row.index + 1}`}</p>}
        </div>
        {partStyle(block, part) && (
          <button type="button" className="text-xs text-gray-500 underline hover:text-hob-indigo" onClick={clear}>
            {t('Reset look')}
          </button>
        )}
      </div>
      {extra && <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">{extra}</div>}
      {row && (
        <div className={group} role="group" aria-label={t('Apply to')}>
          <button type="button" aria-pressed={row.index !== undefined} className={segment(row.index !== undefined)} onClick={() => onPart(rowPart(row.array, row.index ?? 0, field))}>
            {t('Just this one')}
          </button>
          <button type="button" aria-pressed={row.index === undefined} className={segment(row.index === undefined)} onClick={() => onPart(rowGroup(row.array, field))}>
            {t('All of them')}
          </button>
        </div>
      )}
      {row?.index !== undefined && partStyle(block, rowGroup(row.array, field)) && (
        <p className="text-xs text-gray-400">{t('The style for all of them applies underneath; what you set here wins.')}</p>
      )}
      <StyleFields style={partStyle(block, part)} onChange={(patch) => onChange(stylePart(block, part, patch))} kind={info.kind} />
    </div>
  );
}
