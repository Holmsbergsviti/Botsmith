import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import Button from '../ui/Button';
import SortableList from '../ui/SortableList';
import type { RowRemap } from '@hob/flow';
import { useT } from '../../i18n';

/** One editable property of a list item. */
export interface ItemField<T> {
  key: keyof T & string;
  label: string;
  kind?: 'text' | 'longtext' | 'url' | 'rating';
  placeholder?: string;
  optional?: boolean;
  /** For a field that is not a plain property of the item (a list's extra fields): how to read and change it */
  id?: string;
  read?: (item: T) => string;
  write?: (item: T, value: string) => Partial<T>;
}

/**
 * Edits a list of small items (FAQ entries, pictures, reviews, price rows...):
 * drag to reorder, remove, and add up to `max`. Items have no ids of their own, so
 * stable ones are kept here for drag-and-drop; the inspector remounts per block.
 */
export default function ItemsEditor<T extends object>({
  label,
  items,
  fields,
  onChange,
  newItem,
  addLabel,
  max,
}: {
  label: string;
  items: T[];
  fields: ItemField<T>[];
  /** `remap` says where each row went, so anything tied to a row's place (its style) can follow it */
  onChange: (items: T[], remap?: RowRemap) => void;
  newItem: () => T;
  addLabel: string;
  max: number;
}) {
  const { t } = useT();
  const [ids, setIds] = React.useState<string[]>(() => items.map(() => Math.random().toString(36).slice(2)));
  if (ids.length < items.length) setIds((prev) => [...prev, ...items.slice(prev.length).map(() => Math.random().toString(36).slice(2))]);
  const keyed = items.map((item, i) => ({ id: ids[i] ?? String(i), item }));

  const set = (index: number, patch: Partial<T>) => onChange(items.map((it, j) => (j === index ? { ...it, ...patch } : it)));
  const value = (raw: string, field: ItemField<T>) => (field.optional && !raw.trim() ? undefined : raw);
  const change = (index: number, field: ItemField<T>, raw: string) =>
    field.write ? onChange(items.map((it, j) => (j === index ? { ...it, ...field.write!(it, raw) } : it))) : set(index, { [field.key]: value(raw, field) } as Partial<T>);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-hob-charcoal">{label}</p>
      <SortableList
        className="space-y-2"
        items={keyed}
        getId={(k) => k.id}
        onReorder={(next) => {
          setIds(next.map((k) => k.id));
          onChange(next.map((k) => k.item), (from) => next.findIndex((k) => k.id === keyed[from]?.id));
        }}
        renderItem={({ item }, i, handle) => (
          <div className="rounded-xl border border-gray-200 bg-white p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              {handle}
              <button
                type="button"
                className="p-1.5 text-gray-400 hover:text-red-600 disabled:opacity-30"
                title={t('Remove')}
                disabled={items.length <= 1}
                onClick={() => {
                  setIds((prev) => prev.filter((_, j) => j !== i));
                  onChange(items.filter((_, j) => j !== i), (from) => (from === i ? null : from > i ? from - 1 : from));
                }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            {fields.map((field) => {
              const current = (field.read ? field.read(item) : (item[field.key] as unknown as string | number | undefined)) ?? '';
              if (field.kind === 'rating') {
                return (
                  <label key={field.id ?? field.key} className="flex items-center gap-2 text-sm text-gray-600">
                    {field.label}
                    <select
                      value={Number(current) || 5}
                      onChange={(e) => set(i, { [field.key]: Number(e.target.value) } as Partial<T>)}
                      className="px-2 py-1 border border-gray-200 rounded-lg text-sm bg-white"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{'★'.repeat(n)}</option>
                      ))}
                    </select>
                  </label>
                );
              }
              return field.kind === 'longtext' ? (
                <Textarea
                  key={field.id ?? field.key}
                  aria-label={field.label}
                  placeholder={field.placeholder ?? field.label}
                  rows={2}
                  value={String(current)}
                  onChange={(e) => change(i, field, e.target.value)}
                />
              ) : (
                <Input
                  key={field.id ?? field.key}
                  aria-label={field.label}
                  type={field.kind === 'url' ? 'url' : 'text'}
                  placeholder={field.placeholder ?? field.label}
                  value={String(current)}
                  onChange={(e) => change(i, field, e.target.value)}
                />
              );
            })}
          </div>
        )}
      />
      {items.length < max && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setIds((prev) => [...prev, Math.random().toString(36).slice(2)]);
            onChange([...items, newItem()]);
          }}
        >
          <Plus className="w-3.5 h-3.5" /> {addLabel}
        </Button>
      )}
    </div>
  );
}
