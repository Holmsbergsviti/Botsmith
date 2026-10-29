import React from 'react';
import ImageField from '../ImageField';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2, Link2, Smartphone } from 'lucide-react';
import { conditionOperators, flowLanguages, inputTypes, requestMethods, waitUnits, type FlowNode } from '@hob/flow';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import RichTextarea from '../ui/RichTextarea';
import Button from '../ui/Button';
import SortableList from '../ui/SortableList';
import { BLOCKS, LANGUAGE_NAMES, OPERATOR_TEXT, newId, summary } from './blocks';
import { channelsApi } from '../../lib/api';
import { useT } from '../../i18n';

interface Props {
  block: FlowNode;
  /** Every block in the flow, for the "Then go to" pickers */
  blocks: FlowNode[];
  onChange: (block: FlowNode) => void;
  onDelete: () => void;
}

/** What a limit box holds: a whole number, a saved value like {{maxhp}}, or nothing */
const limitValue = (raw: string): number | string | undefined => {
  const text = raw.trim();
  if (!text) return undefined;
  return /^-?\d{1,7}$/.test(text) ? Number(text) : text.slice(0, 40);
};

const selectClass =
  'w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white text-hob-charcoal outline-none focus:border-hob-indigo focus:ring-2 focus:ring-hob-indigo/20';

