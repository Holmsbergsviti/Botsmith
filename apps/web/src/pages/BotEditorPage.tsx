import React, { useEffect, useState } from 'react';
import { useConfirm } from '../context/ConfirmContext';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Eraser, HelpCircle, Plus, Pencil, Trash2, Zap, ZapOff, Settings, ChevronLeft, Users, MessageSquare, Workflow, ClipboardList, Smartphone, Inbox, Megaphone, Bell, Copy, Radio, Shield, Gift, Sparkles, Crown, BarChart3, AtSign } from 'lucide-react';
import { botsApi, commandsApi, type Command } from '../lib/api';
import SortableList from '../components/ui/SortableList';
import { isTyping } from '../lib/useHistory';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';
import InfoTip from '../components/InfoTip';
import ImageField from '../components/ImageField';
import PublishDialog from '../components/PublishDialog';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import NewBadge from '../components/NewBadge';
import ResetDataDialog from '../components/ResetDataDialog';
import BotGuide from '../components/BotGuide';
import Textarea from '../components/ui/Textarea';
import Spinner from '../components/ui/Spinner';
import { useT, withNodes } from '../i18n';

export default function BotEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { t, tMessage } = useT();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: botData, isLoading: loadingBot } = useQuery({
    queryKey: ['bot', id],
    queryFn: () => botsApi.get(id!).then((r) => r.data.bot),
    enabled: !!id,
  });

  const { data: commandsData, isLoading: loadingCmds } = useQuery({
    queryKey: ['commands', id],
    queryFn: () => commandsApi.list(id!).then((r) => r.data.commands),
    enabled: !!id,
  });

  const { data: stats } = useQuery({
    queryKey: ['stats', id],
    queryFn: () => botsApi.stats(id!).then((r) => r.data),
    enabled: !!id,
  });

  // The dashboard's Publish button arrives here as ?publish=1
  const [searchParams] = useSearchParams();
  const [publishing, setPublishing] = useState(searchParams.get('publish') === '1');
  const [editSettings, setEditSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ name: '', welcomeMessage: '', description: '', shortDescription: '', avatarUrl: '' });
  const [savingSettings, setSavingSettings] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [resetting, setResetting] = useState(false);
  // The quick guide shows until it is hidden; the choice is remembered per bot (or ?guide=1 opens it)
  const [guide, setGuide] = useState(() => {
    if (searchParams.get('guide') === '1') return true;
    try {
      return localStorage.getItem(`hob_guide_${id}`) !== 'hidden';
    } catch {
      return true;
    }
  });
  const setGuideShown = (shown: boolean) => {
    setGuide(shown);
    try {
      localStorage.setItem(`hob_guide_${id}`, shown ? 'shown' : 'hidden');
    } catch {
      // the choice just isn't remembered
    }
  };

  const openSettings = () => {
    if (!botData) return;
    setSettingsForm({
      name: botData.name,
      welcomeMessage: botData.welcomeMessage,
      description: botData.description ?? '',
      shortDescription: botData.shortDescription ?? '',
      avatarUrl: botData.avatarUrl ?? '',
    });
    setEditSettings(true);
  };

  const saveSettings = async () => {
    setSavingSettings(true);
    try {
      const { data } = await botsApi.update(id!, {
        name: settingsForm.name,
        welcomeMessage: settingsForm.welcomeMessage,
        description: settingsForm.description,
        shortDescription: settingsForm.shortDescription,
        avatarUrl: settingsForm.avatarUrl.trim() || null,
      });
      qc.invalidateQueries({ queryKey: ['bot', id] });
      qc.invalidateQueries({ queryKey: ['bots'] });
      setEditSettings(false);
      // Telegram can refuse a change (a name can only change so often): the rest is saved, and this says what was not
      if (data.warning) toast(tMessage(data.warning), 'info');
      else toast(t('Settings saved!'), 'success');
    } catch {
      toast(t('Failed to save settings'), 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleActive = async () => {
    if (!botData) return;
    setToggling(true);
    try {
      if (botData.isActive) {
        await botsApi.pause(id!);
        toast(t('Bot paused'), 'info');
      } else {
        await botsApi.activate(id!);
        toast(t('Bot activated! 🚀'), 'success');
      }
      qc.invalidateQueries({ queryKey: ['bot', id] });
      qc.invalidateQueries({ queryKey: ['bots'] });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Something went wrong. Please try again.');
      toast(msg, 'error');
    } finally {
      setToggling(false);
    }
  };

  const deleteCommand = useMutation({
    mutationFn: (cid: string) => commandsApi.delete(id!, cid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['commands', id] });
      toast(t('Command deleted'), 'info');
    },
    onError: () => toast(t('Failed to delete command'), 'error'),
  });

  const deleteBot = async () => {
    const shared = !!botData?.shared;
    const ok = await confirm({
      message: shared
        ? t('Remove this bot from your account? It keeps working, and the account that shared it keeps it.')
        : t('Deleting {name} also deletes its flow, Mini App, people and messages. This cannot be undone.', { name: botData?.name ?? '' }),
      confirmLabel: shared ? t('Remove bot') : t('Delete bot'),
      danger: true,
      // Removing a shared bot leaves it running, so only a real delete needs the name typed
      requireText: shared ? undefined : botData?.name,
    });
    if (!ok) return;
    try {
      await botsApi.delete(id!);
      // Drop it from the list now, so the dashboard doesn't show it while the list reloads
      qc.removeQueries({ queryKey: ['bot', id] });
      qc.setQueryData<{ id: string }[]>(['bots'], (list) => list?.filter((b) => b.id !== id));
      qc.invalidateQueries({ queryKey: ['me'] });
      toast(shared ? t('Removed from your account') : t('Bot deleted'), 'info');
      navigate('/dashboard');
    } catch {
      toast(t('Failed to delete bot'), 'error');
    }
  };

  if (loadingBot) {
    return (
      <div className="min-h-screen bg-hob-cream">
        <Navbar />
        <div className="flex justify-center py-24"><Spinner className="w-10 h-10" /></div>
      </div>
    );
  }

  if (!botData) {
    return (
      <div className="min-h-screen bg-hob-cream">
        <Navbar />
        <div className="max-w-2xl mx-auto px-6 py-20 text-center">
          <p className="text-gray-500">{t('Bot not found.')}</p>
          <Link to="/dashboard"><Button className="mt-4">{t('Back to dashboard')}</Button></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-hob-cream">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Breadcrumb */}
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-hob-indigo mb-4 sm:mb-6">
          <ChevronLeft className="w-4 h-4" /> {t('Your bots')}
        </Link>

        {/* Bot header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-10">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <BotAvatar avatarUrl={botData.avatarUrl} username={botData.username} />
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-hob-indigo break-words">{botData.name}</h1>
                {botData.practice ? (
                  <Badge variant="category">{t('Draft')}</Badge>
                ) : (
                  <Badge variant={botData.isActive ? 'active' : 'inactive'}>
                    {botData.isActive ? t('Active') : t('Paused')}
                  </Badge>
                )}
              </div>
              {botData.username && (
                <a
                  href={`https://t.me/${botData.username}`}
                  target="_blank"
                  rel="noreferrer"
                  title={t('Open in Telegram')}
                  className="inline-block text-gray-400 text-sm hover:text-hob-indigo hover:underline"
                >
                  @{botData.username}
                </a>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setGuideShown(!guide)} aria-pressed={guide}>
              <HelpCircle className="w-4 h-4" /> {t('Guide')}
            </Button>
            <Button variant="ghost" size="sm" onClick={openSettings}>
              <Settings className="w-4 h-4" /> {t('Settings')}
            </Button>
            {!botData.practice && (
              <Button
                variant={botData.isActive ? 'danger' : 'primary'}
                size="sm"
                loading={toggling}
                onClick={toggleActive}
              >
                {botData.isActive ? <><ZapOff className="w-4 h-4" /> {t('Pause')}</> : <><Zap className="w-4 h-4" /> {t('Activate')}</>}
              </Button>
            )}
          </div>
        </div>

        {resetting && <ResetDataDialog botId={botData.id} preselect={['submissions', 'chats', 'stats']} onClose={() => setResetting(false)} />}
        {botData.keyProblem && <KeyProblemBanner botId={botData.id} />}
        {(botData.autoPaused || (botData.isActive && botData.pausesAt)) && (
          <IdleBanner paused={!!botData.autoPaused && !botData.isActive} pausesAt={botData.pausesAt} onRestart={toggleActive} restarting={toggling} />
        )}
        {botData.practice && <DraftBanner onPublish={() => setPublishing(true)} />}
        {publishing && <PublishDialog botId={id!} onClose={() => setPublishing(false)} />}

        {botData.duplicateOf && (
          <DuplicateBanner
            liveName={botData.duplicateOf.name}
            yours={botData.duplicateOf.yours}
            onMerge={async () => {
              const ok = await confirm({
                message: t('Delete this copy and use the live one? Anything you changed only in this copy will be lost.'),
                confirmLabel: t('Delete this copy'),
                danger: true,
              });
              if (!ok) return;
              try {
                const { data } = await botsApi.merge(id!);
                toast(t('Done! You now work on the live copy.'), 'success');
                qc.invalidateQueries({ queryKey: ['bots'] });
                navigate(`/bots/${data.bot.id}`);
              } catch {
                toast(t('Could not switch. Try again.'), 'error');
              }
            }}
          />
        )}
        {!botData.duplicateOf && (botData.shared || (botData.memberCount ?? 0) > 0) && (
          <p className="mb-6 text-sm text-gray-500 flex items-center gap-2">
            <Users className="w-4 h-4" />
            {botData.shared
              ? t('Shared with you: another account added this bot first. You both edit the same bot.')
              : botData.memberCount === 1
                ? t('Shared with 1 other account that added this bot too. You both edit the same bot.')
                : t('Shared with {count} other accounts that added this bot too. You all edit the same bot.', { count: botData.memberCount ?? 0 })}
          </p>
        )}

        {/* Settings panel (inline) */}
        {editSettings && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 mb-8">
            <h2 className="font-serif text-xl font-bold text-hob-indigo mb-5">{t('Bot settings')}</h2>
            <div className="space-y-4">
              <Input
                label={t('Bot name')}
                value={settingsForm.name}
                onChange={(e) => setSettingsForm((s) => ({ ...s, name: e.target.value }))}
              />
              <Textarea
                label={t('Welcome message')}
                value={settingsForm.welcomeMessage}
                onChange={(e) => setSettingsForm((s) => ({ ...s, welcomeMessage: e.target.value }))}
                rows={3}
              />
              <div className="space-y-3 rounded-2xl border border-gray-100 bg-gray-50/60 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-hob-charcoal">{t('Start screen')}</h3>
                  <p className="text-xs text-gray-500">
                    {botData.practice
                      ? t('What people see in Telegram before they press Start. It is sent to Telegram when you publish.')
                      : t('What people see in Telegram before they press Start. Saving updates it in Telegram.')}
                  </p>
                </div>
                <Textarea
                  label={t('Text in the empty chat')}
                  value={settingsForm.description}
                  maxLength={512}
                  rows={4}
                  placeholder={t('What can this bot do? For example: Book a haircut, see prices and opening hours.')}
                  hint={t('{count} of 512. Leave empty to keep the text Telegram shows.', { count: settingsForm.description.length })}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, description: e.target.value }))}
                />
                <Textarea
                  label={t('Short line on the bot profile')}
                  value={settingsForm.shortDescription}
                  maxLength={120}
                  rows={2}
                  hint={t('{count} of 120. Shown on the bot\'s profile and when it is shared.', { count: settingsForm.shortDescription.length })}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, shortDescription: e.target.value }))}
                />
                <ImageField
                  label={t('Profile picture')}
                  value={settingsForm.avatarUrl}
                  onValue={(avatarUrl) => setSettingsForm((s) => ({ ...s, avatarUrl }))}
                  hint={t('The round picture at the top of the chat. A JPG or PNG, square works best.')}
                />
                <p className="text-xs text-gray-500">
                  {t('The big picture above the text can only be changed in BotFather: send /setdescriptionpic to')}{' '}
                  <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="font-semibold text-hob-indigo underline">@BotFather</a>.
                </p>
                {/* How it looks in Telegram */}
                <div className="mx-auto max-w-xs rounded-2xl bg-[#17212b] p-3 text-white" aria-hidden>
                  <div className="overflow-hidden rounded-xl bg-[#1f2c3a]">
                    <div className="flex h-16 items-center justify-center bg-gradient-to-br from-green-200 to-green-500 text-2xl font-bold text-white/90">&lt;/&gt;</div>
                    <div className="space-y-1 p-3 text-sm">
                      <p className="font-semibold">{t('What can this bot do?')}</p>
                      <p className="whitespace-pre-wrap text-white/80">{settingsForm.description.trim() || t("Telegram's own text")}</p>
                    </div>
                  </div>
                  <div className="mt-2 rounded-full bg-sky-500 py-1.5 text-center text-sm font-semibold">{t('Start')}</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button variant="ghost" onClick={() => setEditSettings(false)}>{t('Cancel')}</Button>
                <Button onClick={saveSettings} loading={savingSettings}>{t('Save changes')}</Button>
                {!botData.shared && (
                  <Button variant="ghost" onClick={() => setResetting(true)} className="sm:ml-auto">
                    <Eraser className="w-4 h-4" /> {t('Start fresh')}
                  </Button>
                )}
                <Button variant="danger" onClick={deleteBot} className={botData.shared ? 'sm:ml-auto' : ''}>
                  <Trash2 className="w-4 h-4" /> {botData.shared ? t('Remove from my account') : t('Delete bot')}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6 sm:mb-10">
            <StatCard icon={<Users className="w-5 h-5" />} label={t('People')} value={stats.totalUsers} />
            <StatCard icon={<MessageSquare className="w-5 h-5" />} label={t('Messages today')} value={stats.messagesToday} />
            <StatCard icon={<MessageSquare className="w-5 h-5" />} label={t('This week')} value={stats.messagesThisWeek} />
          </div>
        )}

        {guide && <BotGuide botId={botData.id} practice={!!botData.practice} onPublish={() => setPublishing(true)} onClose={() => setGuideShown(false)} />}

        {/* Builders: the main things you do with a bot. Two cards, same look. */}
        <div className="grid md:grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8">
          <BuilderCard
            icon={<Workflow className="w-5 h-5" />}
            title={t('Flow builder')}
            text={t('Menus, questions, quizzes, forms and payments, step by step.')}
            to={`/bots/${id}/flow`}
            action={t('Open flow builder')}
          />
          <BuilderCard
            icon={<Smartphone className="w-5 h-5" />}
            title={t('Mini App')}
            text={t('A page that opens inside Telegram: products, forms, a goal bar and a leaderboard.')}
            to={`/bots/${id}/app`}
            action={t('Open app builder')}
          />
        </div>

        <NextStep practice={!!botData.practice} username={botData.username} onPublish={() => setPublishing(true)} flowPath={`/bots/${id}/flow`} />

        {/* Tools in four groups; a draft only gets Build, the rest needs a live bot */}
        <ToolGroup title={t('Build')}>
          <QuickLink to={`/bots/${id}/ai`} icon={<Sparkles className="w-5 h-5" />} title={t('AI answers')} text={t('Answer questions from your business info')} />
        </ToolGroup>
        {botData.practice ? (
          <p className="text-sm text-gray-500 mb-6 sm:mb-8">{t('Talking to people, growing and results unlock when you publish your bot.')}</p>
        ) : (
          <>
            <ToolGroup title={t('Talk')}>
              <QuickLink to={`/bots/${id}/inbox`} icon={<Inbox className="w-5 h-5" />} title={t('Inbox')} text={t('Read chats and reply as a person')} badge={botData.news?.inbox} />
              <QuickLink to={`/bots/${id}/broadcasts`} icon={<Megaphone className="w-5 h-5" />} title={t('Broadcasts')} text={t('Message everyone, or one tag')} />
              <QuickLink to={`/bots/${id}/channels`} icon={<Radio className="w-5 h-5" />} title={t('Channels')} text={t('Post and schedule to your channels')} />
            </ToolGroup>
            <ToolGroup title={t('Grow')}>
              <QuickLink to={`/bots/${id}/groups`} icon={<Shield className="w-5 h-5" />} title={t('Groups')} text={t('Welcome, captcha and anti-spam')} />
              <QuickLink to={`/bots/${id}/growth`} icon={<Gift className="w-5 h-5" />} title={t('Giveaways & referrals')} text={t('Grow your audience')} />
              <QuickLink to={`/bots/${id}/members`} icon={<Crown className="w-5 h-5" />} title={t('Paid members')} text={t('Monthly Stars subscriptions')} />
              <QuickLink to={`/bots/${id}/inline`} icon={<AtSign className="w-5 h-5" />} title={t('Answers in any chat')} text={t('Answers people get by typing @your bot')} />
            </ToolGroup>
            <ToolGroup title={t('Results')}>
              <QuickLink to={`/bots/${id}/analytics`} icon={<BarChart3 className="w-5 h-5" />} title={t('Analytics')} text={t('New people, activity, Stars, top blocks')} />
              <QuickLink to={`/bots/${id}/submissions`} icon={<ClipboardList className="w-5 h-5" />} title={t('Submissions')} text={t('Leads, orders and payments')} badge={botData.news?.submissions} />
            </ToolGroup>
          </>
        )}

        {!botData.practice && <NotificationsCard
          linked={!!botData.adminLinked}
          code={botData.adminLinkCode}
          username={botData.username}
          onUnlink={async () => {
            await botsApi.unlinkAdmin(id!);
            qc.invalidateQueries({ queryKey: ['bot', id] });
            toast(t('Notifications turned off'), 'info');
          }}
        />}

        {/* Commands: the flow builder covers most needs, so the plain list is tucked away */}
        {!!commandsData && commandsData.length > 0 && (
        <details className="group" open>
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2 select-none">
            {t('Advanced: text commands')}
          </summary>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-gray-100">
            <h2 className="font-serif text-xl font-bold text-hob-indigo flex items-center gap-2">
              {t('Commands')}
              <InfoTip>{t('A command is a word starting with / that people type to get a fixed reply, like /prices. The flow builder can do the same and more.')}</InfoTip>
            </h2>
            <Link to={`/bots/${id}/flow`}>
              <Button size="sm" variant="secondary">
                <Workflow className="w-4 h-4" /> {t('Move them in the flow builder')}
              </Button>
            </Link>
          </div>
          <p className="px-4 sm:px-6 py-3 text-sm text-gray-500 border-b border-gray-100">{t('Your older text commands live in the flow builder now.')}</p>

          {loadingCmds ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : !commandsData || commandsData.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="mb-4">{t('No commands yet. Add your first command!')}</p>
              <Link to={`/bots/${id}/commands/new`}>
                <Button size="sm"><Plus className="w-4 h-4" /> {t('Add command')}</Button>
              </Link>
            </div>
          ) : (
            <CommandList
              botId={id!}
              commands={commandsData}
              onDelete={(cid) => deleteCommand.mutate(cid)}
              onReorder={async (ordered) => {
                // Show the new order straight away, then save it
                qc.setQueryData(['commands', id], ordered);
                try {
                  await commandsApi.reorder(id!, ordered.map((c) => c.id));
                } catch {
                  toast(t('Could not save the new order'), 'error');
                  qc.invalidateQueries({ queryKey: ['commands', id] });
                }
              }}
            />
          )}
        </div>
        </details>
        )}
      </main>
    </div>
  );
}

