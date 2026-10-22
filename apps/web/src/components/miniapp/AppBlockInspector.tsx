import React from 'react';
import ImageField from '../ImageField';
import { ArrowDown, ArrowUp, CalendarClock, ChevronLeft, ChevronRight, Copy, Play, Plus, Trash2 } from 'lucide-react';
import { ALL_PRODUCTS, GRID_COLUMNS, HOME_PAGE, isServiceSource, resolveBooking, sourceServices, MIN_HEIGHT_PX, MIN_SPAN, animDelays, animSpeeds, appFieldTypes, blockAnimations, blockHeightPx, blockHeights, blockSpan, blockStart, blockWidths, centeredStart, dropRowField, heightPresetPx, MAX_LIST_FIELDS, reindexRows, resizeBlock, widthSpans, type AppBlock, type BlockHeight, type BlockWidth, type SizePatch } from '@hob/flow';
import Input from '../ui/Input';
import StyleControls, { PartPanel } from './StyleControls';
import ApplyTo from './ApplyTo';
import { withAnimationOf, type ApplyScope } from './applyScope';
import { partInfo } from './parts';
import Textarea from '../ui/Textarea';
import RichTextarea from '../ui/RichTextarea';
import Button from '../ui/Button';
import SortableList from '../ui/SortableList';
import { APP_BLOCKS } from './appBlocks';
import ItemsEditor from './ItemsEditor';
import { useT } from '../../i18n';

interface Props {
  block: AppBlock;
  onChange: (block: AppBlock) => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
  /** The app's pages, for a button that goes to one of them */
  pages: { id: string; title: string }[];
  /** The part of the block being styled (clicked in the preview), and a way to open or leave one */
  part?: string | null;
  onPart?: (part: string | null) => void;
  /** Plays the block's animation in the preview */
  onPlay?: () => void;
  /** Gives other blocks (all, the same kind, the selected ones) a setting of this one; `selectedCount` is how many are selected */
  onApply?: (scope: ApplyScope, change: (block: AppBlock) => AppBlock) => void;
  selectedCount?: number;
  /** Move this block to another page, and copy it so it can be pasted (on this page, another page or another app) */
  onMoveToPage?: (pageId: string) => void;
  onCopy?: () => void;
  /** Every block of the app: a booking can take its services from a Price list or Feature list among them */
  blocks?: AppBlock[];
  /** For a Price list or Feature list: add a booking block that takes its services from this block */
  onBookFrom?: () => void;
}

const optionalUrl = (v: string) => v.trim() || undefined;
const selectClass =
  'w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white text-hob-charcoal outline-none focus:border-hob-indigo focus:ring-2 focus:ring-hob-indigo/20';

const FIELD_TYPE_LABEL: Record<string, string> = {
  text: 'Short text',
  longtext: 'Long text',
  number: 'Number',
  email: 'Email',
  phone: 'Phone',
};

// Russian letters in Latin, so a field labelled "Телефон" is saved as "telefon"
const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

