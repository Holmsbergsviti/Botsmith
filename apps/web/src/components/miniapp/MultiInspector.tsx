import React from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { BLOCK_PART, partStyle, stylePart, type AppBlock } from '@hob/flow';
import Button from '../ui/Button';
import { AnimationControls } from './AppBlockInspector';
import { StyleFields } from './StyleControls';
import { useT } from '../../i18n';

/**
 * What is shown when several blocks are selected: their shared settings (look and animation, shown as the first
 * block has them), which every change reaches in all of them at once, plus copy, move and delete.
 */
export default function MultiInspector({
  blocks,
  pages,
  onEach,
  onCopy,
  onDelete,
  onMoveToPage,
  onSelectAll,
  onClear,
  onPlay,
}: {
  /** The selected blocks, the main one first */
  blocks: AppBlock[];
  pages: { id: string; title: string }[];
  /** Changes every selected block */
  onEach: (change: (block: AppBlock) => AppBlock) => void;
  onCopy: () => void;
  onDelete: () => void;
  onMoveToPage: (pageId: string) => void;
  onSelectAll: () => void;
  onClear: () => void;
  onPlay: () => void;
}) {
  const { t } = useT();
  const first = blocks[0]!;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-serif text-lg font-bold text-hob-indigo">{t('{n} blocks selected', { n: blocks.length })}</h2>
        <p className="text-xs text-gray-500">{t('What you change here changes all of them. Shift-click a block to add or remove it.')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" onClick={onCopy}>
          <Copy className="w-3.5 h-3.5" /> {t('Copy')}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" /> {t('Delete')}
        </Button>
        <Button size="sm" variant="ghost" onClick={onSelectAll}>
          {t('Select all on this page')}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClear}>
          {t('Clear selection')}
        </Button>
      </div>
      {pages.length > 1 && (
        <select
          aria-label={t('Move to page')}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
          value=""
          onChange={(e) => e.target.value && onMoveToPage(e.target.value)}
        >
          <option value="">{t('Move to page…')}</option>
          {pages.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
      )}

      <div className="space-y-3 border-t border-gray-100 pt-4">
        <p className="text-sm font-semibold text-hob-charcoal">{t('Look')}</p>
        <StyleFields style={partStyle(first, BLOCK_PART)} kind="block" onChange={(patch) => onEach((b) => stylePart(b, BLOCK_PART, patch))} />
      </div>

      <AnimationControls
        block={first}
        onPlay={onPlay}
        onChange={(next) => onEach((b) => ({ ...b, anim: next.anim, animSpeed: next.animSpeed, animDelay: next.animDelay }))}
      />
    </div>
  );
}
