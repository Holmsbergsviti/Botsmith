import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { commandsApi, type InlineKeyboardButton } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Spinner from '../components/ui/Spinner';
import SortableList from '../components/ui/SortableList';
import { useT } from '../i18n';

interface KbRow {
  /** Local id so rows can be dragged into a new order */
  id: string;
  buttons: { text: string; callbackData: string; url: string }[];
}

const rowId = () => Math.random().toString(36).slice(2);

export default function CommandFormPage() {
  const { id: botId, cid } = useParams<{ id: string; cid: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useT();
  const isEdit = cid !== undefined;

  const { data: existing, isLoading } = useQuery({
    queryKey: ['command', botId, cid],
    queryFn: () => commandsApi.get(botId!, cid!).then((r) => r.data.command),
    enabled: isEdit && !!botId && !!cid,
  });

  const [trigger, setTrigger] = useState('/');
  const [responseText, setResponseText] = useState('');
  const [rows, setRows] = useState<KbRow[]>([]);
  const [errors, setErrors] = useState<{ trigger?: string; responseText?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing) {
      setTrigger(existing.trigger);
      setResponseText(existing.responseText);
      if (existing.replyMarkup?.inline_keyboard) {
        setRows(
          existing.replyMarkup.inline_keyboard.map((row) =>
            row.map((btn) => ({
              text: btn.text,
              callbackData: btn.callback_data ?? '',
              url: btn.url ?? '',
            })),
          ).map((buttons) => ({ id: rowId(), buttons })),
        );
      }
    }
  }, [existing]);

  const addRow = () => setRows((r) => [...r, { id: rowId(), buttons: [{ text: '', callbackData: '', url: '' }] }]);
  const removeRow = (ri: number) => setRows((r) => r.filter((_, i) => i !== ri));
  const addButton = (ri: number) =>
    setRows((r) =>
      r.map((row, i) =>
        i === ri ? { ...row, buttons: [...row.buttons, { text: '', callbackData: '', url: '' }] } : row,
      ),
    );
  const removeButton = (ri: number, bi: number) =>
    setRows((r) =>
      r.map((row, i) =>
        i === ri ? { ...row, buttons: row.buttons.filter((_, j) => j !== bi) } : row,
      ).filter((row) => row.buttons.length > 0),
    );
  const updateButton = (ri: number, bi: number, field: 'text' | 'callbackData' | 'url', value: string) =>
    setRows((r) =>
      r.map((row, i) =>
        i === ri
          ? { ...row, buttons: row.buttons.map((btn, j) => (j === bi ? { ...btn, [field]: value } : btn)) }
          : row,
      ),
    );

  const buildReplyMarkup = () => {
    if (rows.length === 0) return null;
    const inline_keyboard: InlineKeyboardButton[][] = rows.map((row) =>
      row.buttons
        .filter((b) => b.text.trim())
        .map((b) => {
          const btn: InlineKeyboardButton = { text: b.text };
          if (b.url.trim()) btn.url = b.url.trim();
          else if (b.callbackData.trim()) btn.callback_data = b.callbackData.trim();
          return btn;
        }),
    ).filter((row) => row.length > 0);
    return inline_keyboard.length > 0 ? { inline_keyboard } : null;
  };

  const validate = () => {
    const errs: typeof errors = {};
    if (!trigger || !trigger.startsWith('/') || !/^\/[a-zA-Z0-9_]+$/.test(trigger)) {
      errs.trigger = t('Trigger must start with / and contain only letters, numbers, underscores');
    }
    if (!responseText.trim()) errs.responseText = t('Response text is required');
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        trigger,
        responseText,
        replyMarkup: buildReplyMarkup(),
      };
      if (isEdit) {
        await commandsApi.update(botId!, cid!, payload);
        toast(t('Command updated!'), 'success');
      } else {
        await commandsApi.create(botId!, payload);
        toast(t('Command created!'), 'success');
      }
      navigate(`/bots/${botId}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Failed to save command');
      toast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-hob-cream">
        <Navbar />
        <div className="flex justify-center py-24"><Spinner className="w-10 h-10" /></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo mb-6">
          <ChevronLeft className="w-4 h-4" /> {t('Back to bot')}
        </Link>

        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo mb-8">
          {isEdit ? t('Edit command') : t('New command')}
        </h1>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 space-y-6">
          <Input
            label={t('Trigger')}
            value={trigger}
            onChange={(e) => setTrigger(e.target.value)}
            placeholder="/start"
            error={errors.trigger}
            hint={t('Must start with / (e.g. /help, /menu)')}
          />

          <Textarea
            label={t('Response text')}
            value={responseText}
            onChange={(e) => setResponseText(e.target.value)}
            error={errors.responseText}
            hint={t('Supports Telegram Markdown: *bold*, _italic_, `code`')}
            rows={5}
          />

          {/* Inline Keyboard Builder */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-medium text-hob-charcoal">{t('Inline keyboard (optional)')}</label>
              <Button type="button" variant="ghost" size="sm" onClick={addRow}>
                <Plus className="w-4 h-4" /> {t('Add row')}
              </Button>
            </div>

            {rows.length === 0 && (
              <p className="text-xs text-gray-400 italic">{t('No inline keyboard. Click "Add row" to create buttons.')}</p>
            )}

            <SortableList
              className="space-y-3"
              items={rows}
              getId={(row) => row.id}
              onReorder={setRows}
              renderItem={(row, ri, handle) => (
                <div className="bg-gray-50 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                    <div className="flex items-center gap-1">{handle} {t('Row {n}', { n: ri + 1 })}</div>
                    <button type="button" onClick={() => removeRow(ri)} className="text-red-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {row.buttons.map((btn, bi) => (
                    <div key={bi} className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                      <Input
                        label={bi === 0 ? t('Button text') : undefined}
                        value={btn.text}
                        onChange={(e) => updateButton(ri, bi, 'text', e.target.value)}
                        placeholder={t('Click me')}
                      />
                      <Input
                        label={bi === 0 ? t('Callback data') : undefined}
                        value={btn.callbackData}
                        onChange={(e) => updateButton(ri, bi, 'callbackData', e.target.value)}
                        placeholder="/command"
                      />
                      <div className="flex gap-1 items-end">
                        <Input
                          label={bi === 0 ? t('URL (optional)') : undefined}
                          value={btn.url}
                          onChange={(e) => updateButton(ri, bi, 'url', e.target.value)}
                          placeholder="https://..."
                          className="flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => removeButton(ri, bi)}
                          className="mb-0.5 text-red-400 hover:text-red-600 p-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <Button type="button" variant="ghost" size="sm" onClick={() => addButton(ri)}>
                    <Plus className="w-3.5 h-3.5" /> {t('Add button')}
                  </Button>
                </div>
              )}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Link to={`/bots/${botId}`} className="flex-1">
              <Button variant="ghost" type="button" className="w-full">{t('Cancel')}</Button>
            </Link>
            <Button type="submit" loading={saving} className="flex-1" size="lg">
              {isEdit ? t('Save changes') : t('Create command')}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