export default function Inspector({ block, blocks, onChange, onDelete }: Props) {
  const { t } = useT();
  const VARS_HINT = t('Use {first_name}, any saved answer like {name}, or {ref_link} and {referrals} for invites', {
    first_name: '{{first_name}}',
    name: '{{name}}',
    ref_link: '{{ref_link}}',
    referrals: '{{referrals}}',
  });
  const meta = BLOCKS[block.type];
  // Every name the flow can fill in: answers to questions, dice results and values it sets
  const variables = [
    ...new Set(
      blocks.flatMap((b) =>
        b.type === 'question' || b.type === 'dice' || b.type === 'setvar' ? [b.variable] : b.type === 'request' ? (b.save ?? []).map((v) => v.variable) : [],
      ),
    ),
  ];
  // Languages after the first (main) one, from the flow's Choose-language blocks
  const otherLanguages = flowLanguages({ nodes: blocks }).slice(1);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif text-lg font-bold text-hob-indigo">{t(meta.label)}</h2>
          <p className="text-xs text-gray-500">{t(meta.hint)}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDelete} title={t('Delete block')}>
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>

      {block.type === 'start' && (
        <>
          <Input
            label={t('Command')}
            value={block.trigger}
            hint={t('What people type (or pick from the / menu), e.g. /start, /menu, /prices')}
            onChange={(e) => onChange({ ...block, trigger: e.target.value })}
          />
          <Input
            label={t('Description in the / menu')}
            value={block.description ?? ''}
            placeholder={t('e.g. Main menu')}
            hint={t('Telegram shows this next to the command when people tap /')}
            onChange={(e) => onChange({ ...block, description: e.target.value })}
          />
          <ListInput
            label={t('Also start on these words (optional)')}
            value={block.keywords}
            placeholder={t('price, how much, menu')}
            hint={t('Comma-separated. When a message contains one of them, this starts too. Great for FAQs.')}
            onChange={(keywords) => onChange({ ...block, keywords })}
          />
          <GoTo label={t('First step')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'message' && (
        <>
          <RichTextarea label={t('Text')} rows={5} value={block.text} hint={VARS_HINT} onValue={(text) => onChange({ ...block, text })} />
          <ImageField
            label={t('Picture (optional)')}
            placeholder="https://… .jpg or .png"
            value={block.imageUrl ?? ''}
            hint={t('A public image link. It\'s sent with the text as the caption.')}
            onValue={(v) => onChange({ ...block, imageUrl: v || undefined })}
          />

          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">{t('Buttons')}</p>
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
                    {style === 'inline' ? t('Under the message') : t('As keyboard')}
                  </button>
                ))}
              </div>
            )}
            {block.buttonStyle === 'keyboard' && !!block.buttons?.length && (
              <p className="text-xs text-gray-500">
                {t(
                  'Keyboard buttons replace the phone keyboard and stay there, like an app menu. Plain links can\'t go on the keyboard, so use "Open inside Telegram" for links.',
                )}
              </p>
            )}
            {block.buttonStyle !== 'keyboard' && !!block.buttons?.length && (
              <label className="flex items-start gap-2 text-xs text-gray-600">
                <input
                  type="checkbox"
                  checked={!!block.oneTap}
                  onChange={(e) => onChange({ ...block, oneTap: e.target.checked || undefined })}
                  className="mt-0.5"
                />
                <span>{t('Buttons work once: after a tap they show "✓ the choice", so old messages can\'t be tapped again. Good for games and one-time answers.')}</span>
              </label>
            )}
            <SortableList
              className="space-y-2"
              items={block.buttons ?? []}
              getId={(b) => b.id}
              onReorder={(buttons) => onChange({ ...block, buttons })}
              renderItem={(button, i, handle) => {
                const set = (patch: Partial<typeof button>) =>
                  onChange({ ...block, buttons: block.buttons!.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
                return (
                  <div className="rounded-xl border border-gray-200 bg-white p-2 space-y-1.5">
                    <div className="flex gap-1 items-center">
                      {handle}
                      <Input aria-label={t('Button label')} value={button.label} onChange={(e) => set({ label: e.target.value })} />
                      <button
                        className="p-2 text-gray-400 hover:text-red-600"
                        title={t('Remove button')}
                        onClick={() => onChange({ ...block, buttons: block.buttons!.filter((_, j) => j !== i) })}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {button.openOwnApp ? (
                      <p className="px-1 text-xs text-gray-500">{t("Opens this bot's Mini App inside Telegram. Publish the app so the button shows.")}</p>
                    ) : button.url !== undefined ? (
                      <>
                        <Input aria-label={t('Button link')} placeholder="https://" value={button.url} onChange={(e) => set({ url: e.target.value })} />
                        <label className="flex items-center gap-2 text-xs text-gray-600">
                          <input
                            type="checkbox"
                            checked={!!button.openAsApp}
                            onChange={(e) => set({ openAsApp: e.target.checked || undefined })}
                          />
                          {t('Open inside Telegram (Mini App)')}
                        </label>
                      </>
                    ) : (
                      <GoTo label={t('When pressed, go to')} value={button.next} blocks={blocks} self={block.id} onChange={(next) => set({ next })} />
                    )}
                  </div>
                );
              }}
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onChange({ ...block, buttons: [...(block.buttons ?? []), { id: newId(), label: t('Option') }] })}
              >
                <Plus className="w-3.5 h-3.5" /> {t('Button')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  onChange({ ...block, buttons: [...(block.buttons ?? []), { id: newId(), label: t('Website'), url: 'https://' }] })
                }
              >
                <Link2 className="w-3.5 h-3.5" /> {t('Link')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  onChange({ ...block, buttons: [...(block.buttons ?? []), { id: newId(), label: t('Open the app'), openOwnApp: true }] })
                }
              >
                <Smartphone className="w-3.5 h-3.5" /> {t('App')}
              </Button>
            </div>
          </div>
          {!(block.buttons ?? []).some((b) => !b.url && !b.openOwnApp) && (
            <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
          )}
        </>
      )}

      {block.type === 'question' && (
        <>
          <RichTextarea label={t('Question')} rows={3} value={block.text} hint={VARS_HINT} onValue={(text) => onChange({ ...block, text })} />
          <Input
            label={t('Save answer as')}
            value={block.variable}
            hint={t('Variable name, e.g. name, phone, guests')}
            onChange={(e) => onChange({ ...block, variable: e.target.value })}
          />
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            {t('Expected answer')}
            <select className={selectClass} value={block.inputType} onChange={(e) => onChange({ ...block, inputType: e.target.value as typeof block.inputType })}>
              {inputTypes.map((type) => (
                <option key={type} value={type}>{t(type)}</option>
              ))}
            </select>
          </label>
          <Input
            label={t('Error message (optional)')}
            value={block.errorText ?? ''}
            onChange={(e) => onChange({ ...block, errorText: e.target.value || undefined })}
          />
          <GoTo label={t('After the answer, go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'condition' && (
        <>
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            {t('Check the answer to')}
            <select className={selectClass} value={block.variable} onChange={(e) => onChange({ ...block, variable: e.target.value })}>
              {withCurrent([...variables, "last_choice", "first_name", "username", "start_param", "referrals", "score"], block.variable).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
            {t('It')}
            <select className={selectClass} value={block.operator} onChange={(e) => onChange({ ...block, operator: e.target.value as typeof block.operator })}>
              {conditionOperators.map((op) => (
                <option key={op} value={op}>{t(OPERATOR_TEXT[op]!)}</option>
              ))}
            </select>
          </label>
          {block.operator !== 'exists' && (
            <Input label={t('Value')} value={block.value ?? ''} onChange={(e) => onChange({ ...block, value: e.target.value })} />
          )}
          <GoTo label={t('If yes, go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
          <GoTo label={t('If no, go to')} value={block.elseNext} blocks={blocks} self={block.id} onChange={(elseNext) => onChange({ ...block, elseNext })} />
        </>
      )}

      {block.type === 'form' && (
        <>
          <Input label={t('Save into list')} value={block.formName} hint={t('Submissions are grouped by this name, e.g. Orders, Bookings')} onChange={(e) => onChange({ ...block, formName: e.target.value })} />
          <div className="space-y-1">
            <p className="text-sm font-medium text-hob-charcoal">{t('Answers to save')}</p>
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
            {!variables.length && <p className="text-xs text-gray-500">{t('Add an "Ask a question" block first; its answer shows up here.')}</p>}
          </div>
          <Textarea
            label={t('Confirmation message (optional)')}
            rows={3}
            value={block.successText ?? ''}
            onChange={(e) => onChange({ ...block, successText: e.target.value || undefined })}
          />
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'tag' && (
        <>
          <ListInput
            label={t('Add tags')}
            value={block.add}
            placeholder={t('customer, vip')}
            hint={t('Comma-separated. Use them to send broadcasts to just these people.')}
            normalize={(tag) => tag.replace(/\s+/g, '_')}
            onChange={(add) => onChange({ ...block, add })}
          />
          <ListInput
            label={t('Remove tags')}
            value={block.remove}
            placeholder={t('lead')}
            normalize={(tag) => tag.replace(/\s+/g, '_')}
            onChange={(remove) => onChange({ ...block, remove })}
          />
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'listAdd' && (
        <>
          <Input
            label={t('List name')}
            value={block.list}
            hint={t('Each person has their own list with this name, e.g. Films to watch. Use the same name in Show list.')}
            onChange={(e) => onChange({ ...block, list: e.target.value })}
          />
          <Textarea
            label={t('What to save')}
            rows={2}
            value={block.text}
            hint={t('Usually an answer from a question block, like {name}. Up to 500 characters.')}
            onChange={(e) => onChange({ ...block, text: e.target.value })}
          />
          <Input
            label={t('Message after saving')}
            value={block.successText ?? ''}
            hint={VARS_HINT}
            onChange={(e) => onChange({ ...block, successText: e.target.value || undefined })}
          />
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'listShow' && (
        <>
          <Input
            label={t('List name')}
            value={block.list}
            hint={t('The list to show. It must match the name used in Save to list.')}
            onChange={(e) => onChange({ ...block, list: e.target.value })}
          />
          <Input label={t('Title')} value={block.title ?? ''} onChange={(e) => onChange({ ...block, title: e.target.value || undefined })} />
          <Input
            label={t('When the list is empty')}
            value={block.emptyText ?? ''}
            onChange={(e) => onChange({ ...block, emptyText: e.target.value || undefined })}
          />
          <Input
            label={t('Question when adding')}
            value={block.addPrompt ?? ''}
            hint={t('Asked when the person taps ➕')}
            onChange={(e) => onChange({ ...block, addPrompt: e.target.value || undefined })}
          />
          <Input
            label={t('Question when editing')}
            value={block.editPrompt ?? ''}
            hint={t('Asked when the person taps ✏️')}
            onChange={(e) => onChange({ ...block, editPrompt: e.target.value || undefined })}
          />
          <p className="text-xs text-gray-500">
            {t('Under the list, each item gets buttons to tick it off, edit it, remove it and move it up, and ➕ adds a new one. People only ever see and change their own list.')}
          </p>
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'notify' && (
        <>
          <Textarea
            label={t('Alert text')}
            rows={3}
            value={block.text}
            hint={VARS_HINT}
            onChange={(e) => onChange({ ...block, text: e.target.value })}
          />
          <p className="text-xs text-gray-500">
            {t("Your bot sends this to your own Telegram, with the person's name. Connect your chat once under the bot's Notifications settings.")}
          </p>
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'webhook' && (
        <>
          <Input
            label={t('Webhook address')}
            type="url"
            value={block.url}
            hint={t('An https:// address from Zapier, Make, n8n or your CRM. We send the answers as JSON.')}
            onChange={(e) => onChange({ ...block, url: e.target.value })}
          />
          <div className="space-y-1">
            <p className="text-sm font-medium text-hob-charcoal">{t('Answers to send')}</p>
            <p className="text-xs text-gray-500">{t('None ticked sends everything.')}</p>
            {variables.map((v) => (
              <label key={v} className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={!!block.fields?.includes(v)}
                  onChange={(e) => {
                    const fields = e.target.checked ? [...(block.fields ?? []), v] : (block.fields ?? []).filter((f) => f !== v);
                    onChange({ ...block, fields: fields.length ? fields : undefined });
                  }}
                />
                {v}
              </label>
            ))}
          </div>
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'request' && (
        <>
          <div className="flex gap-2 items-end">
            <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
              {t('Method')}
              <select className={selectClass} value={block.method} onChange={(e) => onChange({ ...block, method: e.target.value as typeof block.method })}>
                {requestMethods.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
            <div className="flex-1">
              <Input label={t('Address')} type="url" value={block.url} onChange={(e) => onChange({ ...block, url: e.target.value })} />
            </div>
          </div>
          <p className="text-xs text-gray-500 -mt-2">
            {t('An https:// address. Put saved answers in it like {example}.', { example: '{{order}}' })}
          </p>
          {block.method === 'POST' && (
            <Textarea
              label={t('JSON to send')}
              rows={4}
              value={block.body ?? ''}
              placeholder={'{"order": "{{order}}"}'}
              onChange={(e) => onChange({ ...block, body: e.target.value || undefined })}
            />
          )}
          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">{t('Headers')}</p>
            <p className="text-xs text-gray-500">{t('For example Authorization with your API key. Anyone who can edit this bot can see them.')}</p>
            {(block.headers ?? []).map((h, i) => (
              <div key={i} className="flex gap-1.5">
                <input
                  aria-label={t('Header name')}
                  className={`${selectClass} w-2/5`}
                  value={h.name}
                  placeholder="Authorization"
                  onChange={(e) => onChange({ ...block, headers: (block.headers ?? []).map((x, j) => (j === i ? { ...x, name: e.target.value.trim() } : x)) })}
                />
                <input
                  aria-label={t('Header value')}
                  className={`${selectClass} flex-1`}
                  value={h.value}
                  placeholder="Bearer …"
                  onChange={(e) => onChange({ ...block, headers: (block.headers ?? []).map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })}
                />
                <Button variant="ghost" size="sm" title={t('Remove')} onClick={() => onChange({ ...block, headers: (block.headers ?? []).filter((_, j) => j !== i) })}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
            {(block.headers?.length ?? 0) < 10 && (
              <Button variant="ghost" size="sm" onClick={() => onChange({ ...block, headers: [...(block.headers ?? []), { name: '', value: '' }] })}>
                <Plus className="w-3.5 h-3.5" /> {t('Add a header')}
              </Button>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">{t('Save from the answer')}</p>
            <p className="text-xs text-gray-500">
              {t('Where the value is in the JSON answer, like {path}. Use it later as {variable}. Leave the place empty to save the whole answer.', {
                path: 'order.items.0.name',
                variable: '{{name}}',
              })}
            </p>
            {(block.save ?? []).map((v, i) => (
              <div key={i} className="flex gap-1.5 items-center">
                <input
                  aria-label={t('Place in the answer')}
                  className={`${selectClass} flex-1`}
                  value={v.path}
                  placeholder="status"
                  onChange={(e) => onChange({ ...block, save: (block.save ?? []).map((x, j) => (j === i ? { ...x, path: e.target.value } : x)) })}
                />
                <span className="text-gray-400 text-sm">→</span>
                <input
                  aria-label={t('Save as')}
                  className={`${selectClass} w-2/5`}
                  value={v.variable}
                  placeholder="order_status"
                  onChange={(e) =>
                    onChange({ ...block, save: (block.save ?? []).map((x, j) => (j === i ? { ...x, variable: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 32) } : x)) })
                  }
                />
                <Button variant="ghost" size="sm" title={t('Remove')} onClick={() => onChange({ ...block, save: (block.save ?? []).filter((_, j) => j !== i) })}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
            {(block.save?.length ?? 0) < 20 && (
              <Button variant="ghost" size="sm" onClick={() => onChange({ ...block, save: [...(block.save ?? []), { path: '', variable: `value${(block.save?.length ?? 0) + 1}` }] })}>
                <Plus className="w-3.5 h-3.5" /> {t('Save another value')}
              </Button>
            )}
            <p className="text-xs text-gray-500">{t('The status code is kept as {variable} too.', { variable: '{{response_status}}' })}</p>
          </div>
          <GoTo label={t('If it worked, go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
          <GoTo label={t('If it failed, go to')} value={block.elseNext} blocks={blocks} self={block.id} onChange={(elseNext) => onChange({ ...block, elseNext })} />
          <p className="text-xs text-gray-500">{t('Failed means no answer within 5 seconds or an error status (not 2xx). Try it in the test chat: the call is made for real.')}</p>
        </>
      )}

      {block.type === 'human' && (
        <>
          <Textarea
            label={t('Message to the person (optional)')}
            rows={3}
            value={block.text ?? ''}
            onChange={(e) => onChange({ ...block, text: e.target.value || undefined })}
          />
          <p className="text-xs text-gray-500">
            {t(
              'The bot stops answering this person and you get an alert. Reply from the bot\'s Inbox; press "Resume bot" there when you\'re done. If they send a command, the bot takes over again.',
            )}
          </p>
        </>
      )}

      {block.type === 'random' && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-hob-charcoal">{t('Branches')}</p>
          <p className="text-xs text-gray-500">{t('Each person goes down one branch at random, weighted by the numbers.')}</p>
          <SortableList
            className="space-y-2"
            items={block.branches}
            getId={(b) => b.id}
            onReorder={(branches) => onChange({ ...block, branches })}
            renderItem={(branch, i, handle) => {
              const set = (patch: Partial<typeof branch>) =>
                onChange({ ...block, branches: block.branches.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
              return (
                <div className="rounded-xl border border-gray-200 bg-white p-2 space-y-1.5">
                  <div className="flex gap-1 items-center">
                    {handle}
                    <Input aria-label={t('Branch name')} value={branch.label} onChange={(e) => set({ label: e.target.value })} />
                    <Input
                      aria-label={t('Weight')}
                      type="number"
                      min={1}
                      max={100}
                      className="w-20"
                      value={branch.weight}
                      onChange={(e) => set({ weight: Math.min(100, Math.max(1, Math.floor(Number(e.target.value) || 1))) })}
                    />
                    <button
                      className="p-2 text-gray-400 hover:text-red-600 disabled:opacity-30"
                      title={t('Remove branch')}
                      disabled={block.branches.length <= 2}
                      onClick={() => onChange({ ...block, branches: block.branches.filter((_, j) => j !== i) })}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <GoTo label={t('Go to')} value={branch.next} blocks={blocks} self={block.id} onChange={(next) => set({ next })} />
                </div>
              );
            }}
          />
          {block.branches.length < 6 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                onChange({
                  ...block,
                  branches: [...block.branches, { id: newId(), label: String.fromCharCode(65 + block.branches.length), weight: 50 }],
                })
              }
            >
              <Plus className="w-3.5 h-3.5" /> {t('Branch')}
            </Button>
          )}
        </div>
      )}

      {block.type === 'dice' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Input label={t('Dice')} type="number" min={1} max={20} value={block.count} onChange={(e) => onChange({ ...block, count: Math.min(20, Math.max(1, Math.floor(Number(e.target.value) || 1))) })} />
            <Input label={t('Sides')} type="number" min={2} max={1000} value={block.sides} onChange={(e) => onChange({ ...block, sides: Math.min(1000, Math.max(2, Math.floor(Number(e.target.value) || 2))) })} />
            <Input label={t('Add')} type="number" min={-100} max={100} value={block.bonus ?? 0} onChange={(e) => onChange({ ...block, bonus: Math.min(100, Math.max(-100, Math.floor(Number(e.target.value) || 0))) || undefined })} />
          </div>
          <div className="flex flex-wrap gap-1.5" aria-label={t('Common dice')}>
            {[4, 6, 8, 10, 12, 20, 100].map((sides) => (
              <button
                key={sides}
                type="button"
                onClick={() => onChange({ ...block, sides })}
                className={`px-2.5 py-1 rounded-full text-xs border ${block.sides === sides ? 'bg-hob-indigo text-white border-hob-indigo' : 'border-gray-200 text-gray-600 hover:border-hob-indigo'}`}
              >
                d{sides}
              </button>
            ))}
          </div>
          <Input
            label={t('Keep the result as')}
            value={block.variable}
            hint={t('The total is saved under this name, and the dice one by one under {name}_detail. Check it later with Check an answer.', { name: block.variable })}
            onChange={(e) => /^[a-zA-Z_][a-zA-Z0-9_]{0,31}$/.test(e.target.value) && onChange({ ...block, variable: e.target.value })}
          />
          <RichTextarea
            label={t('Message with the result (optional)')}
            rows={3}
            value={block.text ?? ''}
            hint={t('Use {name} for the total and {detail} for the dice. Leave it empty to roll without a message.', { name: `{{${block.variable}}}`, detail: `{{${block.variable}_detail}}` })}
            onValue={(text) => onChange({ ...block, text: text || undefined })}
          />
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'setvar' && (
        <>
          <Input
            label={t('Name')}
            value={block.variable}
            hint={t('What to remember, like hp, gold or faction. Show it in any message with {name}.', { name: `{{${block.variable}}}` })}
            onChange={(e) => /^[a-zA-Z_][a-zA-Z0-9_]{0,31}$/.test(e.target.value) && onChange({ ...block, variable: e.target.value })}
          />
          <div className="flex gap-2 items-end">
            <select aria-label={t('What to do')} className={selectClass} value={block.mode} onChange={(e) => onChange({ ...block, mode: e.target.value as typeof block.mode })}>
              <option value="set">{t('Set to')}</option>
              <option value="add">{t('Add')}</option>
              <option value="subtract">{t('Subtract')}</option>
            </select>
            <Input label={t('Value')} value={block.value} onChange={(e) => onChange({ ...block, value: e.target.value })} />
          </div>
          <p className="text-xs text-gray-500">{t('A number, a word, or a saved value like {roll}.', { roll: '{{roll}}' })}</p>
          {block.mode !== 'set' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Input label={t('Never below (optional)')} value={block.min ?? ''} onChange={(e) => onChange({ ...block, min: limitValue(e.target.value) })} />
                <Input label={t('Never above (optional)')} value={block.max ?? ''} onChange={(e) => onChange({ ...block, max: limitValue(e.target.value) })} />
              </div>
              <p className="text-xs text-gray-500">{t('A number, or a saved value like {maxhp}.', { maxhp: '{{maxhp}}' })}</p>
            </>
          )}
          <RichTextarea
            label={t('Message after (optional)')}
            rows={2}
            value={block.text ?? ''}
            hint={VARS_HINT}
            onValue={(text) => onChange({ ...block, text: text || undefined })}
          />
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'wait' && (
        <>
          <div className="flex gap-2 items-end">
            <Input
              label={t('Wait for')}
              type="number"
              min={1}
              max={365}
              value={block.amount}
              onChange={(e) => onChange({ ...block, amount: Math.min(365, Math.max(1, Math.floor(Number(e.target.value) || 1))) })}
            />
            <select className={selectClass} value={block.unit} onChange={(e) => onChange({ ...block, unit: e.target.value as typeof block.unit })}>
              {waitUnits.map((u) => (
                <option key={u} value={u}>{t(u)}</option>
              ))}
            </select>
          </div>
          <p className="text-xs text-gray-500">
            {t(
              'The bot goes quiet, then continues from here on its own, e.g. "Still interested?" a day later. If the person sends a command before then, the follow-up is skipped.',
            )}
          </p>
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {(block.type === 'message' || block.type === 'question' || block.type === 'quiz') && otherLanguages.length > 0 && (
        <TranslationFields block={block} languages={otherLanguages} onChange={onChange} />
      )}

      {block.type === 'language' && (
        <>
          <Textarea label={t('Text')} rows={2} value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} />
          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">{t('Languages')}</p>
            <p className="text-xs text-gray-500">
              {t(
                "The first is your main language, the one you write blocks in. Each message, question and quiz then gets boxes for the others. People who haven't picked yet get their Telegram app's language when the bot speaks it.",
              )}
            </p>
            <SortableList
              className="space-y-2"
              items={block.languages}
              getId={(l) => l.code}
              onReorder={(languages) => onChange({ ...block, languages })}
              renderItem={(lang, i, handle) => (
                <div className="flex gap-1 items-center">
                  {handle}
                  <select
                    aria-label={t('Language')}
                    className={`${selectClass} w-40`}
                    value={lang.code}
                    onChange={(e) =>
                      onChange({
                        ...block,
                        languages: block.languages.map((l, j) =>
                          j === i ? { code: e.target.value, label: LANGUAGE_NAMES[e.target.value] ?? e.target.value } : l,
                        ),
                      })
                    }
                  >
                    {Object.entries(LANGUAGE_NAMES)
                      .filter(([code]) => code === lang.code || !block.languages.some((l) => l.code === code))
                      .map(([code, name]) => (
                        <option key={code} value={code}>{name}</option>
                      ))}
                  </select>
                  <Input
                    aria-label={t('Button label')}
                    value={lang.label}
                    onChange={(e) => onChange({ ...block, languages: block.languages.map((l, j) => (j === i ? { ...l, label: e.target.value } : l)) })}
                  />
                  <button
                    className="p-2 text-gray-400 hover:text-red-600 disabled:opacity-30"
                    title={t('Remove language')}
                    disabled={block.languages.length <= 2}
                    onClick={() => onChange({ ...block, languages: block.languages.filter((_, j) => j !== i) })}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            />
            {block.languages.length < 10 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  const code = Object.keys(LANGUAGE_NAMES).find((c) => !block.languages.some((l) => l.code === c))!;
                  onChange({ ...block, languages: [...block.languages, { code, label: LANGUAGE_NAMES[code]! }] });
                }}
              >
                <Plus className="w-3.5 h-3.5" /> {t('Language')}
              </Button>
            )}
          </div>
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'membership' && <MembershipFields block={block} blocks={blocks} onChange={onChange} />}

      {block.type === 'quiz' && (
        <>
          <Textarea label={t('Question')} rows={3} value={block.text} hint={VARS_HINT} onChange={(e) => onChange({ ...block, text: e.target.value })} />
          <div className="space-y-2">
            <p className="text-sm font-medium text-hob-charcoal">{t('Answers')}</p>
            <p className="text-xs text-gray-500">{t('Tick the right one.')}</p>
            <SortableList
              className="space-y-2"
              items={block.options}
              getId={(o) => o.id}
              onReorder={(options) => onChange({ ...block, options })}
              renderItem={(option, i, handle) => (
                <div className="flex gap-1 items-center">
                  {handle}
                  <input
                    type="radio"
                    name={`correct-${block.id}`}
                    aria-label={t('Right answer')}
                    checked={block.correct === option.id}
                    onChange={() => onChange({ ...block, correct: option.id })}
                    className="accent-hob-indigo w-4 h-4 shrink-0"
                  />
                  <Input
                    aria-label={t('Answer')}
                    value={option.label}
                    onChange={(e) =>
                      onChange({ ...block, options: block.options.map((o, j) => (j === i ? { ...o, label: e.target.value } : o)) })
                    }
                  />
                  <button
                    className="p-2 text-gray-400 hover:text-red-600 disabled:opacity-30"
                    title={t('Remove answer')}
                    disabled={block.options.length <= 2}
                    onClick={() => {
                      const options = block.options.filter((_, j) => j !== i);
                      onChange({ ...block, options, correct: block.correct === option.id ? options[0]!.id : block.correct });
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            />
            {block.options.length < 10 && (
              <Button size="sm" variant="ghost" onClick={() => onChange({ ...block, options: [...block.options, { id: newId(), label: t('Another answer') }] })}>
                <Plus className="w-3.5 h-3.5" /> {t('Answer')}
              </Button>
            )}
          </div>
          <Textarea
            label={t('Explanation (optional)')}
            rows={2}
            value={block.explanation ?? ''}
            onChange={(e) => onChange({ ...block, explanation: e.target.value || undefined })}
          />
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={!!block.resetScore}
              onChange={(e) => onChange({ ...block, resetScore: e.target.checked || undefined })}
              className="accent-hob-indigo w-4 h-4"
            />
            {t('First question: start the score from zero')}
          </label>
          <p className="text-xs text-gray-500">
            {t('The bot says whether the answer was right, then moves on. Show the result with {score} of {total}, or use "Check an answer" on score to send people different ways.', {
              score: '{{score}}',
              total: '{{quiz_total}}',
            })}
          </p>
          <GoTo label={t('Then go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'subscribe' && (
        <>
          <Input label={t('Channel or group')} placeholder="@your_channel" value={block.channel} onChange={(e) => onChange({ ...block, channel: e.target.value.trim() })} />
          <Textarea label={t('Message for people who haven\'t joined')} rows={3} value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} />
          <p className="text-xs text-gray-500">
            {t(
              'Your bot must be an admin of the channel to see who\'s in it. People who haven\'t joined get a Join button and an "I\'ve joined" button that checks again.',
            )}
          </p>
          <GoTo label={t('Once they\'ve joined, go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}

      {block.type === 'payment' && (
        <>
          <Input label={t('Title')} value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
          <Textarea label={t('Description')} rows={3} value={block.description} onChange={(e) => onChange({ ...block, description: e.target.value })} />
          <Input
            label={t('Price in Telegram Stars')}
            type="number"
            min={1}
            value={block.amount}
            onChange={(e) => onChange({ ...block, amount: Math.max(1, Math.floor(Number(e.target.value) || 0)) })}
          />
          <GoTo label={t('After payment, go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
        </>
      )}
    </div>
  );
}

/** Comma-separated list input that keeps what's typed (including a trailing comma) while editing. */
function ListInput({
  value,
  onChange,
  normalize = (x) => x,
  ...props
}: {
  label: string;
  value: string[] | undefined;
  onChange: (list: string[] | undefined) => void;
  normalize?: (item: string) => string;
  placeholder?: string;
  hint?: string;
}) {
  const [text, setText] = React.useState((value ?? []).join(', '));
  return (
    <Input
      {...props}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const list = e.target.value
          .split(',')
          .map((x) => normalize(x.trim()))
          .filter(Boolean);
        onChange(list.length ? list : undefined);
      }}
    />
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
  const { t } = useT();
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
      {label}
      <select className={selectClass} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">{t('Nothing (stop here)')}</option>
        {blocks
          .filter((b) => b.id !== self)
          .map((b) => (
            <option key={b.id} value={b.id}>
              {t(BLOCKS[b.type].label)}: {summary(b, t).slice(0, 40)}
            </option>
          ))}
      </select>
    </label>
  );
}

function MembershipFields({
  block,
  blocks,
  onChange,
}: {
  block: Extract<FlowNode, { type: 'membership' }>;
  blocks: FlowNode[];
  onChange: (block: FlowNode) => void;
}) {
  const { id: botId } = useParams<{ id: string }>();
  const { data } = useQuery({
    queryKey: ['channels', botId],
    queryFn: () => channelsApi.list(botId!).then((r) => r.data),
    enabled: !!botId,
  });
  const { t } = useT();
  const chats = (data?.chats ?? []).filter((c) => c.isAdmin);
  return (
    <>
      <Input label={t('Membership name')} maxLength={32} value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} />
      <Textarea label={t('What members get')} rows={3} value={block.description} onChange={(e) => onChange({ ...block, description: e.target.value })} />
      <Input
        label={t('Stars per month')}
        type="number"
        min={1}
        max={10000}
        value={block.amount}
        onChange={(e) => onChange({ ...block, amount: Math.min(10000, Math.max(1, Math.floor(Number(e.target.value) || 1))) })}
      />
      <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
        {t('Members-only channel or group')}
        <select className={selectClass} value={block.chatId ?? ''} onChange={(e) => onChange({ ...block, chatId: e.target.value || undefined })}>
          <option value="">{t('None, just take payments')}</option>
          {chats.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
      </label>
      <p className="text-xs text-gray-500">
        {t(
          'Telegram charges members every 30 days until they cancel. New members get a one-time invite link, and are removed from the chat when they stop paying. They\'re tagged "member", so you can send broadcasts just to them. Make the chat private and make your bot an admin that can invite and ban.',
        )}
      </p>
      <GoTo label={t('After the first payment, go to')} value={block.next} blocks={blocks} self={block.id} onChange={(next) => onChange({ ...block, next })} />
    </>
  );
}

type Translatable = Extract<FlowNode, { type: 'message' | 'question' | 'quiz' }>;

/** Boxes for the block's text and button labels in the bot's other languages. Empty ones fall back to the main text. */
function TranslationFields({ block, languages, onChange }: { block: Translatable; languages: string[]; onChange: (block: FlowNode) => void }) {
  const labels: { id: string; label: string; translations?: Record<string, string> }[] =
    block.type === 'quiz' ? block.options : block.type === 'message' ? (block.buttons ?? []) : [];
  const { t } = useT();
  const setText = (lang: string, value: string) => onChange({ ...block, translations: { ...block.translations, [lang]: value } });
  const setLabel = (itemId: string, lang: string, value: string) => {
    const update = <T extends { id: string; translations?: Record<string, string> }>(items: T[]) =>
      items.map((it) => (it.id === itemId ? { ...it, translations: { ...it.translations, [lang]: value } } : it));
    if (block.type === 'quiz') onChange({ ...block, options: update(block.options) });
    else if (block.type === 'message') onChange({ ...block, buttons: update(block.buttons ?? []) });
  };
  return (
    <details className="rounded-xl border border-gray-200 p-3 space-y-3">
      <summary className="text-sm font-medium text-hob-charcoal cursor-pointer">{t('Translations')}</summary>
      {languages.map((lang) => (
        <div key={lang} className="space-y-2 pt-2">
          <Textarea
            label={LANGUAGE_NAMES[lang] ?? lang}
            rows={3}
            placeholder={block.text}
            value={block.translations?.[lang] ?? ''}
            onChange={(e) => setText(lang, e.target.value)}
          />
          {labels.map((item) => (
            <Input
              key={item.id}
              aria-label={t('{label} in {language}', { label: item.label, language: LANGUAGE_NAMES[lang] ?? lang })}
              placeholder={item.label}
              value={item.translations?.[lang] ?? ''}
              onChange={(e) => setLabel(item.id, lang, e.target.value)}
            />
          ))}
        </div>
      ))}
      <p className="text-xs text-gray-500">{t('Leave a box empty to use the main text.')}</p>
    </details>
  );
}
