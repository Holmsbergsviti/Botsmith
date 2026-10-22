import React, { useRef, useState } from 'react';
import { Bold, Code, Eye, EyeOff, Italic, Link2, Strikethrough, Underline } from 'lucide-react';
import { hasRich } from '@hob/flow';
import Textarea from './Textarea';
import RichText from '../RichText';
import { toggleMarker } from '../../lib/richEdit';
import { useT } from '../../i18n';

// A text box for a text that can have bold, italic and the like. Select some words and press a button (or Ctrl/Cmd+B,
// I, U): the words get the plain markers around them (see richText.ts in @hob/flow), so the text stays readable
// anywhere. A small preview shows how it will look once a marker is in.

const MARKS = [
  { key: 'b', marker: '**', label: 'Bold', icon: Bold },
  { key: 'i', marker: '__', label: 'Italic', icon: Italic },
  { key: 'u', marker: '++', label: 'Underline', icon: Underline },
  { key: 's', marker: '~~', label: 'Strikethrough', icon: Strikethrough },
  { key: 'h', marker: '||', label: 'Spoiler (hidden until tapped)', icon: EyeOff },
  { key: 'c', marker: '`', label: 'Code', icon: Code },
] as const;

export default function RichTextarea({
  label,
  value,
  onValue,
  hint,
  rows = 4,
  placeholder,
}: {
  label?: string;
  value: string;
  onValue: (value: string) => void;
  hint?: string;
  rows?: number;
  placeholder?: string;
}) {
  const { t } = useT();
  const box = useRef<HTMLTextAreaElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [preview, setPreview] = useState(true);

  const apply = (change: (v: string, s: number, e: number) => { value: string; start: number; end: number }) => {
    const el = box.current;
    if (!el) return;
    const next = change(value, el.selectionStart, el.selectionEnd);
    onValue(next.value);
    // Put the selection back after React has written the new text
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(next.start, next.end);
    });
  };
  const hasSelection = selection.end > selection.start;

  const addLink = () => {
    const address = url.trim();
    if (!/^(https?:\/\/|tg:\/\/|mailto:)\S+$/i.test(address)) return;
    apply((v, s, e) => {
      const words = v.slice(s, e) || address;
      return { value: `${v.slice(0, s)}[${words}](${address})${v.slice(e)}`, start: s + 1, end: s + 1 + words.length };
    });
    setLinkOpen(false);
    setUrl('');
  };

  return (
    <div className="space-y-1.5">
      {label && <p className="text-sm font-medium text-hob-charcoal">{label}</p>}
      <div className="flex flex-wrap items-center gap-0.5 rounded-xl border border-gray-200 bg-gray-50 p-1" role="toolbar" aria-label={t('Formatting')}>
        {MARKS.map(({ key, marker, label: markLabel, icon: Icon }) => (
          <button
            key={marker}
            type="button"
            title={`${t(markLabel)}${key === 'b' || key === 'i' || key === 'u' ? ` (Ctrl/⌘+${key.toUpperCase()})` : ''}`}
            aria-label={t(markLabel)}
            // Keeps the words selected while the button is pressed
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => apply((v, s, e) => toggleMarker(v, s, e, marker))}
            disabled={!hasSelection}
            className="rounded-lg p-1.5 text-gray-600 hover:bg-white hover:text-hob-indigo disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
        <button
          type="button"
          title={t('Link')}
          aria-label={t('Link')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setLinkOpen((o) => !o)}
          disabled={!hasSelection && !linkOpen}
          className="rounded-lg p-1.5 text-gray-600 hover:bg-white hover:text-hob-indigo disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <Link2 className="h-4 w-4" />
        </button>
        <span className="ml-auto pr-1 text-[11px] text-gray-400">{hasSelection ? '' : t('Select words to format them')}</span>
        <button
          type="button"
          title={preview ? t('Hide the preview') : t('Show the preview')}
          aria-label={preview ? t('Hide the preview') : t('Show the preview')}
          onClick={() => setPreview((p) => !p)}
          className="rounded-lg p-1.5 text-gray-400 hover:bg-white hover:text-hob-indigo"
        >
          {preview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {linkOpen && (
        <div className="flex gap-1.5">
          <input
            autoFocus
            type="url"
            value={url}
            placeholder="https://…"
            aria-label={t('Link address')}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addLink())}
            className="min-w-0 flex-1 rounded-xl border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-hob-indigo"
          />
          <button type="button" onClick={addLink} className="rounded-xl bg-hob-indigo px-3 text-sm font-semibold text-white">
            {t('Add')}
          </button>
        </div>
      )}
      <Textarea
        ref={box}
        aria-label={label}
        rows={rows}
        value={value}
        placeholder={placeholder}
        hint={hint}
        onChange={(e) => onValue(e.target.value)}
        onSelect={(e) => setSelection({ start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd })}
        onKeyDown={(e) => {
          const mark = (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey ? MARKS.find((m) => m.key === e.key.toLowerCase() && 'biu'.includes(m.key)) : undefined;
          if (!mark) return;
          e.preventDefault();
          apply((v, s, en) => toggleMarker(v, s, en, mark.marker));
        }}
      />
      {preview && hasRich(value) && (
        <div className="rounded-xl bg-[#e8f0f7] px-3 py-2 text-sm text-gray-900 whitespace-pre-wrap break-words" aria-label={t('Preview')}>
          <RichText text={value} autolink />
        </div>
      )}
    </div>
  );
}
