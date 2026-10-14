import React from 'react';
import { Plus, Trash2, Link2 } from 'lucide-react';
import { conditionOperators, inputTypes, type FlowNode } from '@hob/flow';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import Button from '../ui/Button';
import { BLOCKS, newId } from './blocks';

interface Props {
  block: FlowNode;
  onChange: (block: FlowNode) => void;
  onDelete: () => void;
}

const selectClass =
  'w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white text-hob-charcoal outline-none focus:border-hob-indigo focus:ring-2 focus:ring-hob-indigo/20';

const VARS_HINT = 'Use {{first_name}} or any saved answer, e.g. {{name}}';

export default function Inspector({ block, onChange, onDelete }: Props) {
  const meta = BLOCKS[block.type];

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
        <Input
          label="Command"
          value={block.trigger}
          hint="Users type this to enter the flow, e.g. /start or /menu"
          onChange={(e) => onChange({ ...block, trigger: e.target.value })}
        />
      )}

      {block.type === 'message' && (
        <>
          <Textarea label="Text" rows={5} value={block.text} hint={VARS_HINT} onChange={(e) => onChange({ ...block, text: e.target.value })} />
          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">Buttons</p>
            {(block.buttons ?? []).map((button, i) => (
              <div key={button.id} className="flex gap-2 items-start">
                <div className="flex-1 space-y-1">
                  <Input
                    aria-label="Button label"
                    value={button.label}
                    onChange={(e) =>
                      onChange({ ...block, buttons: block.buttons!.map((b, j) => (j === i ? { ...b, label: e.target.value } : b)) })
                    }
                  />
                  {button.url !== undefined && (
                    <Input
                      aria-label="Button link"
                      placeholder="https://"
                      value={button.url}
                      onChange={(e) =>
                        onChange({ ...block, buttons: block.buttons!.map((b, j) => (j === i ? { ...b, url: e.target.value } : b)) })
                      }
                    />
                  )}
                </div>
                <button
                  className="p-2 text-gray-400 hover:text-red-600"
                  title="Remove button"
                  onClick={() => onChange({ ...block, buttons: block.buttons!.filter((_, j) => j !== i) })}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onChange({ ...block, buttons: [...(block.buttons ?? []), { id: newId(), label: 'Option' }] })}
              >
                <Plus className="w-3.5 h-3.5" /> Menu button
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
            <p className="text-xs text-gray-500">Each menu button gets its own arrow on the canvas.</p>
          </div>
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
        </>
      )}

      {block.type === 'condition' && (
        <>
          <Input label="Variable" value={block.variable} onChange={(e) => onChange({ ...block, variable: e.target.value })} />
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            Check
            <select className={selectClass} value={block.operator} onChange={(e) => onChange({ ...block, operator: e.target.value as typeof block.operator })}>
              {conditionOperators.map((op) => (
                <option key={op} value={op}>{op}</option>
              ))}
            </select>
          </label>
          {block.operator !== 'exists' && (
            <Input label="Value" value={block.value ?? ''} onChange={(e) => onChange({ ...block, value: e.target.value })} />
          )}
        </>
      )}

      {block.type === 'form' && (
        <>
          <Input label="Form name" value={block.formName} hint="Submissions are grouped by this name" onChange={(e) => onChange({ ...block, formName: e.target.value })} />
          <Input
            label="Fields to save"
            value={block.fields.join(', ')}
            hint="Comma-separated variables collected by Question blocks"
            onChange={(e) => onChange({ ...block, fields: e.target.value.split(',').map((f) => f.trim()).filter(Boolean) })}
          />
          <Textarea
            label="Confirmation message (optional)"
            rows={3}
            value={block.successText ?? ''}
            onChange={(e) => onChange({ ...block, successText: e.target.value || undefined })}
          />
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
          <p className="text-xs text-gray-500">The arrow from “paid” runs after a successful payment.</p>
        </>
      )}
    </div>
  );
}