const slug = (label: string) =>
  label
    .toLowerCase()
    .replace(/[а-яё]/g, (c) => CYRILLIC[c] ?? '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^(\d)/, '_$1')
    .slice(0, 32) || 'field';

/** Where a booking gets its services: its own list, the entries of a Price list or Feature list, or the products the app sells */
function ServicesSource({ block, blocks, onChange }: { block: Extract<AppBlock, { type: 'booking' }>; blocks: AppBlock[]; onChange: (block: AppBlock) => void }) {
  const { t } = useT();
  const sources = blocks.filter(isServiceSource);
  const products = blocks.filter((b): b is Extract<AppBlock, { type: 'product' }> => b.type === 'product');
  const resolved = resolveBooking(block, blocks);
  const linked = resolved !== block;
  const name = (source: (typeof sources)[number], i: number) => {
    const base = source.title || t(APP_BLOCKS[source.type].label);
    return sources.filter((s) => (s.title || t(APP_BLOCKS[s.type].label)) === base).length > 1 ? `${base} (${i + 1})` : base;
  };
  if (!sources.length && !products.length) {
    return <p className="rounded-xl bg-gray-50 p-2 text-xs text-gray-600">{t('Tip: add a Price list, a Feature list or a Product with your services, then choose it here, so you write them only once.')}</p>;
  }
  const fromProducts = block.servicesFrom === ALL_PRODUCTS || products.some((p) => p.id === block.servicesFrom);
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-hob-charcoal">
        {t('Services come from')}
        <select
          className={`${selectClass} mt-1`}
          value={block.servicesFrom ?? ''}
          onChange={(e) => {
            const pick = e.target.value || undefined;
            // The block's own list follows along, so it still shows something if the source is deleted later
            const own = sourceServices(pick, blocks, block.defaultMinutes);
            onChange({ ...block, servicesFrom: pick, services: own.length ? own : block.services });
          }}
        >
          <option value="">{t('My own list')}</option>
          {sources.map((source, i) => (
            <option key={source.id} value={source.id}>{name(source, i)}</option>
          ))}
          {products.length > 0 && (
            <optgroup label={t('Products you sell')}>
              <option value={ALL_PRODUCTS}>{t('All my products ({count})', { count: products.length })}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      {block.servicesFrom && !linked && <p className="text-xs text-amber-700">{t('That block is gone or has no entries, so the list below is used.')}</p>}
      {linked && (
        <>
          <ul className="space-y-1 rounded-xl border border-gray-200 bg-white p-2 text-xs text-gray-700">
            {resolved.services.map((service, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="truncate">{service.name}</span>
                <span className="shrink-0 text-gray-500">{[service.price, t('{n} min', { n: service.minutes })].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500">
            {fromProducts
              ? t('Change names and prices in the product. Write the length in its description, like "45 min" or "1 h 30 min". Booking does not take payment: the price is shown, and people can buy the product as usual.')
              : t('Change names, prices and lengths in that block. Write the length in the entry, like "45 min" or "1 h 30".')}
          </p>
          <Input
            label={t('Length when an entry has none')}
            type="number"
            min={5}
            max={480}
            step={5}
            hint={t('Minutes')}
            value={block.defaultMinutes ?? 30}
            onChange={(e) => onChange({ ...block, defaultMinutes: Math.min(480, Math.max(5, Math.round(Number(e.target.value)) || 5)) })}
          />
        </>
      )}
    </div>
  );
}

const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const STEPS = [10, 15, 20, 30, 45, 60, 90, 120];
const AHEAD = [7, 14, 30, 60, 90];
const offsetText = (minutes: number) => `UTC${minutes < 0 ? '−' : '+'}${Math.floor(Math.abs(minutes) / 60)}${Math.abs(minutes) % 60 ? `:${String(Math.abs(minutes) % 60).padStart(2, '0')}` : ''}`;

/** Whether a booking shows a button once someone has booked, and where it goes (a website or a page of the app) */
function AfterBookingLink({ block, onChange, pages }: { block: Extract<AppBlock, { type: 'booking' }>; onChange: (block: AppBlock) => void; pages: { id: string; title: string }[] }) {
  const { t } = useT();
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm font-medium text-hob-charcoal">
        <input
          type="checkbox"
          checked={!!block.afterLink}
          onChange={(e) => onChange({ ...block, afterLink: e.target.checked ? { label: t('Leave a comment'), action: 'link', url: 'https://example.com' } : undefined })}
        />
        {t('Show a button after booking')}
      </label>
      {block.afterLink && (
        <>
          <Input label={t('Button text')} value={block.afterLink.label} onChange={(e) => onChange({ ...block, afterLink: { ...block.afterLink!, label: e.target.value } })} />
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            {t('When pressed')}
            <select
              className={selectClass}
              value={block.afterLink.action}
              onChange={(e) => onChange({ ...block, afterLink: { ...block.afterLink!, action: e.target.value as 'link' | 'page' } })}
            >
              <option value="link">{t('Open a link')}</option>
              {pages.length > 1 && <option value="page">{t('Go to a page of the app')}</option>}
            </select>
          </label>
          {block.afterLink.action === 'page' ? (
            <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
              {t('Page')}
              <select className={selectClass} value={block.afterLink.page || HOME_PAGE} onChange={(e) => onChange({ ...block, afterLink: { ...block.afterLink!, page: e.target.value } })}>
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </label>
          ) : (
            <Input
              label={t('Link')}
              type="url"
              placeholder="https://… or https://t.me/…"
              value={block.afterLink.url ?? ''}
              hint={t('t.me links open inside Telegram')}
              onChange={(e) => onChange({ ...block, afterLink: { ...block.afterLink!, url: optionalUrl(e.target.value) } })}
            />
          )}
        </>
      )}
      <p className="text-xs text-gray-500">{t('The button appears after someone has booked. In the preview it shows under the form so you can style it.')}</p>
    </div>
  );
}

export default function AppBlockInspector({ block, onChange, onDelete, onMove, pages, part, onPart, onPlay, onApply, selectedCount = 1, onMoveToPage, onCopy, blocks = [], onBookFrom }: Props) {
  const { t, locale } = useT();
  const meta = APP_BLOCKS[block.type];
  // A booking whose services come from another block: that block's entries are used, and its own list is not edited here
  const linked = block.type === 'booking' && resolveBooking(block, blocks) !== block;
  // Form fields have no ids of their own (their name follows the label), so keep
  // stable ones here for drag-and-drop; the inspector remounts per block.
  // The look (colours, fonts, animation) has its own screen, opened from a button
  const [looking, setLooking] = React.useState(false);
  const fieldCount = block.type === 'form' ? block.fields.length : 0;
  const [fieldIds, setFieldIds] = React.useState<string[]>(() => Array.from({ length: fieldCount }, () => Math.random().toString(36).slice(2)));
  if (fieldIds.length < fieldCount) {
    setFieldIds((ids) => [...ids, ...Array.from({ length: fieldCount - ids.length }, () => Math.random().toString(36).slice(2))]);
  }
  const uniqueName = (name: string, index: number) => {
    if (block.type !== 'form') return name;
    const taken = new Set(block.fields.filter((_, j) => j !== index).map((f) => f.name));
    let candidate = name;
    for (let n = 2; taken.has(candidate); n++) candidate = `${name}_${n}`;
    return candidate;
  };

  if (looking && !(part && partInfo(block, part))) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setLooking(false)} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {t('Back to the block')}
        </button>
        <h2 className="font-serif text-lg font-bold text-hob-indigo">{t(meta.label)}</h2>
        <StyleControls block={block} onChange={onChange} onPart={onPart} onApply={onApply} selectedCount={selectedCount} />
        <AnimationControls block={block} onChange={onChange} onPlay={onPlay} onApply={onApply} selectedCount={selectedCount} />
      </div>
    );
  }

  if (part && partInfo(block, part)) {
    // The Book button and the button after it are where people look for "where does this go?"
    const link = block.type === 'booking' && (part === 'submit' || part === 'after') ? <AfterBookingLink block={block} onChange={onChange} pages={pages} /> : undefined;
    return <PartPanel block={block} part={part} onChange={onChange} onBack={() => onPart?.(null)} onPart={(next) => onPart?.(next)} extra={link} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-bold text-hob-indigo">{t(meta.label)}</h2>
          <p className="text-xs text-gray-500">{t(meta.hint)}</p>
        </div>
        <div className="flex gap-1">
          <button className="p-1.5 text-gray-400 hover:text-hob-indigo" title={t('Move up')} onClick={() => onMove(-1)}>
            <ArrowUp className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-hob-indigo" title={t('Move down')} onClick={() => onMove(1)}>
            <ArrowDown className="w-4 h-4" />
          </button>
          <Button variant="ghost" size="sm" onClick={onDelete} title={t('Delete block')}>
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {(pages.length > 1 && onMoveToPage) || onCopy || onBookFrom ? (
        <div className="flex flex-wrap items-center gap-2">
          {onBookFrom && (
            <Button size="sm" variant="secondary" onClick={onBookFrom} title={t('Adds a booking block that uses these entries as its services')}>
              <CalendarClock className="w-3.5 h-3.5" /> {t('Make a booking from this')}
            </Button>
          )}
          {onCopy && (
            <Button size="sm" variant="ghost" onClick={onCopy}>
              <Copy className="w-3.5 h-3.5" /> {t('Copy')}
            </Button>
          )}
          {pages.length > 1 && onMoveToPage && (
            <select aria-label={t('Move to page')} className={`${selectClass} !w-auto`} value="" onChange={(e) => e.target.value && onMoveToPage(e.target.value)}>
              <option value="">{t('Move to page…')}</option>
              {pages.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          )}
        </div>
      ) : null}

      {block.type === 'header' && (
        <>
          <Input label={t('Title')} value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
          <Input label={t('Subtitle')} value={block.subtitle ?? ''} onChange={(e) => onChange({ ...block, subtitle: e.target.value || undefined })} />
          <ImageField label={t('Round picture (optional)')} value={block.imageUrl ?? ''} onValue={(v) => onChange({ ...block, imageUrl: optionalUrl(v) })} />
        </>
      )}

      {block.type === 'text' && (
        <RichTextarea label={t('Text')} rows={6} value={block.text} onValue={(text) => onChange({ ...block, text })} />
      )}

      {block.type === 'image' && (
        <>
          <Input label={t('Picture link')} type="url" value={block.url} onChange={(e) => onChange({ ...block, url: e.target.value })} />
          <Input label={t('Caption (optional)')} value={block.caption ?? ''} onChange={(e) => onChange({ ...block, caption: e.target.value || undefined })} />
        </>
      )}

      {block.type === 'button' && (
        <>
          <Input label={t('Label')} value={block.label} onChange={(e) => onChange({ ...block, label: e.target.value })} />
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            {t('When pressed')}
            <select className={selectClass} value={block.action} onChange={(e) => onChange({ ...block, action: e.target.value as 'link' | 'close' | 'page' })}>
              <option value="link">{t('Open a link')}</option>
              {pages.length > 1 && <option value="page">{t('Go to a page of the app')}</option>}
              <option value="close">{t('Close the app (back to the chat)')}</option>
            </select>
          </label>
          {block.action === 'page' && (
            <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
              {t('Page')}
              <select className={selectClass} value={block.page || HOME_PAGE} onChange={(e) => onChange({ ...block, page: e.target.value })}>
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </label>
          )}
          {block.action === 'link' && (
            <Input
              label={t('Link')}
              type="url"
              placeholder="https://… or https://t.me/…"
              value={block.url ?? ''}
              hint={t('t.me links open inside Telegram')}
              onChange={(e) => onChange({ ...block, url: optionalUrl(e.target.value) })}
            />
          )}
        </>
      )}

      {block.type === 'product' && (
        <>
          <Input label={t('Name')} value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
          <Textarea
            label={t('Description')}
            rows={3}
            value={block.description ?? ''}
            onChange={(e) => onChange({ ...block, description: e.target.value || undefined })}
          />
          <ImageField label={t('Picture (optional)')} value={block.imageUrl ?? ''} onValue={(v) => onChange({ ...block, imageUrl: optionalUrl(v) })} />
          <Input
            label={t('Price in Telegram Stars')}
            type="number"
            min={1}
            value={block.price}
            onChange={(e) => onChange({ ...block, price: Math.max(1, Math.floor(Number(e.target.value) || 0)) })}
          />
          <p className="text-xs text-gray-500">{t('Payments show up under Submissions → Payments, and count toward Goal bars and the Leaderboard.')}</p>
        </>
      )}

      {block.type === 'form' && (
        <>
          {/* Field names are the keys answers are saved under, so keep them unique */}
          <Input
            label={t('Save into list')}
            value={block.formName}
            hint={t('Shown under Submissions')}
            onChange={(e) => onChange({ ...block, formName: e.target.value })}
          />
          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">{t('Fields')}</p>
            <SortableList
              className="space-y-2"
              items={block.fields.map((field, i) => ({ field, id: fieldIds[i]! }))}
              getId={(item) => item.id}
              onReorder={(items) => {
                const before = fieldIds;
                setFieldIds(items.map((item) => item.id));
                onChange(reindexRows({ ...block, fields: items.map((item) => item.field) }, 'fields', (from) => items.findIndex((item) => item.id === before[from])));
              }}
              renderItem={({ field }, i, handle) => {
                const set = (patch: Partial<typeof field>) =>
                  onChange({ ...block, fields: block.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
                return (
                  <div className="rounded-xl border border-gray-200 bg-white p-2 space-y-1.5">
                    <div className="flex gap-1 items-center">
                      {handle}
                      <Input aria-label={t('Field label')} value={field.label} onChange={(e) => set({ label: e.target.value, name: uniqueName(slug(e.target.value), i) })} />
                      <button
                        className="p-2 text-gray-400 hover:text-red-600 disabled:opacity-30"
                        title={t('Remove field')}
                        disabled={block.fields.length === 1}
                        onClick={() => {
                          setFieldIds((ids) => ids.filter((_, j) => j !== i));
                          onChange(reindexRows({ ...block, fields: block.fields.filter((_, j) => j !== i) }, 'fields', (from) => (from === i ? null : from > i ? from - 1 : from)));
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <select className={selectClass} value={field.type} onChange={(e) => set({ type: e.target.value as typeof field.type })}>
                      {appFieldTypes.map((type) => (
                        <option key={type} value={type}>{t(FIELD_TYPE_LABEL[type]!)}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1 text-xs text-gray-600 whitespace-nowrap">
                      <input type="checkbox" checked={!!field.required} onChange={(e) => set({ required: e.target.checked || undefined })} />
                      {t('Required')}
                    </label>
                  </div>
                </div>
              );
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                onChange({ ...block, fields: [...block.fields, { name: `field_${block.fields.length + 1}`, label: t('New field'), type: 'text' }] })
              }
            >
              <Plus className="w-3.5 h-3.5" /> {t('Field')}
            </Button>
          </div>
          <Input label={t('Button text')} value={block.submitLabel} onChange={(e) => onChange({ ...block, submitLabel: e.target.value })} />
          <Input
            label={t('Message after sending')}
            value={block.successText ?? ''}
            onChange={(e) => onChange({ ...block, successText: e.target.value || undefined })}
          />
        </>
      )}

      {block.type === 'progress' && (
        <>
          <Input label={t('Label')} value={block.label} onChange={(e) => onChange({ ...block, label: e.target.value })} />
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            {t('Count')}
            <select
              className={selectClass}
              value={block.source}
              onChange={(e) => onChange({ ...block, source: e.target.value as 'stars' | 'submissions' })}
            >
              <option value="stars">{t('Stars paid in this app')}</option>
              <option value="submissions">{t('Form submissions')}</option>
            </select>
          </label>
          {block.source === 'submissions' && (
            <Input
              label={t('Only this list (optional)')}
              value={block.formName ?? ''}
              hint={t('Leave empty to count every submission')}
              onChange={(e) => onChange({ ...block, formName: e.target.value || undefined })}
            />
          )}
          <Input
            label={t('Goal')}
            type="number"
            min={1}
            value={block.goal}
            onChange={(e) => onChange({ ...block, goal: Math.max(1, Number(e.target.value) || 1) })}
          />
        </>
      )}

      {block.type === 'leaderboard' && (
        <>
          <Input label={t('Title')} value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
          <Input
            label={t('How many people to show')}
            type="number"
            min={3}
            max={50}
            value={block.limit}
            onChange={(e) => onChange({ ...block, limit: Math.min(50, Math.max(3, Math.floor(Number(e.target.value) || 3))) })}
          />
          <p className="text-xs text-gray-500">{t('Ranks people by Stars paid in this app. Shows first names only.')}</p>
        </>
      )}

      {block.type === 'divider' && <p className="text-sm text-gray-500">{t('A thin line to separate sections.')}</p>}

      {(block.type === 'faq' || block.type === 'list' || block.type === 'reviews' || block.type === 'rows') && (
        <Input label={t('Title (optional)')} value={block.title ?? ''} onChange={(e) => onChange({ ...block, title: e.target.value || undefined })} />
      )}

      {block.type === 'faq' && (
        <ItemsEditor
          label={t('Questions')}
          items={block.items}
          fields={[
            { key: 'q', label: t('Question') },
            { key: 'a', label: t('Answer'), kind: 'longtext' },
          ]}
          onChange={(items, remap) => onChange(reindexRows({ ...block, items }, 'items', remap))}
          newItem={() => ({ q: t('New question?'), a: t('The answer.') })}
          addLabel={t('Question')}
          max={20}
        />
      )}

      {block.type === 'gallery' && (
        <ItemsEditor
          label={t('Pictures')}
          items={block.images}
          fields={[
            { key: 'url', label: t('Picture link'), kind: 'url', placeholder: 'https://… .jpg or .png' },
            { key: 'caption', label: t('Caption (optional)'), optional: true },
          ]}
          onChange={(images, remap) => onChange(reindexRows({ ...block, images }, 'images', remap))}
          newItem={(): (typeof block.images)[number] => ({ url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800' })}
          addLabel={t('Picture')}
          max={12}
        />
      )}

      {block.type === 'countdown' && (
        <>
          <Input label={t('Text above the clock')} value={block.label} onChange={(e) => onChange({ ...block, label: e.target.value })} />
          <Input
            label={t('Counts down to')}
            type="datetime-local"
            value={toLocalInput(new Date(block.until))}
            onChange={(e) => e.target.value && onChange({ ...block, until: new Date(e.target.value).toISOString() })}
          />
          <Input
            label={t('Shown when the time is up (optional)')}
            value={block.doneText ?? ''}
            onChange={(e) => onChange({ ...block, doneText: e.target.value || undefined })}
          />
        </>
      )}

      {block.type === 'mylist' && (
        <>
          <Input label={t('Title')} value={block.title ?? ''} onChange={(e) => onChange({ ...block, title: e.target.value || undefined })} />
          <Input
            label={t('List name')}
            value={block.list}
            maxLength={40}
            hint={t('Saved to each person’s own account. A list with the same name in your bot’s flow is the same list.')}
            onChange={(e) => onChange({ ...block, list: e.target.value })}
          />
          <Input label={t('Hint in the box (optional)')} value={block.placeholder ?? ''} onChange={(e) => onChange({ ...block, placeholder: e.target.value || undefined })} />
          <Input label={t('Shown when the list is empty (optional)')} value={block.emptyText ?? ''} onChange={(e) => onChange({ ...block, emptyText: e.target.value || undefined })} />
        </>
      )}

      {block.type === 'contact' && (
        <>
          <Input label={t('Phone')} type="tel" value={block.phone ?? ''} onChange={(e) => onChange({ ...block, phone: e.target.value || undefined })} />
          <Input label={t('Email')} type="email" value={block.email ?? ''} onChange={(e) => onChange({ ...block, email: e.target.value || undefined })} />
          <Input label={t('Address')} value={block.address ?? ''} onChange={(e) => onChange({ ...block, address: e.target.value || undefined })} />
          <Input
            label={t('Map link (optional)')}
            type="url"
            placeholder="https://maps.google.com/…"
            hint={t('Without one, the address opens in Google Maps')}
            value={block.mapUrl ?? ''}
            onChange={(e) => onChange({ ...block, mapUrl: optionalUrl(e.target.value) })}
          />
          <Textarea label={t('Opening hours')} rows={2} value={block.hours ?? ''} onChange={(e) => onChange({ ...block, hours: e.target.value || undefined })} />
          <p className="text-xs text-gray-500">{t("Leave out what you don't need. People tap a line to call, write or open the map.")}</p>
        </>
      )}

      {block.type === 'booking' && (
        <>
          <Input label={t('Title (optional)')} value={block.title ?? ''} onChange={(e) => onChange({ ...block, title: e.target.value || undefined })} />
          <Input label={t('Save bookings into list')} value={block.formName} hint={t('Shown under Submissions')} onChange={(e) => onChange({ ...block, formName: e.target.value })} />

          <ServicesSource block={block} blocks={blocks} onChange={onChange} />

          <div className={`space-y-2 ${linked ? 'hidden' : ''}`}>
            <p className="text-sm font-medium text-hob-charcoal">{t('Services')}</p>
            {block.services.map((service, i) => {
              const set = (patch: Partial<typeof service>) => onChange({ ...block, services: block.services.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
              return (
                <div key={i} className="rounded-xl border border-gray-200 bg-white p-2 space-y-1.5">
                  <div className="flex gap-1 items-center">
                    <Input aria-label={t('Service name')} placeholder={t('Service name')} value={service.name} onChange={(e) => set({ name: e.target.value })} />
                    <button
                      className="p-2 text-gray-400 hover:text-red-600 disabled:opacity-30"
                      title={t('Remove service')}
                      aria-label={t('Remove service')}
                      disabled={block.services.length === 1}
                      onClick={() => onChange({ ...block, services: block.services.filter((_, j) => j !== i) })}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <Input label={t('Price')} placeholder={t('Price, e.g. 20 €')} value={service.price ?? ''} onChange={(e) => set({ price: e.target.value || undefined })} />
                    <Input
                      label={t('Minutes')}
                      type="number"
                      min={5}
                      max={480}
                      step={5}
                      value={service.minutes}
                      onChange={(e) => set({ minutes: Math.min(480, Math.max(5, Math.round(Number(e.target.value)) || 5)) })}
                    />
                  </div>
                </div>
              );
            })}
            <Button size="sm" variant="secondary" disabled={block.services.length >= 12} onClick={() => onChange({ ...block, services: [...block.services, { name: t('New service'), minutes: 30 }] })}>
              <Plus className="w-4 h-4" /> {t('Add a service')}
            </Button>
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-medium text-hob-charcoal">{t('Open on')}</p>
            <div className="flex gap-1" role="group" aria-label={t('Open on')}>
              {WEEK.map((day) => {
                const on = block.days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    // At least one day stays on
                    disabled={on && block.days.length === 1}
                    onClick={() => onChange({ ...block, days: on ? block.days.filter((d) => d !== day) : [...block.days, day].sort((a, b) => WEEK.indexOf(a) - WEEK.indexOf(b)) })}
                    className={`flex-1 rounded-lg px-1 py-1.5 text-xs font-medium ${on ? 'bg-hob-indigo text-white' : 'border border-gray-200 bg-white text-gray-600'}`}
                  >
                    {new Date(Date.UTC(2026, 9, 19 + ((day + 6) % 7))).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' })}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex gap-2">
            <Input label={t('Opens')} type="time" value={block.opens} onChange={(e) => e.target.value && onChange({ ...block, opens: e.target.value })} />
            <Input label={t('Closes')} type="time" value={block.closes} onChange={(e) => e.target.value && onChange({ ...block, closes: e.target.value })} />
          </div>
          {block.opens >= block.closes && <p className="text-xs text-red-600">{t('It must open before it closes.')}</p>}
          <div className="flex gap-2">
            <label className="block flex-1 text-sm font-medium text-hob-charcoal">
              {t('A time every')}
              <select className={`${selectClass} mt-1`} value={block.stepMinutes ?? 30} onChange={(e) => onChange({ ...block, stepMinutes: Number(e.target.value) })}>
                {STEPS.map((n) => (
                  <option key={n} value={n}>{t('{n} min', { n })}</option>
                ))}
              </select>
            </label>
            <label className="block flex-1 text-sm font-medium text-hob-charcoal">
              {t('People can book')}
              <select className={`${selectClass} mt-1`} value={block.daysAhead} onChange={(e) => onChange({ ...block, daysAhead: Number(e.target.value) })}>
                {[...new Set([...AHEAD, block.daysAhead])].sort((a, b) => a - b).map((n) => (
                  <option key={n} value={n}>{t('{n} days ahead', { n })}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="rounded-xl bg-gray-50 p-2 text-xs text-gray-600 space-y-1.5">
            <p>{t('Times are on your clock: {zone}.', { zone: offsetText(block.utcOffset) })}</p>
            <button type="button" className="font-medium text-hob-indigo" onClick={() => onChange({ ...block, utcOffset: Math.round(-new Date().getTimezoneOffset()) })}>
              {t("Use this computer's time zone")}
            </button>
          </div>
          <label className="flex items-center gap-2 text-sm text-hob-charcoal">
            <input type="checkbox" checked={!!block.askPhone} onChange={(e) => onChange({ ...block, askPhone: e.target.checked || undefined })} />
            {t('Ask for a phone number')}
          </label>
          <Input label={t('Button text')} value={block.submitLabel ?? ''} placeholder={t('Book')} onChange={(e) => onChange({ ...block, submitLabel: e.target.value || undefined })} />
          <Textarea label={t('Message after booking (optional)')} rows={2} value={block.successText ?? ''} onChange={(e) => onChange({ ...block, successText: e.target.value || undefined })} />
          <div className="border-t border-gray-100 pt-3">
            <AfterBookingLink block={block} onChange={onChange} pages={pages} />
          </div>
          <p className="text-xs text-gray-500">{t('A booked time is taken for as long as the service lasts. Bookings arrive in Submissions, and you get a message here.')}</p>
        </>
      )}

      {block.type === 'video' && (
        <>
          <Input
            label={t('Video link')}
            type="url"
            placeholder="https://www.youtube.com/watch?v=…"
            hint={t('YouTube, Vimeo, or a direct .mp4 link')}
            value={block.url}
            onChange={(e) => onChange({ ...block, url: e.target.value })}
          />
          <Input label={t('Caption (optional)')} value={block.caption ?? ''} onChange={(e) => onChange({ ...block, caption: e.target.value || undefined })} />
        </>
      )}

      {block.type === 'list' && (
        <>
          <ListFieldsEditor block={block} onChange={onChange} />
          <ItemsEditor
            label={t('Points')}
            items={block.items}
            fields={[
              { key: 'emoji', label: t('Emoji'), placeholder: t('Emoji, e.g. ⚡'), optional: true },
              { key: 'title', label: t('Title') },
              { key: 'text', label: t('Details (optional)'), optional: true },
              // The extra fields: their values sit under the field's key, and an empty one is not kept
              ...(block.fields ?? []).map((f) => ({
                key: 'values' as const,
                id: f.key,
                label: f.label,
                optional: true,
                read: (item: (typeof block.items)[number]) => item.values?.[f.key] ?? '',
                write: (item: (typeof block.items)[number], raw: string) => {
                  const values = { ...item.values, [f.key]: raw };
                  if (!raw.trim()) delete values[f.key];
                  return { values: Object.keys(values).length ? values : undefined };
                },
              })),
            ]}
            onChange={(items, remap) => onChange(reindexRows({ ...block, items }, 'items', remap))}
            newItem={(): (typeof block.items)[number] => ({ emoji: '✅', title: t('Another point') })}
            addLabel={t('Point')}
            max={20}
          />
        </>
      )}

      {block.type === 'reviews' && (
        <ItemsEditor
          label={t('Reviews')}
          items={block.items}
          fields={[
            { key: 'name', label: t('Name') },
            { key: 'text', label: t('What they said'), kind: 'longtext' },
            { key: 'rating', label: t('Rating'), kind: 'rating' },
          ]}
          onChange={(items, remap) => onChange(reindexRows({ ...block, items }, 'items', remap))}
          newItem={() => ({ name: t('Customer'), text: t('Great service!'), rating: 5 })}
          addLabel={t('Review')}
          max={12}
        />
      )}

      {block.type === 'rows' && (
        <>
        <ListFieldsEditor block={block} onChange={onChange} />
        <ItemsEditor
          label={t('Rows')}
          items={block.rows}
          fields={[
            { key: 'label', label: t('Left, e.g. Haircut or Monday') },
            { key: 'value', label: t('Right, e.g. 25 € or 9:00–18:00') },
            // The extra fields: their values sit under the field's key, and an empty one is not kept
            ...(block.fields ?? []).map((f) => ({
              key: 'values' as const,
              id: f.key,
              label: f.label,
              optional: true,
              read: (row: (typeof block.rows)[number]) => row.values?.[f.key] ?? '',
              write: (row: (typeof block.rows)[number], raw: string) => {
                const values = { ...row.values, [f.key]: raw };
                if (!raw.trim()) delete values[f.key];
                return { values: Object.keys(values).length ? values : undefined };
              },
            })),
          ]}
          onChange={(rows, remap) => onChange(reindexRows({ ...block, rows }, 'rows', remap))}
          newItem={(): (typeof block.rows)[number] => ({ label: t('Item'), value: '10 €' })}
          addLabel={t('Row')}
          max={30}
        />
        </>
      )}
      <SizeControls block={block} onChange={onChange} />
      {/* Colours, fonts and the like are a step away, so the panel is about what the block says and where it sits */}
      <button
        type="button"
        onClick={() => setLooking(true)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-left text-sm hover:border-hob-indigo"
      >
        <span>
          <span className="block font-medium text-hob-charcoal">{t('Change the look')}</span>
          <span className="block text-xs text-gray-500">{t('Colours, fonts, corners and animation')}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
      </button>
    </div>
  );
}

const FIELD_SUGGESTIONS = ['Price', 'Duration', 'Specification', 'Notes'];
// A price list is a name and a price already, so what it is likely to want next is a description
const ROW_FIELD_SUGGESTIONS = ['Description', 'Duration', 'Notes'];

/** The extra fields of a list or price list (a price, a duration, a short description...): every point or row gets a box for each */
function ListFieldsEditor({ block, onChange }: { block: Extract<AppBlock, { type: 'list' | 'rows' }>; onChange: (block: AppBlock) => void }) {
  const { t } = useT();
  const fields = block.fields ?? [];
  const isRows = block.type === 'rows';
  const suggestions = isRows ? ROW_FIELD_SUGGESTIONS : FIELD_SUGGESTIONS;
  const setFields = (next: typeof fields) => onChange({ ...block, fields: next.length ? next : undefined });
  const add = () => {
    // The first key not in use, so a removed field's key is free again (its values are dropped with it)
    let n = 1;
    while (fields.some((f) => f.key === `f${n}`)) n++;
    const unused = suggestions.find((label) => !fields.some((f) => f.label === t(label))) ?? 'Field';
    setFields([...fields, { key: `f${n}`, label: t(unused) }]);
  };
  const remove = (key: string) => {
    const withoutValue = <E extends { values?: Record<string, string> }>(entry: E): E => {
      if (!entry.values || !(key in entry.values)) return entry;
      const { [key]: _gone, ...rest } = entry.values;
      return { ...entry, values: Object.keys(rest).length ? rest : undefined };
    };
    const left = fields.filter((f) => f.key !== key);
    const next = block.type === 'rows' ? { ...block, rows: block.rows.map(withoutValue) } : { ...block, items: block.items.map(withoutValue) };
    onChange(dropRowField({ ...next, fields: left.length ? left : undefined }, block.type === 'rows' ? 'rows' : 'items', key));
  };
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-hob-charcoal">{t('Extra fields')}</p>
      <p className="text-xs text-gray-500">
        {isRows ? t('Add a box to every row, for example a short description or a duration. It shows under the name.') : t('Add a box to every point, for example a price, a duration or a specification.')}
      </p>
      {fields.map((f) => (
        <div key={f.key} className="flex items-center gap-1">
          {/* An empty name is not allowed: it is ignored while typing and put back when the box is left */}
          <Input
            aria-label={t('Field name')}
            defaultValue={f.label}
            maxLength={30}
            onChange={(e) => e.target.value.trim() && setFields(fields.map((x) => (x.key === f.key ? { ...x, label: e.target.value } : x)))}
            onBlur={(e) => {
              if (!e.target.value.trim()) e.target.value = f.label;
            }}
          />
          <button type="button" className="p-2 text-gray-400 hover:text-red-600" title={t('Remove field')} aria-label={t('Remove field')} onClick={() => remove(f.key)}>
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
      {fields.length < MAX_LIST_FIELDS && (
        <Button size="sm" variant="ghost" onClick={add}>
          <Plus className="w-3.5 h-3.5" /> {t('Field')}
        </Button>
      )}
    </div>
  );
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}


const ANIMATION_LABEL: Record<(typeof blockAnimations)[number], string> = {
  fade: 'Fade in',
  up: 'Slide up',
  down: 'Slide down',
  left: 'Slide in from the left',
  right: 'Slide in from the right',
  zoom: 'Zoom in',
  pulse: 'Pulse (keeps drawing the eye)',
};
const SPEED_LABEL = { fast: 'Fast', normal: 'Normal', slow: 'Slow' } as const;
const DELAY_LABEL = { none: 'None', short: 'Short', long: 'Long' } as const;

/** How the block shows up when someone scrolls to it. Edit view keeps blocks still; Try it plays them. */
export function AnimationControls({
  block,
  onChange,
  onPlay,
  onApply,
  selectedCount = 1,
}: {
  block: AppBlock;
  onChange: (block: AppBlock) => void;
  onPlay?: () => void;
  onApply?: (scope: ApplyScope, change: (block: AppBlock) => AppBlock) => void;
  selectedCount?: number;
}) {
  const { t } = useT();
  // Whatever is changed, show the result: the block plays its animation in the preview
  const change = (next: AppBlock) => {
    onChange(next);
    if (next.anim) onPlay?.();
  };
  const segment = (active: boolean) =>
    `flex-1 px-2 py-1.5 text-sm rounded-lg ${active ? 'bg-hob-indigo text-white' : 'text-gray-600 hover:text-hob-indigo'}`;
  const speed = block.animSpeed ?? 'normal';
  const delay = block.animDelay ?? 'none';
  return (
    <div className="space-y-3 border-t border-gray-100 pt-4">
      <p className="text-sm font-semibold text-hob-charcoal">{t('Animation')}</p>
      <select
        aria-label={t('Animation')}
        className={selectClass}
        value={block.anim ?? ''}
        onChange={(e) => change({ ...block, anim: (e.target.value || undefined) as AppBlock['anim'] })}
      >
        <option value="">{t('None')}</option>
        {blockAnimations.map((a) => (
          <option key={a} value={a}>{t(ANIMATION_LABEL[a])}</option>
        ))}
      </select>
      {block.anim && block.anim !== 'pulse' && (
        <>
          <div>
            <p className="mb-1 text-xs text-gray-500">{t('Speed')}</p>
            <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Speed')}>
              {animSpeeds.map((s) => (
                <button key={s} type="button" aria-pressed={speed === s} className={segment(speed === s)} onClick={() => change({ ...block, animSpeed: s === 'normal' ? undefined : s })}>
                  {t(SPEED_LABEL[s])}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs text-gray-500">{t('Wait before it starts')}</p>
            <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Wait before it starts')}>
              {(['none', ...animDelays] as const).map((d) => (
                <button key={d} type="button" aria-pressed={delay === d} className={segment(delay === d)} onClick={() => change({ ...block, animDelay: d === 'none' ? undefined : d })}>
                  {t(DELAY_LABEL[d])}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {block.anim && (
        <Button size="sm" variant="ghost" onClick={() => onPlay?.()}>
          <Play className="w-3.5 h-3.5" /> {t('Play again')}
        </Button>
      )}
      {onApply && block.anim && <ApplyTo label={t('Give this animation to other blocks')} selectedCount={selectedCount} onApply={(scope) => onApply(scope, withAnimationOf(block))} />}
    </div>
  );
}

const WIDTH_LABEL: Record<BlockWidth, string> = { full: 'Full', twothirds: '⅔', half: '½', third: '⅓' };
const HEIGHT_LABEL: Record<BlockHeight | 'auto', string> = { auto: 'Auto', small: 'S', medium: 'M', large: 'L' };
const percent = (columns: number) => Math.round((columns / GRID_COLUMNS) * 100);
const columns = (percentage: number) => Math.round((percentage / 100) * GRID_COLUMNS);

/** Width (how much of the row), position and height of any block, to the exact size. Blocks narrower than a row sit side by side. */
function SizeControls({ block, onChange }: { block: AppBlock; onChange: (block: AppBlock) => void }) {
  const { t } = useT();
  const span = blockSpan(block);
  const px = blockHeightPx(block);
  const start = blockStart(block);
  const resize = (patch: SizePatch) => onChange(resizeBlock(block, patch));
  const setWidth = (cols: number) => resize({ w: cols, x: start });
  const place = (x: number | undefined) => resize({ x });
  const segment = (active: boolean) =>
    `flex-1 px-2 py-1.5 text-sm rounded-lg ${active ? 'bg-hob-indigo text-white' : 'text-gray-600 hover:text-hob-indigo'}`;
  const range = 'w-full accent-hob-indigo';
  return (
    <div className="space-y-3 border-t border-gray-100 pt-4">
      <p className="text-sm font-semibold text-hob-charcoal">{t('Size')}</p>
      <div>
        <p className="mb-1 text-xs text-gray-500">{t('Width. Narrow blocks sit side by side.')}</p>
        <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Width')}>
          {blockWidths.map((w) => (
            <button key={w} type="button" aria-pressed={span === widthSpans[w]} className={segment(span === widthSpans[w])} onClick={() => setWidth(widthSpans[w])}>
              {w === 'full' ? t('Full') : WIDTH_LABEL[w]}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-3">
          <input type="range" className={range} aria-label={t('Width')} min={percent(MIN_SPAN)} max={100} value={percent(span)} onChange={(e) => setWidth(columns(Number(e.target.value)))} />
          <span className="w-12 shrink-0 text-right text-sm tabular-nums text-gray-600">{percent(span)}%</span>
        </div>
      </div>
      {span < GRID_COLUMNS && (
        <div>
          <p className="mb-1 text-xs text-gray-500">{t('Position in the row. Auto follows the block before it.')}</p>
          <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Position')}>
            <button type="button" aria-label={t('Move left')} title={t('Move left')} className={`${segment(false)} flex-none px-2`} onClick={() => place(Math.max((start ?? 1) - 3, 1))}>
              <ChevronLeft className="mx-auto w-4 h-4" />
            </button>
            {([['auto', undefined], ['left', 1], ['center', centeredStart(span)], ['right', GRID_COLUMNS - span + 1]] as const).map(([key, x]) => (
              <button key={key} type="button" aria-pressed={start === x} className={segment(start === x)} onClick={() => place(x)}>
                {key === 'auto' ? t('Auto') : key === 'left' ? t('Left') : key === 'center' ? t('Center') : t('Right')}
              </button>
            ))}
            <button type="button" aria-label={t('Move right')} title={t('Move right')} className={`${segment(false)} flex-none px-2`} onClick={() => place(Math.min((start ?? 1) + 3, GRID_COLUMNS - span + 1))}>
              <ChevronRight className="mx-auto w-4 h-4" />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <input
              type="range"
              className={range}
              aria-label={t('Position')}
              min={0}
              max={GRID_COLUMNS - span}
              value={(start ?? 1) - 1}
              onChange={(e) => place(Number(e.target.value) + 1)}
            />
            <span className="w-12 shrink-0 text-right text-sm tabular-nums text-gray-600">{start === undefined ? t('Auto') : `${percent(start - 1)}%`}</span>
          </div>
        </div>
      )}
      <div>
        <p className="mb-1 text-xs text-gray-500">{t('Height. Pictures and videos are cropped to fit.')}</p>
        <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5" role="group" aria-label={t('Height')}>
          {(['auto', ...blockHeights] as const).map((h) => {
            const value = h === 'auto' ? undefined : heightPresetPx(block, h);
            return (
              <button key={h} type="button" aria-pressed={px === value} className={segment(px === value)} onClick={() => resize({ h: value })}>
                {h === 'auto' ? t('Auto') : HEIGHT_LABEL[h]}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-3">
          <input
            type="range"
            className={range}
            aria-label={t('Height')}
            min={MIN_HEIGHT_PX}
            max={600}
            value={Math.min(px ?? MIN_HEIGHT_PX, 600)}
            onChange={(e) => resize({ h: Number(e.target.value) })}
          />
          <span className="w-12 shrink-0 text-right text-sm tabular-nums text-gray-600">{px === undefined ? t('Auto') : `${px} px`}</span>
        </div>
        <p className="mt-1 text-xs text-gray-400">{t('A block is never shorter than its content.')}</p>
      </div>
      <p className="text-xs text-gray-400">{t('You can also drag the blue handles on the selected block in the preview.')}</p>
    </div>
  );
}