function BuilderCard({ icon, title, text, to, action }: { icon: React.ReactNode; title: string; text: string; to: string; action: string }) {
  return (
    <div className="bg-white border border-gray-100 shadow-sm rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="bg-hob-indigo/10 text-hob-indigo p-2.5 rounded-xl">{icon}</div>
        <h2 className="font-serif text-xl font-bold text-hob-indigo">{title}</h2>
      </div>
      <p className="text-sm text-gray-500 flex-1">{text}</p>
      <Link to={to}>
        <Button size="sm" className="w-full sm:w-auto">
          {action}
        </Button>
      </Link>
    </div>
  );
}

/** The bot's profile picture (a gear until it has one), linking to the bot in Telegram once it has a username */
function BotAvatar({ avatarUrl, username }: { avatarUrl?: string; username?: string }) {
  const { t } = useT();
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [avatarUrl]);
  const picture = avatarUrl && !broken;
  const face = (
    <div className="hidden sm:flex shrink-0 w-16 h-16 items-center justify-center overflow-hidden bg-hob-indigo/10 text-hob-indigo rounded-2xl">
      {picture ? <img src={avatarUrl} alt="" onError={() => setBroken(true)} className="w-full h-full object-cover" /> : <Settings className="w-6 h-6" />}
    </div>
  );
  if (!username) return face;
  return (
    <a href={`https://t.me/${username}`} target="_blank" rel="noreferrer" title={t('Open in Telegram')} className="hover:opacity-80 transition-opacity">
      {face}
    </a>
  );
}

function ToolGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">{title}</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4 mb-6 sm:mb-8">{children}</div>
    </>
  );
}

/** One thing to do at a time: test and publish while a draft, then share the link. */
function NextStep({ practice, username, onPublish, flowPath }: { practice: boolean; username?: string; onPublish: () => void; flowPath: string }) {
  const { t } = useT();
  const { toast } = useToast();
  const link = username ? `https://t.me/${username}` : '';
  return (
    <div className="mb-6 rounded-2xl bg-white border border-hob-indigo/20 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-hob-indigo">{t('Next step')}</p>
        <p className="font-semibold text-hob-charcoal">{practice ? t('Try your bot in the test chat, then publish it') : t('Share your bot link')}</p>
      </div>
      {practice ? (
        <div className="flex gap-2">
          <Link to={flowPath}>
            <Button size="sm" variant="ghost">{t('Test it')}</Button>
          </Link>
          <Button size="sm" onClick={onPublish}>{t('Publish')}</Button>
        </div>
      ) : (
        link && (
          <Button
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                toast(t('Link copied'), 'success');
              } catch {
                toast(link, 'info');
              }
            }}
          >
            <Copy className="w-4 h-4" /> {t('Copy link')}
          </Button>
        )
      )}
    </div>
  );
}

/** A draft bot: build and test freely; the bot key is only asked for when publishing. */
/** Free bots pause after a month without use: says it is about to happen, or that it did, and how to undo it. */
function IdleBanner({ paused, pausesAt, onRestart, restarting }: { paused: boolean; pausesAt?: string | null; onRestart: () => void; restarting: boolean }) {
  const { t, locale } = useT();
  return (
    <div role="status" className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1">
        <p className="font-semibold text-amber-900">
          {paused
            ? t('Paused: nobody used this bot for 30 days')
            : t('This bot will pause on {date}', { date: new Date(pausesAt!).toLocaleDateString(locale, { dateStyle: 'long' }) })}
        </p>
        <p className="text-sm text-amber-900/80">
          {paused
            ? t('Free bots pause when they sit unused for a month. Restart it any time, or switch to Grow so bots never pause.')
            : t('Nobody has used it for a while. Message it or edit it to keep it running, or switch to Grow so it never pauses.')}
        </p>
      </div>
      <div className="flex gap-2">
        {paused && (
          <Button size="sm" onClick={onRestart} loading={restarting}>
            <Zap className="w-4 h-4" /> {t('Restart bot')}
          </Button>
        )}
        <Link to="/account#plan">
          <Button size="sm" variant="ghost">{t('See Grow')}</Button>
        </Link>
      </div>
    </div>
  );
}

