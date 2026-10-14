import React from 'react';
import { Plus, Trash2, Link2 } from 'lucide-react';
import { conditionOperators, inputTypes, type FlowNode } from '@hob/flow';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import Button from '../ui/Button';
import { BLOCKS, OPERATOR_TEXT, newId, summary } from './blocks';

interface Props {
  block: FlowNode;
  /** Every block in the flow, for the "Then go to" pickers */
  blocks: FlowNode[];
  onChange: (block: FlowNode) => void;
  onDelete: () => void;
}

const selectClass =
  'w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white text-hob-charcoal outline-none focus:border-hob-indigo focus:ring-2 focus:ring-hob-indigo/20';

const VARS_HINT = 'Use {{first_name}} or any saved answer, e.g. {{name}}';

export default function Inspector({ block, blocks, onChange, onDelete }: Props) {
  const meta = BLOCKS[block.type];
  const variables = [...new Set(blocks.flatMap((b) => (b.type === 'question' ? [b.variable] : [])))];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif text-lg font-bold text-hob-indigo">{meta.label}</h2>
          <p className="text-xs text-gray-500">{meta.hint}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDelete} title="Delete block">
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>

      {block.type === 'start' && (
        <>
          <Input
            label="Command"
            value={block.trigger}
            hint="What people type (or pick from the / menu), e.g. /start, /menu, /prices"
            onChange={(e) => onChange({ ...block, trigger: e.target.value })}
          />
          <Input
            label="Description in the / menu"
            value={block.description ?? ''}
            placeholder="e.g. Main menu"
            hint="Telegram shows this next to the command when people tap /"
            onChange={(e) => onChange({ ...block, description: e.target.value })}
          />
          <GoTo label="First step" value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'message' && (
        <>
          <Textarea label="Text" rows={5} value={block.text} hint={VARS_HINT} onChange={(e) => onChange({ ...block, text: e.target.value })} />
          <Input
            label="Picture (optional)"
            type="url"
            placeholder="https://… .jpg or .png"
            value={block.imageUrl ?? ''}
            hint="A public image link. It's sent with the text as the caption."
            onChange={(e) => onChange({ ...block, imageUrl: e.target.value || undefined })}
          />

          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">Buttons</p>
            {!!block.buttons?.length && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-gray-100 rounded-xl text-xs font-medium">
                {(['inline', 'keyboard'] as const).map((style) => (
                  <button
                    key={style}
                    onClick={() => onChange({ ...block, buttonStyle: style })}
                    className={`py-1.5 rounded-lg ${
                      (block.buttonStyle ?? 'inline') === style ? 'bg-white shadow-sm text-hob-indigo' : 'text-gray-500'
                    }`}
                  >
                    {style === 'inline' ? 'Under the message' : 'As keyboard'}
                  </button>
                ))}
              </div>
            )}
            {block.buttonStyle === 'keyboard' && !!block.buttons?.length && (
              <p className="text-xs text-gray-500">
                Keyboard buttons replace the phone keyboard and stay there, like an app menu. Plain links can't go on
                the keyboard, so use "Open inside Telegram" for links.
              </p>
            )}
            {(block.buttons ?? []).map((button, i) => {
              const set = (patch: Partial<typeof button>) =>
                onChange({ ...block, buttons: block.buttons!.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
              return (
                <div key={button.id} className="rounded-xl border border-gray-200 p-2 space-y-1.5">
                  <div className="flex gap-2 items-center">
                    <Input aria-label="Button label" value={button.label} onChange={(e) => set({ label: e.target.value })} />
                    <button
                      className="p-2 text-gray-400 hover:text-red-600"
                      title="Remove button"
                      onClick={() => onChange({ ...block, buttons: block.buttons!.filter((_, j) => j !== i) })}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {button.url !== undefined ? (
                    <>
                      <Input aria-label="Button link" placeholder="https://" value={button.url} onChange={(e) => set({ url: e.target.value })} />
                      <label className="flex items-center gap-2 text-xs text-gray-600">
                        <input
                          type="checkbox"
                          checked={!!button.openAsApp}
                          onChange={(e) => set({ openAsApp: e.target.checked || undefined })}
                        />
                        Open inside Telegram (Mini App)
                      </label>
                    </>
                  ) : (
                    <GoTo label="When pressed, go to" value={button.next} blocks={blocks} self={block.id} onChange={(next) => set({ next })} />
                  )}
                </div>
              );
            })}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onChange({ ...block, buttons: [...(block.buttons ?? []), { id: newId(), label: 'Option' }] })}
              >
                <Plus className="w-3.5 h-3.5" /> Button
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  onChange({ ...block, buttons: [...(block.buttons ?? []), { id: newId(), label: 'Website', url: 'https://' }] })
                }
              >
                <Link2 className="w-3.5 h-3.5" /> Link
              </Button>
            </div>
          </div>
          {!(block.buttons ?? []).some((b) => !b.url) && (
            <GoTo label="Then go to" value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
          )}
        </>
      )}

      {block.type === 'question' && (
        <>
          <Textarea label="Question" rows={3} value={block.text} hint={VARS_HINT} onChange={(e) => onChange({ ...block, text: e.target.value })} />
          <Input
            label="Save answer as"
            value={block.variable}
            hint="Variable name, e.g. name, phone, guests"
            onChange={(e) => onChange({ ...block, variable: e.target.value })}
          />
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            Expected answer
            <select className={selectClass} value={block.inputType} onChange={(e) => onChange({ ...block, inputType: e.target.value as typeof block.inputType })}>
              {inputTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <Input
            label="Error message (optional)"
            value={block.errorText ?? ''}
            onChange={(e) => onChange({ ...block, errorText: e.target.value || undefined })}
          />
          <GoTo label="After the answer, go to" value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'condition' && (
        <>
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            Check the answer to
            <select className={selectClass} value={block.variable} onChange={(e) => onChange({ ...block, variable: e.target.value })}>
              {withCurrent([...variables, "last_choice", "first_name", "username", "start_param"], block.variable).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            It
            <select className={selectClass} value={block.operator} onChange={(e) => onChange({ ...block, operator: e.target.value as typeof block.operator })}>
              {conditionOperators.map((op) => (
                <option key={op} value={op}>{OPERATOR_TEXT[op]}</option>
              ))}
            </select>
          </label>
          {block.operator !== 'exists' && (
            <Input label="Value" value={block.value ?? ''} onChange={(e) => onChange({ ...block, value: e.target.value })} />
          )}
          <GoTo label="If yes, go to" value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
          <GoTo label="If no, go to" value={block.elseNext} blocks={blocks} self={block.id} onChange={(elseNext) => onChange({ ...block, elseNext })} />
        </>
      )}

      {block.type === 'form' && (
        <>
          <Input label="Save into list" value={block.formName} hint="Submissions are grouped by this name, e.g. Orders, Bookings" onChange={(e) => onChange({ ...block, formName: e.target.value })} />
          <div className="space-y-1">
            <p className="text-sm font-medium text-hob-charcoal">Answers to save</p>
            {withCurrent(variables, ...block.fields).map((v) => (
              <label key={v} className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={block.fields.includes(v)}
                  onChange={(e) =>
                    onChange({ ...block, fields: e.target.checked ? [...block.fields, v] : block.fields.filter((f) => f !== v) })
                  }
                />
                {v}
              </label>
            ))}
            {!variables.length && <p className="text-xs text-gray-500">Add an "Ask a question" block first; its answer shows up here.</p>}
          </div>
          <Textarea
            label="Confirmation message (optional)"
            rows={3}
            value={block.successText ?? ''}
            onChange={(e) => onChange({ ...block, successText: e.target.value || undefined })}
          />
          <GoTo label="Then go to" value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'payment' && (
        <>
          <Input label="Title" value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
          <Textarea label="Description" rows={3} value={block.description} onChange={(e) => onChange({ ...block, description: e.target.value })} />
          <Input
            label="Price in Telegram Stars"
            type="number"
            min={1}
            value={block.amount}
            onChange={(e) => onChange({ ...block, amount: Math.max(1, Math.floor(Number(e.target.value) || 0)) })}
          />
          <GoTo label="After payment, go to" value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}
    </div>
  );
}

const withCurrent = (list: string[], ...current: string[]) => [...new Set([...list, ...current.filter(Boolean)])];

/** Picks the block that comes next; the same as drawing an arrow on the canvas. */
function GoTo({
  label,
  value,
  blocks,
  self,
  onChange,
}: {
  label: string;
  value: string | undefined;
  blocks: FlowNode[];
  self: string;
  onChange: (next: string | undefined) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
      {label}
      <select className={selectClass} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">Nothing (stop here)</option>
        {blocks
          .filter((b) => b.id !== self)
          .map((b) => (
            <option key={b.id} value={b.id}>
              {BLOCKS[b.type].label}: {summary(b).slice(0, 40)}
            </option>
          ))}
      </select>
    </label>
  );
}
