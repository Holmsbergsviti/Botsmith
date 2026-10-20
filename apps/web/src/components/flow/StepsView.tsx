import React, { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type { FlowNode, NodeType } from '@hob/flow';
import { BLOCKS, PALETTE_GROUPS, summary } from './blocks';
import { commandGroups, type Slot } from './steps';
import Button from '../ui/Button';
import { useT } from '../../i18n';

interface Props {
  blocks: FlowNode[];
  selectedId: string | null;
  /** How many old text commands are not in the flow yet */
  oldCommands: number;
  onSelect: (id: string) => void;
  onInsert: (slot: Slot, type: NodeType) => void;
  onRemoveStep: (id: string) => void;
  onRemoveCommand: (id: string) => void;
  onAddCommand: () => void;
  onImportCommands: () => void;
}

// Everything except Command: new commands are added with their own button
const STEP_TYPES = PALETTE_GROUPS.flatMap((g) => g.types).filter((type) => type !== 'start');

/** The bot as a plain list: each command, then what the bot does, in order. No arrows to draw. */
export default function StepsView({ blocks, selectedId, oldCommands, onSelect, onInsert, onRemoveStep, onRemoveCommand, onAddCommand, onImportCommands }: Props) {
  const { t } = useT();
  const [menu, setMenu] = useState<string | null>(null);
  const { groups, loose } = commandGroups(blocks, t);

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-xl mx-auto p-4 sm:p-6 space-y-6 pb-32">
        {oldCommands > 0 && (
          <div className="rounded-2xl border border-hob-gold/40 bg-hob-gold/10 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <p className="flex-1 text-sm text-gray-700">
              {t('You have {count} older text commands. Move them here so everything is in one place.', { count: oldCommands })}
            </p>
            <Button size="sm" variant="secondary" onClick={onImportCommands}>
              {t('Move them here')}
            </Button>
          </div>
        )}

        {groups.map(({ start, items }) => {
          const trigger = start.type === 'start' ? start.trigger : '';
          return (
            <section key={start.id} className="rounded-2xl bg-white border border-gray-200 shadow-sm overflow-hidden animate-fade-up">
              <header
                className={`flex items-center gap-3 px-4 py-3 bg-hob-indigo text-white cursor-pointer ${selectedId === start.id ? 'ring-2 ring-hob-gold ring-inset' : ''}`}
                onClick={() => onSelect(start.id)}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-white/70">{t('When someone sends')}</p>
                  <p className="font-semibold truncate">
                    {trigger}
                    {start.type === 'start' && start.description ? <span className="font-normal text-white/70"> · {start.description}</span> : null}
                  </p>
                </div>
                <button
                  title={t('Delete this command')}
                  aria-label={t('Delete this command')}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveCommand(start.id);
                  }}
                  className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </header>
              <div className="p-3 sm:p-4 space-y-2">
                {items.map((item) => {
                  const pad = { paddingLeft: `${item.depth * 20}px` };
                  if (item.kind === 'slot') {
                    const key = `${item.from}|${item.handle}`;
                    return (
                      <div key={`slot-${key}`} style={pad}>
                        {item.label && <p className="text-xs font-medium text-gray-500 mb-1 flex items-center gap-1"><ArrowRight className="w-3 h-3" /> {t('If')} “{item.label}”</p>}
                        {menu === key ? (
                          <StepMenu
                            onPick={(type) => {
                              setMenu(null);
                              onInsert(item, type);
                            }}
                            onClose={() => setMenu(null)}
                          />
                        ) : (
                          <button
                            onClick={() => setMenu(key)}
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold rounded-full border border-dashed px-3 py-1 ${item.hasNext ? 'border-gray-300 text-gray-400 hover:text-hob-indigo hover:border-hob-indigo' : 'border-hob-indigo/50 text-hob-indigo hover:bg-hob-indigo/5'}`}
                          >
                            <Plus className="w-3.5 h-3.5" /> {item.hasNext ? t('Add a step here') : t('Add a step')}
                          </button>
                        )}
                      </div>
                    );
                  }
                  if (item.block.type === 'start') return null;
                  return <StepCard key={item.block.id} block={item.block} depth={item.depth} selected={selectedId === item.block.id} onSelect={onSelect} onRemove={onRemoveStep} />;
                })}
              </div>
            </section>
          );
        })}

        <Button variant="ghost" className="w-full" onClick={onAddCommand}>
          <Plus className="w-4 h-4" /> {t('Add a command')}
        </Button>

        {loose.length > 0 && (
          <section>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1">{t('Not connected yet')}</h2>
            <p className="text-xs text-gray-500 mb-2">{t('These steps are not part of any command, so the bot never reaches them.')}</p>
            <div className="space-y-2">
              {loose.map((block) => (
                <StepCard key={block.id} block={block} depth={0} selected={selectedId === block.id} onSelect={onSelect} onRemove={onRemoveStep} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function StepCard({ block, depth, selected, onSelect, onRemove }: { block: FlowNode; depth: number; selected: boolean; onSelect: (id: string) => void; onRemove: (id: string) => void }) {
  const { t } = useT();
  const meta = BLOCKS[block.type];
  const Icon = meta.icon;
  return (
    <div style={{ paddingLeft: `${depth * 20}px` }} className="animate-fade-up">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(block.id)}
        onKeyDown={(e) => e.key === 'Enter' && onSelect(block.id)}
        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${selected ? 'border-hob-indigo ring-2 ring-hob-indigo/20 bg-hob-indigo/5' : 'border-gray-200 hover:border-hob-indigo/40'}`}
      >
        <span className={`p-2 rounded-lg shrink-0 ${meta.accent}`}>
          <Icon className="w-4 h-4" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-hob-charcoal">{t(meta.label)}</p>
          <p className="text-xs text-gray-500 line-clamp-2 whitespace-pre-line">{summary(block, t)}</p>
        </div>
        <button
          title={t('Delete this step')}
          aria-label={t('Delete this step')}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(block.id);
          }}
          className="p-1.5 rounded-lg text-gray-300 hover:text-red-600 hover:bg-red-50"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function StepMenu({ onPick, onClose }: { onPick: (type: NodeType) => void; onClose: () => void }) {
  const { t } = useT();
  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-2 animate-scale-in">
      <div className="flex items-center justify-between px-1 pb-1">
        <p className="text-xs font-semibold text-gray-500">{t('What should the bot do?')}</p>
        <button onClick={onClose} className="text-xs text-gray-400 hover:text-gray-600">
          {t('Cancel')}
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
        {STEP_TYPES.map((type) => {
          const meta = BLOCKS[type];
          const Icon = meta.icon;
          return (
            <button key={type} onClick={() => onPick(type)} className="flex items-start gap-2 p-2 rounded-lg text-left hover:bg-white">
              <span className={`p-1.5 rounded-lg ${meta.accent}`}>
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span>
                <span className="block text-sm font-medium text-hob-charcoal">{t(meta.label)}</span>
                <span className="block text-[11px] text-gray-500 leading-tight">{t(meta.hint)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
