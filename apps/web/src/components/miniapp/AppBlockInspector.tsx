import React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { appFieldTypes, type AppBlock } from '@hob/flow';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import Button from '../ui/Button';
import SortableList from '../ui/SortableList';
import { APP_BLOCKS } from './appBlocks';

interface Props {
  block: AppBlock;
  onChange: (block: AppBlock) => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
}

const selectClass =
  'w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white text-hob-charcoal outline-none focus:border-hob-indigo focus:ring-2 focus:ring-hob-indigo/20';

const FIELD_TYPE_LABEL: Record<string, string> = {
  text: 'Short text',
  longtext: 'Long text',
  number: 'Number',
  email: 'Email',
  phone: 'Phone',
};

const slug = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^(\d)/, '_$1')
    .slice(0, 32) || 'field';

export default function AppBlockInspector({ block, onChange, onDelete, onMove }: Props) {
  const meta = APP_BLOCKS[block.type];
  const optionalUrl = (v: string) => v.trim() || undefined;
  // Form fields have no ids of their own (their name follows the label), so keep
  // stable ones here for drag-and-drop; the inspector remounts per block.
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-bold text-hob-indigo">{meta.label}</h2>
          <p className="text-xs text-gray-500">{meta.hint}</p>
        </div>
        <div className="flex gap-1">
          <button className="p-1.5 text-gray-400 hover:text-hob-indigo" title="Move up" onClick={() => onMove(-1)}>
            <ArrowUp className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-hob-indigo" title="Move down" onClick={() => onMove(1)}>
            <ArrowDown className="w-4 h-4" />
          </button>
          <Button variant="ghost" size="sm" onClick={onDelete} title="Delete block">
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {block.type === 'header' && (
        <>
          <Input label="Title" value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
          <Input label="Subtitle" value={block.subtitle ?? ''} onChange={(e) => onChange({ ...block, subtitle: e.target.value || undefined })} />
          <Input
            label="Round picture (optional)"
            type="url"
            placeholder="https://…"
            value={block.imageUrl ?? ''}
            onChange={(e) => onChange({ ...block, imageUrl: optionalUrl(e.target.value) })}
          />
        </>
      )}

      {block.type === 'text' && (
        <Textarea label="Text" rows={6} value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} />
      )}

      {block.type === 'image' && (
        <>
          <Input label="Picture link" type="url" value={block.url} onChange={(e) => onChange({ ...block, url: e.target.value })} />
          <Input label="Caption (optional)" value={block.caption ?? ''} onChange={(e) => onChange({ ...block, caption: e.target.value || undefined })} />
        </>
      )}

      {block.type === 'button' && (
        <>
          <Input label="Label" value={block.label} onChange={(e) => onChange({ ...block, label: e.target.value })} />
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            When pressed
            <select className={selectClass} value={block.action} onChange={(e) => onChange({ ...block, action: e.target.value as 'link' | 'close' })}>
              <option value="link">Open a link</option>
              <option value="close">Close the app (back to the chat)</option>
            </select>
          </label>
          {block.action === 'link' && (
            <Input
              label="Link"
              type="url"
              placeholder="https://… or https://t.me/…"
              value={block.url ?? ''}
              hint="t.me links open inside Telegram"
              onChange={(e) => onChange({ ...block, url: optionalUrl(e.target.value) })}
            />
          )}
        </>
      )}

      {block.type === 'product' && (
        <>
          <Input label="Name" value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
          <Textarea
            label="Description"
            rows={3}
            value={block.description ?? ''}
            onChange={(e) => onChange({ ...block, description: e.target.value || undefined })}
          />
          <Input
            label="Picture (optional)"
            type="url"
            value={block.imageUrl ?? ''}
            onChange={(e) => onChange({ ...block, imageUrl: optionalUrl(e.target.value) })}
          />
          <Input
            label="Price in Telegram Stars"
            type="number"
            min={1}
            value={block.price}
            onChange={(e) => onChange({ ...block, price: Math.max(1, Math.floor(Number(e.target.value) || 0)) })}
          />
          <p className="text-xs text-gray-500">Payments show up under Submissions → Payments, and count toward Goal bars and the Leaderboard.</p>
        </>
      )}

      {block.type === 'form' && (
        <>
          {/* Field names are the keys answers are saved under, so keep them unique */}
          <Input
            label="Save into list"
            value={block.formName}
            hint="Shown under Submissions"
            onChange={(e) => onChange({ ...block, formName: e.target.value })}
          />
          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">Fields</p>
            <SortableList
              className="space-y-2"
              items={block.fields.map((field, i) => ({ field, id: fieldIds[i]! }))}
              getId={(item) => item.id}
              onReorder={(items) => {
                setFieldIds(items.map((item) => item.id));
                onChange({ ...block, fields: items.map((item) => item.field) });
              }}
              renderItem={({ field }, i, handle) => {
                const set = (patch: Partial<typeof field>) =>
                  onChange({ ...block, fields: block.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
                return (
                  <div className="rounded-xl border border-gray-200 bg-white p-2 space-y-1.5">
                    <div className="flex gap-1 items-center">
                      {handle}
                      <Input aria-label="Field label" value={field.label} onChange={(e) => set({ label: e.target.value, name: uniqueName(slug(e.target.value), i) })} />
                      <button
                        className="p-2 text-gray-400 hover:text-red-600 disabled:opacity-30"
                        title="Remove field"
                        disabled={block.fields.length === 1}
                        onClick={() => {
                          setFieldIds((ids) => ids.filter((_, j) => j !== i));
                          onChange({ ...block, fields: block.fields.filter((_, j) => j !== i) });
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <select className={selectClass} value={field.type} onChange={(e) => set({ type: e.target.value as typeof field.type })}>
                      {appFieldTypes.map((t) => (
                        <option key={t} value={t}>{FIELD_TYPE_LABEL[t]}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1 text-xs text-gray-600 whitespace-nowrap">
                      <input type="checkbox" checked={!!field.required} onChange={(e) => set({ required: e.target.checked || undefined })} />
                      Required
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
                onChange({ ...block, fields: [...block.fields, { name: `field_${block.fields.length + 1}`, label: 'New field', type: 'text' }] })
              }
            >
              <Plus className="w-3.5 h-3.5" /> Field
            </Button>
          </div>
          <Input label="Button text" value={block.submitLabel} onChange={(e) => onChange({ ...block, submitLabel: e.target.value })} />
          <Input
            label="Message after sending"
            value={block.successText ?? ''}
            onChange={(e) => onChange({ ...block, successText: e.target.value || undefined })}
          />
        </>
      )}

      {block.type === 'progress' && (
        <>
          <Input label="Label" value={block.label} onChange={(e) => onChange({ ...block, label: e.target.value })} />
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            Count
            <select
              className={selectClass}
              value={block.source}
              onChange={(e) => onChange({ ...block, source: e.target.value as 'stars' | 'submissions' })}
            >
              <option value="stars">Stars paid in this app</option>
              <option value="submissions">Form submissions</option>
            </select>
          </label>
          {block.source === 'submissions' && (
            <Input
              label="Only this list (optional)"
              value={block.formName ?? ''}
              hint="Leave empty to count every submission"
              onChange={(e) => onChange({ ...block, formName: e.target.value || undefined })}
            />
          )}
          <Input
            label="Goal"
            type="number"
            min={1}
            value={block.goal}
            onChange={(e) => onChange({ ...block, goal: Math.max(1, Number(e.target.value) || 1) })}
          />
        </>
      )}

      {block.type === 'leaderboard' && (
        <>
          <Input label="Title" value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
          <Input
            label="How many people to show"
            type="number"
            min={3}
            max={50}
            value={block.limit}
            onChange={(e) => onChange({ ...block, limit: Math.min(50, Math.max(3, Math.floor(Number(e.target.value) || 3))) })}
          />
          <p className="text-xs text-gray-500">Ranks people by Stars paid in this app. Shows first names only.</p>
        </>
      )}

      {block.type === 'divider' && <p className="text-sm text-gray-500">A thin line to separate sections.</p>}
    </div>
  );
}
