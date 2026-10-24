import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarClock, Clipboard, ChevronLeft, ChevronUp, ChevronDown, Undo2, Redo2, Plus, Pencil, Copy, LayoutTemplate, Rocket, Settings, Smartphone, Trash2, LayoutDashboard, Workflow } from 'lucide-react';
import { HOME_PAGE, allBlocks, appPages, appSchema, bookingFrom, copyBlocks, isServiceSource, mapBlocks, moveBlocksToPage, resizeBlock, withPageBlocks, type AppBlock, type AppStats, type MiniApp } from '@hob/flow';
import { appsApi, botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import { isTyping, useHistory, type UpdateOptions } from '../lib/useHistory';
import Sheet from '../components/mobile/Sheet';
import MoreMenu from '../components/mobile/MoreMenu';
import PickerGrid from '../components/mobile/PickerGrid';

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
import HomeLogo from '../components/layout/HomeLogo';
import DraftStatus from '../components/layout/DraftStatus';
import GuestChip from '../components/layout/GuestChip';
import { useAutosave } from '../lib/useAutosave';
import UnsavedBar from '../components/layout/UnsavedBar';
import PublishDialog from '../components/PublishDialog';
import EditorHelp from '../components/EditorHelp';
import { useUnsavedGuard } from '../lib/useUnsavedGuard';
import Input from '../components/ui/Input';
import Spinner from '../components/ui/Spinner';
import AppRenderer, { REPLAY_PAGE } from '../components/miniapp/AppRenderer';
import AppBlockInspector from '../components/miniapp/AppBlockInspector';
import BlockMenu from '../components/miniapp/BlockMenu';
import MultiInspector from '../components/miniapp/MultiInspector';
import { applyTargets, type ApplyScope } from '../components/miniapp/applyScope';
import { copyToClipboard, readClipboard } from '../lib/blockClipboard';
import PagesPanel, { MAX_PAGES } from '../components/miniapp/PagesPanel';
import ThemePanel from '../components/miniapp/ThemePanel';
import { APP_BLOCKS, APP_CATEGORIES, APP_PALETTE_GROUPS, APP_TEMPLATES, createAppBlock, type AppTemplate } from '../components/miniapp/appBlocks';
import { useT } from '../i18n';
import { localizeApp } from '../components/miniapp/localize';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

// Sample numbers so goal bars and leaderboards look alive in the preview
const PREVIEW_STATS = (app: MiniApp): AppStats => ({
  progress: Object.fromEntries(
    allBlocks(app).flatMap((b) => (b.type === 'progress' ? [[b.id, Math.round(b.goal * 0.62)]] : [])),
  ),
  leaderboard: [
    { name: 'Maria K.', stars: 1000 },
    { name: 'Ivan P.', stars: 750 },
    { name: 'Ana', stars: 250 },
    { name: 'Luka M.', stars: 100 },
  ],
});

const noop = async () => {};

export default function AppBuilderPage() {
  const { id: botId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, tMessage } = useT();
  const qc = useQueryClient();

  const { data: bot } = useQuery({
    queryKey: ['bot', botId],
    queryFn: () => botsApi.get(botId!).then((r) => r.data.bot),
    enabled: !!botId,
  });
  const { data: remote, isLoading } = useQuery({
    queryKey: ['app', botId],
    queryFn: () => appsApi.get(botId!).then((r) => r.data),
    enabled: !!botId,
    // Always start from what the server has now (see the flow editor)
    staleTime: 0,
    gcTime: 0,
  });

  // The app lives in an undo history so every change can be undone with Ctrl/Cmd+Z
  const history = useHistory<MiniApp>();
  const app = history.present;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Picking an animation plays it in the preview: a block's id (or REPLAY_PAGE for the page transition) and a counter
  const [replay, setReplay] = useState<{ id: string; n: number } | null>(null);
  const play = (id: string) => setReplay((r) => ({ id, n: (r?.id === id ? r.n : 0) + 1 }));
  // Several blocks can be selected (Shift-click, or the Select several button): `selectedId` is the main one, these the rest
  const [others, setOthers] = useState<string[]>([]);
  const [several, setSeveral] = useState(false);
  // Blocks copied earlier (here, on another page or in another app), waiting to be pasted
  const [copied, setCopied] = useState<AppBlock[]>(() => readClipboard());
  // The menu on a block that was right-clicked or held (where, and which block)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  // The part of the selected block being styled; it only counts while its block is still the selected one
  const [partOf, setPartOf] = useState<{ id: string; part: string } | null>(null);
  const selectedPart = partOf && partOf.id === selectedId ? partOf.part : null;
  // The page being edited (and shown in the preview)
  const [pageId, setPageId] = useState(HOME_PAGE);
  // Try it: the preview behaves like the real app (FAQs open, buttons press) instead of selecting blocks
  const [tryIt, setTryIt] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsavedGuard(dirty);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // A bot without a Telegram bot key behind it opens the key step when you publish, wherever you press Publish
  const [connecting, setConnecting] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [templateCategory, setTemplateCategory] = useState('All');
  // On phones the preview fills the screen; adding and editing open as sheets
  // Where the + in the preview was pressed: the picker adds the block there
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [mobileSheet, setMobileSheet] = useState<'add' | 'edit' | null>(null);

  // ?template=<id> (from the Templates page) loads that template as an unsaved draft
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (!remote || app !== null) return;
    const template = APP_TEMPLATES.find((tpl) => tpl.id === searchParams.get('template'));
    if (template) {
      history.reset(localizeApp(template.app, t));
      setDirty(true);
      setSearchParams({}, { replace: true });
      toast(t('"{name}" loaded. Edit it, then Publish.', { name: t(template.name) }), 'info');
    } else {
      history.reset(remote.draft);
    }
  }, [remote, app, searchParams, setSearchParams, toast, history, t]);

  // A newer copy from the server replaces what is shown, unless there are unsaved changes here
  const shown = useRef({ app, dirty, reset: history.reset });
  shown.current = { app, dirty, reset: history.reset };
  useEffect(() => {
    const { app: current, dirty: unsaved, reset } = shown.current;
    if (!remote || current === null || unsaved) return;
    if (JSON.stringify(remote.draft) !== JSON.stringify(current)) reset(remote.draft);
  }, [remote]);

  const update = (fn: (prev: MiniApp) => MiniApp, options?: UpdateOptions) => {
    history.update(fn, options);
    setDirty(true);
  };
  const pages = app ? appPages(app, t('Home')) : [];
  const currentId = pages.some((p) => p.id === pageId) ? pageId : HOME_PAGE;
  const pageBlocks = pages.find((p) => p.id === currentId)?.blocks ?? [];
  const setBlocks = (fn: (blocks: AppBlock[]) => AppBlock[], options?: UpdateOptions) =>
    update((a) => withPageBlocks(a, currentId, fn), options);

  const goToPage = (id: string) => {
    setPageId(id);
    setSelectedId(null);
    setOthers([]);
  };
  const addPage = () => {
    if (!app || pages.length >= MAX_PAGES) return;
    const id = Math.random().toString(36).slice(2, 8);
    update((a) => ({ ...a, pages: [...(a.pages ?? []), { id, title: t('Page {n}', { n: pages.length + 1 }), blocks: [] }] }));
    goToPage(id);
  };
  const removePage = (id: string) => {
    const page = pages.find((p) => p.id === id);
    if (!page) return;
    // Buttons that went to this page now go home
    const fixButtons = (blocks: AppBlock[]) => blocks.map((b) => (b.type === 'button' && b.action === 'page' && b.page === id ? { ...b, page: HOME_PAGE } : b));
    update((a) => ({ ...a, blocks: fixButtons(a.blocks), pages: a.pages?.filter((p) => p.id !== id).map((p) => ({ ...p, blocks: fixButtons(p.blocks) })) }));
    if (currentId === id) goToPage(HOME_PAGE);
  };

  const removeSelected = () => {
    if (!selectedId) return;
    const gone = new Set(groupIds);
    setBlocks((blocks) => blocks.filter((b) => !gone.has(b.id)));
    setSelectedId(null);
    setOthers([]);
    setMobileSheet(null);
  };

  const duplicateSelected = (id = selectedId) => {
    const original = pageBlocks.find((b) => b.id === id);
    if (!original) return;
    const copy = { ...structuredClone(original), id: Math.random().toString(36).slice(2, 8) };
    setBlocks((blocks) => {
      const at = blocks.findIndex((b) => b.id === original.id) + 1;
      return [...blocks.slice(0, at), copy, ...blocks.slice(at)];
    });
    setSelectedId(copy.id);
  };

  // A new booking block right after a Price list or Feature list, taking its services from it
  const bookFrom = (id: string) => {
    const source = pageBlocks.find((b) => b.id === id);
    if (!source || !isServiceSource(source)) return;
    const made = bookingFrom(
      source,
      Math.random().toString(36).slice(2, 8),
      { title: t('Book a visit'), formName: t('Bookings'), button: t('Book'), success: t('Booked! See you then.') },
      Math.round(-new Date().getTimezoneOffset()),
    );
    setBlocks((blocks) => {
      const at = blocks.findIndex((b) => b.id === source.id) + 1;
      return [...blocks.slice(0, at), made, ...blocks.slice(at)];
    });
    setSelectedId(made.id);
    setOthers([]);
    setPartOf(null);
    setMobileSheet(null);
    toast(t('Booking added. It uses the services of this block, so change them there.'), 'success');
  };

  const validation = useMemo(() => (app ? appSchema.safeParse(app) : null), [app]);
  const problem = validation && !validation.success ? validation.error.issues[0] : null;
  const stats = useMemo(() => (app ? PREVIEW_STATS(app) : null), [app]);
  const selected = pageBlocks.find((b) => b.id === selectedId) ?? null;
  // The selected blocks on this page, the main one first, in the order they are on the page for the rest
  const groupIds = selected ? [selected.id, ...pageBlocks.filter((b) => others.includes(b.id) && b.id !== selected.id).map((b) => b.id)] : [];
  const groupBlocks = groupIds.map((id) => pageBlocks.find((b) => b.id === id)!);
  const multi = groupIds.length > 1;

  const pick = (id: string, part?: string, additive?: boolean) => {
    if (!additive && !several) {
      setSelectedId(id);
      setOthers([]);
      setPartOf(part ? { id, part } : null);
      return;
    }
    setPartOf(null);
    if (id === selectedId) {
      // Taking the main one out: the next one becomes the main one
      setSelectedId(others[0] ?? null);
      setOthers(others.slice(1));
    } else if (others.includes(id)) {
      setOthers(others.filter((o) => o !== id));
    } else {
      if (selectedId) setOthers([selectedId, ...others]);
      setSelectedId(id);
    }
  };
  const selectAll = () => {
    const all = pageBlocks.map((b) => b.id);
    setSelectedId(all[0] ?? null);
    setOthers(all.slice(1));
    setPartOf(null);
  };

  /** Changes blocks on any page: the ones a scope reaches (all, the same kind as the selected block, the selected ones) */
  const applyTo = (scope: ApplyScope, change: (block: AppBlock) => AppBlock) => {
    if (!selected) return;
    const targets = applyTargets(app!, scope, groupIds, selected);
    update((a) => mapBlocks(a, (b) => (targets.has(b.id) ? change(b) : b)));
  };
  const changeSelected = (change: (block: AppBlock) => AppBlock) => applyTo('selected', change);

  const moveToPage = (id: string, target: string) => {
    // Dragging one of several selected blocks takes all of them along
    const ids = groupIds.includes(id) ? groupIds : [id];
    if (!app || !pages.some((p) => p.id === target) || target === currentId) return;
    update((a) => moveBlocksToPage(a, ids, target));
    setSelectedId(null);
    setOthers([]);
    toast(t('Moved to {page}', { page: pages.find((p) => p.id === target)!.title }), 'success');
  };

  const copySelected = () => {
    if (!groupBlocks.length) return;
    const blocks = pageBlocks.filter((b) => groupIds.includes(b.id));
    copyToClipboard(blocks);
    setCopied(blocks);
    toast(blocks.length === 1 ? t('Copied. Paste it on any page.') : t('Copied {n} blocks. Paste them on any page.', { n: blocks.length }), 'success');
  };
  const paste = () => {
    const source = readClipboard();
    if (!app || !source.length) return;
    const copies = copyBlocks(source, app, () => Math.random().toString(36).slice(2, 8));
    // After the last selected block, else at the end of the page
    setBlocks((blocks) => {
      const last = Math.max(-1, ...groupIds.map((id) => blocks.findIndex((b) => b.id === id)));
      const at = last < 0 ? blocks.length : last + 1;
      return [...blocks.slice(0, at), ...copies, ...blocks.slice(at)];
    });
    setSelectedId(copies[0]!.id);
    setOthers(copies.slice(1).map((c) => c.id));
    setPartOf(null);
  };

  const addBlock = (type: AppBlock['type'], index?: number) => {
    const block = createAppBlock(type, t);
    // Insert where the + was pressed, else after the selected block, else at the end
    setBlocks((blocks) => {
      const at = index ?? (selectedId ? blocks.findIndex((b) => b.id === selectedId) + 1 : blocks.length);
      return [...blocks.slice(0, at), block, ...blocks.slice(at)];
    });
    setSelectedId(block.id);
    setMobileSheet((sheet) => (sheet === 'add' ? null : sheet));
  };

  const move = (id: string, dir: -1 | 1) =>
    setBlocks((blocks) => {
      const i = blocks.findIndex((b) => b.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= blocks.length) return blocks;
      const next = [...blocks];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  const applyTemplate = (template: AppTemplate) => {
    update(() => localizeApp(template.app, t));
    setPageId(HOME_PAGE);
    setSelectedId(null);
    setShowTemplates(false);
  };

  const save = async (): Promise<boolean> => {
    if (!app) return false;
    setSaving(true);
    try {
      await appsApi.save(botId!, app);
      // Edits made while this was saving are not in it: they stay unsaved and get their own save
      if (shown.current.app === app) setDirty(false);
      qc.invalidateQueries({ queryKey: ['app', botId] });
      return true;
    } catch (err) {
      toast(errorMessage(err, t('Failed to save the app')), 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setPublishing(true);
    try {
      if (dirty && !(await save())) return;
      const { data } = await appsApi.publish(botId!);
      qc.invalidateQueries({ queryKey: ['app', botId] });
      if (bot?.practice) return setConnecting(true);
      toast(
        data.warning ? tMessage(data.warning) : t('Published! The button can take a few moments to appear in Telegram. The quickest way is to close and reopen Telegram, then open your bot.'),
        data.warning ? 'info' : 'success',
      );
    } catch (err) {
      toast(errorMessage(err, t('Failed to publish')), 'error');
    } finally {
      setPublishing(false);
    }
  };

  useAutosave(app, dirty && !problem && !saving && !publishing, save);

  // Delete removes the selected block; Ctrl/Cmd+Z/Y undo/redo; Ctrl/Cmd+D duplicates;
  // Alt+arrows move the block; Escape deselects. Ignored while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (mod && key === 's') {
        e.preventDefault();
        if (dirty && !problem) void save();
        return;
      }
      if (isTyping(e)) return;
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
        setDirty(true);
      } else if (mod && key === 'y') {
        e.preventDefault();
        history.redo();
        setDirty(true);
      } else if (mod && key === 'c' && selectedId) {
        e.preventDefault();
        copySelected();
      } else if (mod && key === 'v') {
        e.preventDefault();
        paste();
      } else if (mod && key === 'a' && !tryIt) {
        e.preventDefault();
        selectAll();
      } else if (mod && key === 'd' && selectedId) {
        e.preventDefault();
        duplicateSelected();
      } else if ((key === 'delete' || key === 'backspace') && selectedId) {
        e.preventDefault();
        removeSelected();
      } else if (e.altKey && (key === 'arrowup' || key === 'arrowdown') && selectedId) {
        e.preventDefault();
        move(selectedId, key === 'arrowup' ? -1 : 1);
      } else if (key === 'escape') {
        setSelectedId(null);
        setOthers([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (isLoading || !app || !stats) {
    return (
      <div className="min-h-screen bg-hob-cream flex items-center justify-center">
        <Spinner className="w-10 h-10" />
      </div>
    );
  }

  const paletteContent = (
    <>
          {APP_PALETTE_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1 pb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 px-1 pt-1">{t(group.title)}</p>
              {group.types.map((type) => {
                const meta = APP_BLOCKS[type];
                const Icon = meta.icon;
                return (
                  <button
                    key={type}
                    onClick={() => addBlock(type)}
                    className="w-full flex items-start gap-2.5 p-2 rounded-xl text-left hover:bg-hob-cream transition-colors"
                  >
                    <span className="p-1.5 rounded-lg bg-hob-indigo/10 text-hob-indigo">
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
          ))}
    </>
  );
  const panelContent = (
    <>
          {selected && multi ? (
            <MultiInspector
              blocks={groupBlocks}
              pages={pages.map((p) => ({ id: p.id, title: p.title }))}
              onEach={changeSelected}
              onCopy={copySelected}
              onDelete={removeSelected}
              onMoveToPage={(target) => moveToPage(selected.id, target)}
              onSelectAll={selectAll}
              onClear={() => { setSelectedId(null); setOthers([]); }}
              onPlay={() => play(selected.id)}
            />
          ) : selected ? (
            <AppBlockInspector
              key={selected.id}
              block={selected}
              onChange={(next) => setBlocks((blocks) => blocks.map((b) => (b.id === next.id ? next : b)), { coalesce: `edit:${next.id}` })}
              onDelete={removeSelected}
              onMove={(dir) => move(selected.id, dir)}
              pages={pages.map((p) => ({ id: p.id, title: p.title }))}
              part={selectedPart}
              onPart={(part) => setPartOf(part ? { id: selected.id, part } : null)}
              onPlay={() => play(selected.id)}
              onApply={applyTo}
              selectedCount={groupIds.length}
              onMoveToPage={(target) => moveToPage(selected.id, target)}
              onCopy={copySelected}
              blocks={allBlocks(app)}
              onBookFrom={isServiceSource(selected) ? () => bookFrom(selected.id) : undefined}
            />
          ) : (
            <AppSettings
              app={app}
              pagesPanel={<PagesPanel app={app} current={currentId} onSelect={goToPage} onChange={(fn) => update(fn)} onAdd={addPage} onRemove={removePage} onPlay={() => play(REPLAY_PAGE)} />}
              url={remote?.url ?? null} onChange={(patch) => update((a) => ({ ...a, ...patch }), { coalesce: 'settings' })} onTemplates={() => setShowTemplates(true)} />
          )}
    </>
  );

  return (
    <div className="h-screen flex flex-col bg-hob-cream">
      <header className="flex items-center gap-2 sm:gap-3 px-2 sm:px-4 py-2 bg-white border-b border-gray-200">
        <span className="hidden sm:block">
          <HomeLogo />
        </span>
        <Link
          to={`/bots/${botId}`}
          className="inline-flex items-center gap-1 min-w-0 text-sm text-gray-500 max-sm:font-medium max-sm:text-hob-indigo hover:text-hob-indigo"
          title={t('Back to the bot')}
        >
          <ChevronLeft className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
          <span className="truncate max-w-[30vw] sm:max-w-none">{bot?.name ?? t('Bot')}</span>
        </Link>
        <span className="hidden sm:inline text-gray-300">/</span>
        <h1 className="hidden sm:block font-serif font-bold text-hob-indigo">{t('App builder')}</h1>
        <DraftStatus className="hidden md:inline-flex ml-2" dirty={dirty} saving={saving} unpublished={!!remote?.hasUnpublishedChanges} publishedAt={remote?.publishedAt} />
        <GuestChip className="hidden md:inline-flex ml-2" />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {problem && (
            <button className="md:hidden p-2 text-red-600" aria-label={t('Show the problem')} onClick={() => toast(tMessage(problem.message), 'error')}>
              <AlertTriangle className="w-5 h-5" />
            </button>
          )}
          {problem && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs text-red-600 whitespace-nowrap" title={tMessage(problem.message)}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {t('Needs fixing')}
            </span>
          )}
          <EditorHelp kind="app" />
          <button
            className="p-2.5 lg:p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30"
            title={`${t('Undo')} (${MOD}+Z)`}
            aria-label={t('Undo')}
            disabled={!history.canUndo}
            onClick={() => {
              history.undo();
              setDirty(true);
            }}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            className="p-2.5 lg:p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30"
            title={`${t('Redo')} (${MOD}+Shift+Z)`}
            aria-label={t('Redo')}
            disabled={!history.canRedo}
            onClick={() => {
              history.redo();
              setDirty(true);
            }}
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <MoreMenu
            className="lg:hidden"
            items={[
              { label: t('App settings'), icon: <Settings className="w-4 h-4" />, onClick: () => { setSelectedId(null); setMobileSheet('edit'); } },
              { label: t('Templates'), icon: <LayoutTemplate className="w-4 h-4" />, onClick: () => setShowTemplates(true) },
              // A way out of the builder: inside Telegram there is no browser back button
              { label: t('Flow builder'), icon: <Workflow className="w-4 h-4" />, onClick: () => navigate(`/bots/${botId}/flow`) },
              { label: t('Your bot'), icon: <LayoutDashboard className="w-4 h-4" />, onClick: () => navigate(`/bots/${botId}`) },
            ]}
          />
          <Button variant="ghost" size="sm" className="hidden lg:inline-flex" onClick={() => setShowTemplates(true)}>
            <LayoutTemplate className="w-4 h-4" /> <span className="hidden xl:inline">{t('Templates')}</span>
          </Button>
          <Button
            size="sm"
            onClick={publish}
            loading={publishing}
            disabled={!!problem}
            title={t('Saves your changes and makes them live in Telegram')}
          >
            <Rocket className="w-4 h-4" /> {t('Publish')}
          </Button>
        </div>
      </header>

      <UnsavedBar
        dirty={dirty}
        unpublished={!!remote?.hasUnpublishedChanges}
        published={!!remote?.publishedAt}
        problem={problem ? tMessage(problem.message) : null}
      />
      {connecting && <PublishDialog botId={botId!} onClose={() => setConnecting(false)} />}

      <div className="flex-1 flex min-h-0 relative">
        <aside className="hidden lg:block w-52 shrink-0 bg-white border-r border-gray-200 p-3 space-y-1.5 overflow-y-auto">
          {paletteContent}
        </aside>

        {/* Phone preview */}
        <div className="flex-1 min-w-0 overflow-y-auto flex justify-center pt-3 pb-24 lg:py-8 px-2" onClick={() => setSelectedId(null)}>
          <div className="w-full max-w-[375px]">
            <div className="mb-2 flex items-center gap-1 overflow-x-auto pb-1" role="tablist" aria-label={t('Pages')} onClick={(e) => e.stopPropagation()}>
              {pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={p.id === currentId}
                  data-drop-page={p.id}
                  onClick={() => goToPage(p.id)}
                  className={`shrink-0 max-w-[10rem] truncate px-3 py-1.5 rounded-full text-sm border ${p.id === currentId ? 'bg-hob-indigo text-white border-hob-indigo' : 'bg-white border-gray-200 text-gray-600 hover:border-hob-indigo'}`}
                >
                  {p.icon ? `${p.icon} ` : ''}{p.title}
                </button>
              ))}
              {pages.length < MAX_PAGES && (
                <button type="button" onClick={addPage} className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm border border-dashed border-sky-300 text-sky-600 hover:bg-sky-50">
                  <Plus className="w-3.5 h-3.5" /> {t('Page')}
                </button>
              )}
            </div>
            <div className="mb-3 flex justify-center">
              <div className="inline-flex gap-1 rounded-xl border border-gray-200 bg-white p-0.5 text-sm" role="group" aria-label={t('Preview mode')}>
                {([false, true] as const).map((mode) => (
                  <button
                    key={String(mode)}
                    type="button"
                    aria-pressed={tryIt === mode}
                    onClick={(e) => {
                      e.stopPropagation();
                      setTryIt(mode);
                      setSelectedId(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg ${tryIt === mode ? 'bg-hob-indigo text-white' : 'text-gray-600 hover:text-hob-indigo'}`}
                  >
                    {mode ? t('Try it') : t('Edit')}
                  </button>
                ))}
              </div>
              {!tryIt && (
                <div className="ml-2 inline-flex gap-1 text-sm">
                  <button
                    type="button"
                    aria-pressed={several}
                    onClick={(e) => { e.stopPropagation(); setSeveral((on) => !on); }}
                    className={`rounded-xl border px-3 py-1.5 ${several ? 'bg-hob-indigo text-white border-hob-indigo' : 'bg-white border-gray-200 text-gray-600 hover:text-hob-indigo'}`}
                    title={t('Tap blocks to select several. On a computer, Shift-click does the same.')}
                  >
                    {t('Select several')}
                  </button>
                  {copied.length > 0 && (
                    <button type="button" onClick={(e) => { e.stopPropagation(); paste(); }} className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-gray-600 hover:text-hob-indigo">
                      {copied.length === 1 ? t('Paste') : t('Paste {n} blocks', { n: copied.length })}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="rounded-[2rem] sm:rounded-[2.5rem] border-[6px] sm:border-[10px] border-hob-charcoal bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 text-sm" style={{ background: app.accent, color: 'white' }}>
                <Smartphone className="w-4 h-4" />
                <span className="font-semibold truncate">{bot?.name ?? t('Your bot')}</span>
              </div>
              <div className="h-[60vh] sm:h-[640px] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <AppRenderer
                  app={app}
                  pageId={currentId}
                  onPage={goToPage}
                  stats={stats}
                  handlers={{ onSubmit: noop, onBuy: noop, onLink: () => {}, onClose: () => {} }}
                  selectedId={tryIt ? null : selectedId}
                  selectedPart={selectedPart}
                  replay={replay}
                  alsoSelected={tryIt ? undefined : groupIds.slice(1)}
                  onSelect={tryIt ? undefined : pick}
                  onReorder={tryIt ? undefined : (blocks) => setBlocks(() => blocks)}
                  controls={tryIt ? undefined : {
                    insert: setInsertAt,
                    move,
                    duplicate: (id) => {
                      setSelectedId(id);
                      duplicateSelected(id);
                    },
                    remove: (id) => {
                      setBlocks((blocks) => blocks.filter((b) => b.id !== id));
                      setSelectedId(null);
                    },
                    moveToPage,
                    openMenu: (id, at) => setMenu({ id, ...at }),
                    // Dragging the handles resizes continuously, so a whole drag is one undo step
                    resize: (id, patch) => setBlocks((blocks) => blocks.map((b) => (b.id === id ? resizeBlock(b, patch) : b)), { coalesce: `resize-${id}` }),
                  }}
                />
              </div>
            </div>
            <p className="text-center text-xs text-gray-400 mt-3">
              {tryIt ? (
                t('Try it: open the questions, press the buttons. Nothing is sent or charged. Switch back to Edit to change blocks.')
              ) : (
                <>
                  <span className="lg:hidden">{t('Preview with sample numbers. Tap a block to edit it.')}</span>
                  <span className="hidden lg:inline">
                    {t('Preview with sample numbers. Click a block to edit it, drag its grip to move it, press Delete to remove it.')}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <aside className="hidden lg:block w-80 shrink-0 bg-white border-l border-gray-200 p-4 overflow-y-auto">
          {panelContent}
        </aside>
      </div>

      {menu && pageBlocks.some((b) => b.id === menu.id) && (
        <BlockMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            ...(isServiceSource(pageBlocks.find((b) => b.id === menu.id)!)
              ? [{ label: t('Make a booking from this'), icon: <CalendarClock className="w-4 h-4" />, onClick: () => bookFrom(menu.id) }]
              : []),
            { label: t('Duplicate'), icon: <Plus className="w-4 h-4" />, onClick: () => duplicateSelected(menu.id) },
            {
              label: t('Copy'),
              icon: <Clipboard className="w-4 h-4" />,
              onClick: () => {
                const block = pageBlocks.find((b) => b.id === menu.id)!;
                copyToClipboard([block]);
                setCopied([block]);
                toast(t('Copied. Paste it on any page.'), 'success');
              },
            },
            {
              label: t('Delete'),
              icon: <Trash2 className="w-4 h-4" />,
              danger: true,
              onClick: () => {
                setBlocks((blocks) => blocks.filter((b) => b.id !== menu.id));
                setSelectedId(null);
              },
            },
          ]}
        />
      )}

      {/* Phones: floating buttons over the preview */}
      <div
        className={`lg:hidden fixed inset-x-0 bottom-0 z-30 p-3 items-end pointer-events-none ${tryIt ? 'hidden' : 'flex'}`}
        style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
      >
        {selected ? (
          <div className="pointer-events-auto flex-1 flex items-center gap-1 rounded-2xl bg-white shadow-lg border border-gray-200 p-1.5">
            <span className="flex-1 min-w-0 px-2 text-sm font-medium text-hob-charcoal truncate">{t(APP_BLOCKS[selected.type].label)}</span>
            <Button size="sm" onClick={() => setMobileSheet('edit')}>
              <Pencil className="w-4 h-4" /> {t('Edit')}
            </Button>
            <MobileIcon label={t('Move up')} onClick={() => move(selected.id, -1)}>
              <ChevronUp className="w-5 h-5" />
            </MobileIcon>
            <MobileIcon label={t('Move down')} onClick={() => move(selected.id, 1)}>
              <ChevronDown className="w-5 h-5" />
            </MobileIcon>
            <MobileIcon label={t('Delete')} danger onClick={removeSelected}>
              <Trash2 className="w-5 h-5" />
            </MobileIcon>
          </div>
        ) : (
          <button
            onClick={() => setMobileSheet('add')}
            aria-label={t('Add a block')}
            className="pointer-events-auto ml-auto inline-flex items-center gap-2 rounded-full bg-hob-indigo text-white shadow-lg px-5 py-3 text-sm font-semibold"
          >
            <Plus className="w-5 h-5" /> {t('Add')}
          </button>
        )}
      </div>

      {insertAt !== null && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setInsertAt(null)}>
          <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl max-h-[80vh] overflow-y-auto animate-sheet-up sm:animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 pt-4">
              <h2 className="font-serif text-lg font-bold text-hob-indigo">{t('Add a block')}</h2>
              <button onClick={() => setInsertAt(null)} className="text-sm text-gray-400 hover:text-gray-600">{t('Cancel')}</button>
            </div>
            <PickerGrid
              groups={APP_PALETTE_GROUPS.map((g) => ({
                title: t(g.title),
                items: g.types.map((type) => ({ key: type, label: t(APP_BLOCKS[type].label), icon: APP_BLOCKS[type].icon })),
              }))}
              onPick={(type) => {
                addBlock(type as AppBlock['type'], insertAt);
                setInsertAt(null);
              }}
            />
          </div>
        </div>
      )}

      <Sheet open={mobileSheet === 'add'} title={t('Add a block')} onClose={() => setMobileSheet(null)}>
        <PickerGrid
          groups={APP_PALETTE_GROUPS.map((g) => ({
            title: t(g.title),
            items: g.types.map((type) => ({ key: type, label: t(APP_BLOCKS[type].label), icon: APP_BLOCKS[type].icon })),
          }))}
          onPick={(type) => addBlock(type as AppBlock['type'])}
        />
      </Sheet>
      <Sheet
        open={mobileSheet === 'edit'}
        title={selected ? t('Edit block') : t('App settings')}
        tall
        onClose={() => setMobileSheet(null)}
        footer={
          <Button className="w-full" onClick={() => setMobileSheet(null)}>
            {t('Done')}
          </Button>
        }
      >
        <div className="p-4">{panelContent}</div>
      </Sheet>

      {showTemplates && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setShowTemplates(false)}>
          <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-serif text-2xl font-bold text-hob-indigo">{t('Start from a template')}</h2>
            <p className="text-sm text-gray-500 mb-5">
              {t("This replaces the blocks in the builder. Your live app doesn't change until you publish.")}
            </p>
            <div className="flex flex-wrap gap-1.5 mb-4">
              {['All', ...APP_CATEGORIES].map((c) => (
                <button
                  key={c}
                  onClick={() => setTemplateCategory(c)}
                  className={`px-3 py-1 rounded-full text-sm border ${templateCategory === c ? 'bg-hob-indigo text-white border-hob-indigo' : 'border-gray-200 text-gray-600 hover:border-hob-indigo'}`}
                >
                  {c === 'All' ? t('All') : t(c)}
                </button>
              ))}
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              {APP_TEMPLATES.filter((tpl) => templateCategory === 'All' || tpl.category === templateCategory).map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => applyTemplate(tpl)}
                  className="text-left p-4 rounded-xl border border-gray-200 hover:border-hob-indigo hover:bg-hob-cream transition-colors"
                >
                  <span className="text-2xl">{tpl.emoji}</span>
                  <span className="block font-semibold text-hob-charcoal mt-1">{t(tpl.name)}</span>
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-hob-indigo/60">{t(tpl.category)}</span>
                  <span className="block text-xs text-gray-500 mt-0.5">{t(tpl.description)}</span>
                </button>
              ))}
            </div>
            <div className="mt-5 text-right">
              <Button variant="ghost" size="sm" onClick={() => setShowTemplates(false)}>{t('Cancel')}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AppSettings({
  app,
  pagesPanel,
  url,
  onChange,
  onTemplates,
}: {
  app: MiniApp;
  pagesPanel: React.ReactNode;
  url: string | null;
  onChange: (patch: Partial<MiniApp>) => void;
  onTemplates: () => void;
}) {
  const { toast } = useToast();
  const { t } = useT();
  return (
    <div className="space-y-4 text-sm">
      <div>
        <h2 className="font-serif text-lg font-bold text-hob-indigo">{t('Your Mini App')}</h2>
        <p className="text-xs text-gray-500">
          {t("A page that opens inside Telegram, like an app. After you publish, a button next to your bot's message box opens it.")}
          {' '}
          {t('It can take a few moments to show up. If it does not, close and reopen Telegram.')}
        </p>
      </div>
      <Input
        label={t('Button text')}
        value={app.buttonText}
        hint={t('The label of the button that opens the app')}
        onChange={(e) => onChange({ buttonText: e.target.value })}
      />
      <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
        {t('Main colour')}
        <span className="flex items-center gap-2">
          <input type="color" value={app.accent} onChange={(e) => onChange({ accent: e.target.value })} className="w-10 h-10 rounded-lg border border-gray-200" />
          <span className="text-xs text-gray-500">{t('Used for buttons and goal bars')}</span>
        </span>
      </label>
      <ThemePanel app={app} onChange={onChange} />
      {pagesPanel}
      {url && (
        <div className="space-y-1">
          <p className="font-medium text-hob-charcoal">{t('App link')}</p>
          <div className="flex gap-2">
            <code className="flex-1 truncate text-xs bg-gray-100 rounded-lg px-2 py-2">{url}</code>
            <button
              className="p-2 text-gray-500 hover:text-hob-indigo"
              title={t('Copy link')}
              onClick={() => {
                void navigator.clipboard.writeText(url);
                toast(t('Link copied'), 'info');
              }}
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-gray-500">
            {t('To open the app from a message too, add a Link button in the flow builder with this link and tick "Open inside Telegram".')}
          </p>
        </div>
      )}
      <Button size="sm" variant="secondary" onClick={onTemplates}>
        <LayoutTemplate className="w-4 h-4" /> {t('Start from a template')}
      </Button>
      <p className="text-xs text-gray-400">{t('Click or tap a block in the preview to edit it. Add new ones with the Add button.')}</p>
    </div>
  );
}

function MobileIcon({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`p-2.5 rounded-lg ${danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-600 hover:bg-gray-100'}`}
    >
      {children}
    </button>
  );
}
