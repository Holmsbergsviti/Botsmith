import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Save, Shield } from 'lucide-react';
import type { GroupSettings } from '@hob/flow';
import { botsApi, groupsApi, type Group } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Textarea from '../components/ui/Textarea';
import Spinner from '../components/ui/Spinner';
import { cn } from '../lib/utils';
import { useT } from '../i18n';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function GroupsPage() {
  const { id: botId } = useParams<{ id: string }>();
  const { t } = useT();
  const { data: bot } = useQuery({ queryKey: ['bot', botId], queryFn: () => botsApi.get(botId!).then((r) => r.data.bot), enabled: !!botId });
  const { data, isLoading } = useQuery({
    queryKey: ['groups', botId],
    queryFn: () => groupsApi.list(botId!).then((r) => r.data.groups),
    enabled: !!botId,
  });
  const groups = data ?? [];
  const [selected, setSelected] = useState('');
  useEffect(() => {
    if (!groups.some((g) => g.id === selected) && groups.length) setSelected(groups[0]!.id);
  }, [groups, selected]);
  const group = groups.find((g) => g.id === selected);
  const handle = `@${bot?.username ?? 'your_bot'}`;

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? t('Bot')}
        </Link>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-hob-indigo" />
            <h1 className="font-serif text-2xl font-bold text-hob-indigo">{t('Groups')}</h1>
          </div>
          <p className="text-sm text-gray-600">
            {t("Your bot can look after a Telegram group: greet newcomers, check they're real people, delete spam, and warn, mute or remove people who break the rules.")}{' '}
            {t('For groups and channels with "Request admin approval" invite links, it can also approve join requests and message the people asking.')}
          </p>
          <div className="rounded-xl bg-gray-50 p-4 text-sm">
            <p className="font-medium text-hob-charcoal mb-1">{t('Add the bot to a group')}</p>
            <ol className="list-decimal pl-5 text-gray-600 space-y-0.5">
              <li>{t('In Telegram, open your group → Add members → {bot}', { bot: handle })}</li>
              <li>{t('Make it an admin, with "Delete messages" and "Ban users" turned on')}</li>
              <li>{t('The group shows up here by itself. Make sure the bot is switched on.')}</li>
              <li>{t("Channels you've connected on the Channels page show up here too, for join requests.")}</li>
            </ol>
          </div>
          {isLoading ? (
            <Spinner />
          ) : groups.length ? (
            <div className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setSelected(g.id)}
                  className={cn(
                    'rounded-full px-3 py-1 text-sm border',
                    g.id === selected ? 'border-hob-indigo bg-hob-indigo text-white' : 'border-gray-200 hover:border-hob-indigo',
                  )}
                >
                  {g.type === 'channel' ? '📢 ' : ''}
                  {g.title}
                  {!g.isAdmin && <span className="ml-1 opacity-70">({t('not admin')})</span>}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">{t('No groups yet.')}</p>
          )}
        </section>

        {group && <GroupSettingsForm key={group.id} botId={botId!} group={group} />}
      </main>
    </div>
  );
}