/** Telegram rejects the bot's key (revoked or changed in @BotFather): the bot can't answer anyone until a new one is pasted. */
function KeyProblemBanner({ botId }: { botId: string }) {
  const { t } = useT();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [key, setKey] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await botsApi.updateKey(botId, key);
      setKey('');
      qc.invalidateQueries({ queryKey: ['bot', botId] });
      qc.invalidateQueries({ queryKey: ['bots'] });
      toast(t('New key saved. Your bot is answering again.'), 'success');
    } catch (err) {
      toast((err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? t('Could not save the key'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5">
      <p className="flex items-center gap-2 font-semibold text-red-800">
        <AlertTriangle className="w-5 h-5 shrink-0" /> {t("Telegram no longer accepts this bot's key")}
      </p>
      <p className="mt-1 text-sm text-red-900/80">
        {t("The key was probably revoked or changed in @BotFather, so the bot can't answer anyone right now. In @BotFather open this bot, choose API Token and copy the new key, then paste it here.")}
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Input aria-label={t('New bot key')} placeholder="123456789:AA…" value={key} onChange={(e) => setKey(e.target.value)} />
        <Button size="sm" variant="danger" loading={saving} disabled={!key.trim()} onClick={save} className="sm:shrink-0">
          {t('Save new key')}
        </Button>
      </div>
    </div>
  );
}

function DraftBanner({ onPublish }: { onPublish: () => void }) {
  const { t } = useT();
  const { user } = useAuth();
  return (
    <div className="mb-6 rounded-2xl border border-hob-gold/40 bg-hob-gold/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1">
        <p className="font-semibold text-hob-charcoal">{t('This bot is a draft')}</p>
        <p className="text-sm text-gray-600">{t('Build it and try it in the test chat. Nothing reaches Telegram until you publish.')}</p>
        {user?.isGuest && <p className="text-sm text-gray-600 mt-1">{t('You have not signed up yet. When you publish, you make a free account and your draft comes with you.')}</p>}
      </div>
      <Button size="sm" onClick={onPublish}>
        <Zap className="w-4 h-4" /> {t('Publish to Telegram')}
      </Button>
    </div>
  );
}

/** A second copy of a Telegram bot that's also in Botsmith elsewhere: only the live copy gets messages. */
function DuplicateBanner({ liveName, yours, onMerge }: { liveName: string; yours: boolean; onMerge: () => void }) {
  const { t } = useT();
  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5 space-y-3">
      <p className="font-semibold text-amber-900">{t('This is a second copy of the same Telegram bot')}</p>
      <p className="text-sm text-amber-900/80">
        {withNodes(
          yours
            ? t('The bot was added to Botsmith twice. Telegram only talks to one copy, {live}, so changes made here never reach your bot. Switch to the live copy to work on the bot everyone sees.')
            : t('The bot was added to Botsmith twice, once from another account. Telegram only talks to one copy, {live}, so changes made here never reach your bot. Switch to the live copy to work on the bot everyone sees; it will be shared with you.'),
          { live: <strong>{liveName}</strong> },
        )}
      </p>
      <Button size="sm" onClick={onMerge}>
        {t('Use the live copy')}
      </Button>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 sm:p-4 flex items-center gap-3">
      <div className="hidden sm:block bg-hob-indigo/10 text-hob-indigo p-2 rounded-lg">{icon}</div>
      <div className="min-w-0">
        <p className="text-xl sm:text-2xl font-bold text-hob-charcoal tabular-nums">{value}</p>
        <p className="text-[11px] sm:text-xs text-gray-500 leading-tight">{label}</p>
      </div>
    </div>
  );
}

function QuickLink({ to, icon, title, text, badge }: { to: string; icon: React.ReactNode; title: string; text: string; badge?: number }) {
  return (
    <Link
      to={to}
      className="relative bg-white rounded-2xl border border-gray-100 shadow-sm p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 hover:border-hob-indigo transition-colors"
    >
      <NewBadge count={badge} className="absolute right-3 top-3" />
      <div className="self-start sm:self-auto bg-hob-indigo/10 text-hob-indigo p-2 sm:p-2.5 rounded-xl">{icon}</div>
      <div className="min-w-0">
        <p className="font-semibold text-sm sm:text-base text-hob-charcoal leading-tight">{title}</p>
        {/* On phones the title says enough */}
        <p className="hidden sm:block text-xs text-gray-500">{text}</p>
      </div>
    </Link>
  );
}

function NotificationsCard({
  linked,
  code,
  username,
  onUnlink,
}: {
  linked: boolean;
  code?: string;
  username?: string;
  onUnlink: () => Promise<void>;
}) {
  const { toast } = useToast();
  const { t } = useT();
  const command = `/admin ${code ?? ''}`;
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-8 flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="bg-orange-100 text-orange-700 p-2.5 rounded-xl self-start">
        <Bell className="w-5 h-5" />
      </div>
      <div className="flex-1 text-sm">
        <p className="font-semibold text-hob-charcoal">{t('Notifications in Telegram')}</p>
        {linked ? (
          <p className="text-gray-500">{t('On. Your bot messages you about new leads, hand-offs and Mini App orders.')}</p>
        ) : (
          <p className="text-gray-500">
            {withNodes(t('Get alerts from your own bot. Open {bot} in Telegram and send: {command}'), {
              bot: username ? <strong>@{username}</strong> : t('your bot'),
              command: <code className="bg-gray-100 rounded px-1.5 py-0.5 text-hob-indigo">{command}</code>,
            })}
          </p>
        )}
      </div>
      {linked ? (
        <Button size="sm" variant="ghost" onClick={() => void onUnlink()}>
          {t('Turn off')}
        </Button>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            void navigator.clipboard.writeText(command);
            toast(t('Copied. Paste it into your bot chat.'), 'info');
          }}
        >
          <Copy className="w-3.5 h-3.5" /> {t('Copy')}
        </Button>
      )}
    </div>
  );
}

