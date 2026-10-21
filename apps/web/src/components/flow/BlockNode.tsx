import React from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import type { FlowNode } from '@hob/flow';
import { BLOCKS, outHandles, summary } from './blocks';
import { cn } from '../../lib/utils';
import { useT } from '../../i18n';

// `active` marks the block the test chat is currently on
export type BlockNodeType = Node<{ block: FlowNode; active?: boolean }, 'block'>;

export default function BlockNode({ data, selected }: NodeProps<BlockNodeType>) {
  const { block, active } = data;
  const { t } = useT();
  const meta = BLOCKS[block.type];
  const Icon = meta.icon;
  const handles = outHandles(block, t);
  const urlButtons = block.type === 'message' ? (block.buttons ?? []).filter((b) => b.url || b.openOwnApp) : [];

  return (
    <div
      className={cn(
        'w-60 rounded-2xl bg-white border shadow-sm text-left',
        selected ? 'border-hob-indigo ring-2 ring-hob-indigo/20' : 'border-gray-200',
        active && 'ring-4 ring-emerald-400/60 border-emerald-500',
      )}
    >
      {/* Commands can be targets too, e.g. a "Back to menu" button pointing at /start */}
      <Handle type="target" position={Position.Top} className="!w-3 !h-3 !bg-hob-indigo !border-2 !border-white" />

      <div className={cn('flex items-center gap-2 px-3 py-2 rounded-t-2xl text-xs font-semibold', meta.accent)}>
        <Icon className="w-3.5 h-3.5" />
        {t(meta.label)}
      </div>
      <p className="px-3 py-2 text-sm text-hob-charcoal line-clamp-3 whitespace-pre-wrap break-words">{summary(block, t)}</p>
      {block.type === 'message' && block.buttonStyle === 'keyboard' && !!block.buttons?.length && (
        <p className="px-3 -mt-1 pb-2 text-[11px] text-gray-500">⌨️ {t('Shown as keyboard buttons')}</p>
      )}

      {urlButtons.length > 0 && (
        <div className="px-3 pb-2 flex flex-wrap gap-1">
          {urlButtons.map((b) => (
            <span key={b.id} className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
              {b.openAsApp || b.openOwnApp ? '📱' : '🔗'} {b.label}
            </span>
          ))}
        </div>
      )}

      {handles.some((h) => h.label) ? (
        <div className="flex border-t border-gray-100">
          {handles.map((h) => (
            <div key={h.id} className="relative flex-1 px-2 py-1.5 text-center text-[11px] text-gray-600 truncate border-r last:border-r-0 border-gray-100">
              {h.label}
              <Handle
                id={h.id}
                type="source"
                position={Position.Bottom}
                className="!w-3 !h-3 !bg-hob-gold !border-2 !border-white"
              />
            </div>
          ))}
        </div>
      ) : (
        handles.map((h) => (
          <Handle key={h.id} id={h.id} type="source" position={Position.Bottom} className="!w-3 !h-3 !bg-hob-gold !border-2 !border-white" />
        ))
      )}
    </div>
  );
}