function GroupSettingsForm({ botId, group }: { botId: string; group: Group }) {
  const { toast } = useToast();
  const { t } = useT();
  const qc = useQueryClient();
  const [s, setS] = useState<GroupSettings>(group.settings);
  const [words, setWords] = useState(group.settings.filters.blockedWords.join(', '));
  const [saving, setSaving] = useState(false);
  const isChannel = group.type === 'channel';
  const set = <K extends keyof GroupSettings>(key: K, value: Partial<GroupSettings[K]>) =>
    setS((prev) => ({ ...prev, [key]: typeof value === 'object' ? { ...(prev[key] as object), ...value } : value }));

  const save = async () => {
    setSaving(true);
    try {
      const blockedWords = words.split(',').map((w) => w.trim()).filter(Boolean);
      await groupsApi.save(botId, group.id, { ...s, filters: { ...s.filters, blockedWords } });
      toast(t('Group settings saved'), 'success');
      qc.invalidateQueries({ queryKey: ['groups', botId] });
    } catch (err) {
      toast(errorMessage(err, t('Could not save')), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-6">
      <h2 className="font-serif text-xl font-bold text-hob-indigo">{group.title}</h2>
      {!group.isAdmin && (
        <p className="rounded-xl bg-amber-50 text-amber-800 text-sm px-4 py-3">{t("The bot isn't an admin here yet, so these settings won't do anything until you make it one.")}</p>
      )}

      {!isChannel && (
        <>
          <Card title={t('Welcome message')} on={s.welcome.enabled} onToggle={(enabled) => set('welcome', { enabled })}>
            <Textarea id="welcome-text" rows={3} value={s.welcome.text} onChange={(e) => set('welcome', { text: e.target.value })} />
            <p className="text-xs text-gray-500">{t("{first_name} becomes the newcomer's name and {group} the group's name.", { first_name: '{{first_name}}', group: '{{group}}' })}</p>
          </Card>

          <Card title={t('Check newcomers are people')} on={s.captcha.enabled} onToggle={(enabled) => set('captcha', { enabled })}>
            <p className="text-sm text-gray-600">{t("New members can't write until they press a button. Anyone who doesn't press it in time is removed (they can join again later).")}</p>
            <Input
              id="captcha-timeout"
              label={t('Minutes to press it')}
              type="number"
              min={1}
              max={60}
              value={s.captcha.timeoutMinutes}
              onChange={(e) => set('captcha', { timeoutMinutes: Math.min(60, Math.max(1, Number(e.target.value) || 1)) })}
            />
          </Card>

          <div className="rounded-xl border border-gray-100 p-4 space-y-3">
            <p className="font-medium text-hob-charcoal">{t('Delete spam')}</p>
            <Check label={t('Delete messages with links')} checked={s.filters.deleteLinks} onChange={(deleteLinks) => set('filters', { deleteLinks })} />
            <Check label={t('Delete forwarded messages')} checked={s.filters.deleteForwards} onChange={(deleteForwards) => set('filters', { deleteForwards })} />
            <Input id="blocked-words" label={t('Blocked words (comma separated)')} placeholder={t('casino, crypto giveaway')} value={words} onChange={(e) => setWords(e.target.value)} />
            <p className="text-xs text-gray-500">{t("Admins' messages are never deleted.")}</p>
          </div>

          <div className="rounded-xl border border-gray-100 p-4 space-y-3">
            <p className="font-medium text-hob-charcoal">{t('Warnings')}</p>
            <Check label={t('Warn people whose message was deleted')} checked={s.warnings.warnOnFilter} onChange={(warnOnFilter) => set('warnings', { warnOnFilter })} />
            <div className="flex flex-wrap gap-3 items-end">
              <Input
                id="warn-limit"
                label={t('After this many warnings')}
                type="number"
                min={1}
                max={10}
                value={s.warnings.limit}
                onChange={(e) => set('warnings', { limit: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })}
              />
              <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
                {t('Then')}
                <select
                  id="warn-action"
                  value={s.warnings.action}
                  onChange={(e) => set('warnings', { action: e.target.value as 'mute' | 'ban' })}
                  className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white"
                >
                  <option value="mute">{t('Mute for 24 hours')}</option>
                  <option value="ban">{t('Remove from the group')}</option>
                </select>
              </label>
            </div>
            <p className="text-xs text-gray-500">
              {t("Admins can reply to someone's message with /warn, /unwarn, /mute, /unmute or /ban.")}
            </p>
            {group.warnings.length > 0 && (
              <div className="text-sm">
                <p className="text-gray-500 mb-1">{t('Warned now')}</p>
                <ul className="space-y-0.5">
                  {group.warnings.map((w) => (
                    <li key={w.id}>{w.name}: {t('{used} of {limit}', { used: w.count, limit: s.warnings.limit })}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-gray-100 p-4 space-y-2">
            <p className="font-medium text-hob-charcoal">{t('Rules')}</p>
            <Textarea id="group-rules" rows={4} value={s.rules} onChange={(e) => set('rules', e.target.value as never)} />
            <p className="text-xs text-gray-500">{t('Anyone can send /rules in the group to see these.')}</p>
          </div>
        </>
      )}

      <div className="rounded-xl border border-gray-100 p-4 space-y-3">
        <p className="font-medium text-hob-charcoal">{t('Join requests')}</p>
        <p className="text-sm text-gray-600">{t('For invite links with "Request admin approval" turned on.')}</p>
        <Check
          label={t('Approve everyone who asks to join')}
          checked={s.joinRequests.autoApprove}
          onChange={(autoApprove) => set('joinRequests', { autoApprove })}
        />
        <Textarea
          id="join-message"
          label={t('Private message to people who ask (optional)')}
          rows={3}
          placeholder={t('Hi {first_name}! Thanks for asking to join {group}.', { first_name: '{{first_name}}', group: '{{group}}' })}
          value={s.joinRequests.message}
          onChange={(e) => set('joinRequests', { message: e.target.value })}
        />
        <p className="text-xs text-gray-500">{t('Telegram lets bots message people who ask to join, even if they never started your bot.')}</p>
      </div>

      <Button onClick={save} loading={saving}>
        <Save className="w-4 h-4" /> {t('Save')}
      </Button>
    </section>
  );
}

function Card({ title, on, onToggle, children }: { title: string; on: boolean; onToggle: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-100 p-4 space-y-3">
      <Check label={title} bold checked={on} onChange={onToggle} />
      {on && children}
    </div>
  );
}

function Check({ label, checked, onChange, bold }: { label: string; checked: boolean; onChange: (v: boolean) => void; bold?: boolean }) {
  return (
    <label className={cn('flex items-center gap-2 text-sm', bold ? 'font-medium text-hob-charcoal' : 'text-gray-700')}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-hob-indigo w-4 h-4" />
      {label}
    </label>
  );
}