/**
 * Commands you can drag into order. Click a row to select it, then press
 * Delete to remove it or Enter to edit it; double-click also opens it.
 */
function CommandList({
  botId,
  commands,
  onDelete,
  onReorder,
}: {
  botId: string;
  commands: Command[];
  onDelete: (id: string) => void;
  onReorder: (commands: Command[]) => void;
}) {
  const navigate = useNavigate();
  const { t } = useT();
  const confirm = useConfirm();
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected || isTyping(e)) return;
      const cmd = commands.find((c) => c.id === selected);
      if (!cmd) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        void confirm({ message: t('Delete {name}?', { name: cmd.trigger }), confirmLabel: t('Delete'), danger: true }).then((ok) => {
          if (!ok) return;
          onDelete(cmd.id);
          setSelected(null);
        });
      } else if (e.key === 'Enter') {
        navigate(`/bots/${botId}/commands/${cmd.id}/edit`);
      } else if (e.key === 'Escape') {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, commands, botId, navigate, onDelete, t]);

  return (
    <>
      <SortableList
        className="divide-y divide-gray-50"
        items={commands}
        getId={(c) => c.id}
        onReorder={onReorder}
        renderItem={(cmd, _i, handle) => (
          <div
            onClick={() => setSelected(cmd.id)}
            onDoubleClick={() => navigate(`/bots/${botId}/commands/${cmd.id}/edit`)}
            className={`flex items-center gap-3 pl-3 pr-6 py-4 cursor-pointer transition-colors ${
              selected === cmd.id ? 'bg-hob-indigo/5 ring-1 ring-inset ring-hob-indigo/30' : 'bg-white hover:bg-gray-50'
            }`}
          >
            {handle}
            <code className="bg-hob-indigo/10 text-hob-indigo text-sm px-2.5 py-1 rounded-lg font-mono shrink-0">{cmd.trigger}</code>
            <p className="text-sm text-gray-600 flex-1 truncate">{cmd.responseText}</p>
            {cmd.replyMarkup && <Badge variant="default">{t('Has buttons')}</Badge>}
            <div className="flex gap-2 shrink-0">
              <Link to={`/bots/${botId}/commands/${cmd.id}/edit`} onClick={(e) => e.stopPropagation()}>
                <Button variant="ghost" size="sm" title={t('Edit')}>
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
              </Link>
              <Button
                variant="danger"
                size="sm"
                title={t('Delete')}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(cmd.id);
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      />
      <p className="px-4 sm:px-6 py-3 text-xs text-gray-400 border-t border-gray-50">
        {t('Drag the grip to change the order. Click a command, then press Delete to remove it or Enter to edit it.')}
      </p>
    </>
  );
}
