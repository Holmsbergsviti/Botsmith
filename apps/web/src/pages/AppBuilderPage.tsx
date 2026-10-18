import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronLeft, Undo2, Redo2, Plus, Pencil, X, Copy, LayoutTemplate, Rocket, Save, Smartphone } from 'lucide-react';
import { appSchema, type AppBlock, type AppStats, type MiniApp } from '@hob/flow';
import { appsApi, botsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import { isTyping, useHistory, type UpdateOptions } from '../lib/useHistory';

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
import HomeLogo from '../components/layout/HomeLogo';
import Input from '../components/ui/Input';
import Spinner from '../components/ui/Spinner';
import AppRenderer from '../components/miniapp/AppRenderer';
import AppBlockInspector from '../components/miniapp/AppBlockInspector';
import { APP_BLOCKS, APP_PALETTE, APP_TEMPLATES, createAppBlock, type AppTemplate } from '../components/miniapp/appBlocks';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

// Sample numbers so goal bars and leaderboards look alive in the preview
const PREVIEW_STATS = (app: MiniApp): AppStats => ({
  progress: Object.fromEntries(
    app.blocks.flatMap((b) => (b.type === 'progress' ? [[b.id, Math.round(b.goal * 0.62)]] : [])),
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
  const { toast } = useToast();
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
  });

  // The app lives in an undo history so every change can be undone with Ctrl/Cmd+Z
  const history = useHistory<MiniApp>();
  const app = history.present;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  // On narrow screens the palette and editor open as bottom sheets
  const [mobileSheet, setMobileSheet] = useState<'add' | 'panel' | null>(null);

  // ?template=<id> (from the Templates page) loads that template as an unsaved draft
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (!remote || app !== null) return;
    const template = APP_TEMPLATES.find((t) => t.id === searchParams.get('template'));
    if (template) {
      history.reset(structuredClone(template.app));
      setDirty(true);
      setSearchParams({}, { replace: true });
      toast(`"${template.name}" loaded. Edit it, then Publish.`, 'info');
    } else {
      history.reset(remote.draft);
    }
  }, [remote, app, searchParams, setSearchParams, toast, history]);

  const update = (fn: (prev: MiniApp) => MiniApp, options?: UpdateOptions) => {
    history.update(fn, options);
    setDirty(true);
  };
  const setBlocks = (fn: (blocks: AppBlock[]) => AppBlock[], options?: UpdateOptions) =>
    update((a) => ({ ...a, blocks: fn(a.blocks) }), options);

  const removeSelected = () => {
    if (!selectedId) return;
    setBlocks((blocks) => blocks.filter((b) => b.id !== selectedId));
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    const original = app?.blocks.find((b) => b.id === selectedId);
    if (!original) return;
    const copy = { ...structuredClone(original), id: Math.random().toString(36).slice(2, 8) };
    setBlocks((blocks) => {
      const at = blocks.findIndex((b) => b.id === original.id) + 1;
      return [...blocks.slice(0, at), copy, ...blocks.slice(at)];
    });
    setSelectedId(copy.id);
  };

  const validation = useMemo(() => (app ? appSchema.safeParse(app) : null), [app]);
  const problem = validation && !validation.success ? validation.error.issues[0] : null;
  const stats = useMemo(() => (app ? PREVIEW_STATS(app) : null), [app]);
  const selected = app?.blocks.find((b) => b.id === selectedId) ?? null;

  const addBlock = (type: AppBlock['type']) => {
    const block = createAppBlock(type);
    // Insert after the selected block, or at the end
    setBlocks((blocks) => {
      const at = selectedId ? blocks.findIndex((b) => b.id === selectedId) + 1 : blocks.length;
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

  const applyTemplate = (t: AppTemplate) => {
    update(() => structuredClone(t.app));
    setSelectedId(null);
    setShowTemplates(false);
  };

  const save = async (): Promise<boolean> => {
    if (!app) return false;
    setSaving(true);
    try {
      await appsApi.save(botId!, app);
      setDirty(false);
      return true;
    } catch (err) {
      toast(errorMessage(err, 'Failed to save the app'), 'error');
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
      toast(data.warning ?? 'Published! Open your bot in Telegram and tap the button next to the message box.', data.warning ? 'info' : 'success');
    } catch (err) {
      toast(errorMessage(err, 'Failed to publish'), 'error');
    } finally {
      setPublishing(false);
    }
  };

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
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 px-1 mb-2">Add block</p>
          {APP_PALETTE.map((type) => {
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
                  <span className="block text-sm font-medium text-hob-charcoal">{meta.label}</span>
                  <span className="block text-[11px] text-gray-500 leading-tight">{meta.hint}</span>
                </span>
              </button>
            );
          })}
    </>
  );
  const panelContent = (
    <>
          {selected ? (
            <AppBlockInspector
              key={selected.id}
              block={selected}
              onChange={(next) => setBlocks((blocks) => blocks.map((b) => (b.id === next.id ? next : b)), { coalesce: `edit:${next.id}` })}
              onDelete={removeSelected}
              onMove={(dir) => move(selected.id, dir)}
            />
          ) : (
            <AppSettings app={app} url={remote?.url ?? null} onChange={(patch) => update((a) => ({ ...a, ...patch }), { coalesce: 'settings' })} onTemplates={() => setShowTemplates(true)} />
          )}
    </>
  );

  return (
    <div className="h-screen flex flex-col bg-hob-cream">
      <header className="flex items-center gap-3 px-4 py-2.5 bg-white border-b border-gray-200">
        <HomeLogo />
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? 'Bot'}
        </Link>
        <span className="hidden sm:inline text-gray-300">/</span>
        <h1 className="hidden sm:block font-serif font-bold text-hob-indigo">App builder</h1>
        <span className="hidden md:inline text-xs text-gray-400 ml-2">
          {dirty ? 'Unsaved changes' : remote?.publishedAt ? `Published ${new Date(remote.publishedAt).toLocaleString()}` : 'Not published yet'}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {problem && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs text-red-600 max-w-xs truncate" title={problem.message}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {problem.message}
            </span>
          )}
          <button
            className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30"
            title={`Undo (${MOD}+Z)`}
            aria-label="Undo"
            disabled={!history.canUndo}
            onClick={() => {
              history.undo();
              setDirty(true);
            }}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30"
            title={`Redo (${MOD}+Shift+Z)`}
            aria-label="Redo"
            disabled={!history.canRedo}
            onClick={() => {
              history.redo();
              setDirty(true);
            }}
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <Button variant="ghost" size="sm" onClick={() => setShowTemplates(true)}>
            <LayoutTemplate className="w-4 h-4" /> <span className="hidden xl:inline">Templates</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void save()} loading={saving} disabled={!dirty || !!problem}>
            <Save className="w-4 h-4" /> <span className="hidden sm:inline">Save</span>
          </Button>
          <Button size="sm" onClick={publish} loading={publishing} disabled={!!problem}>
            <Rocket className="w-4 h-4" /> <span className="hidden sm:inline">Publish</span>
          </Button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 pb-14 lg:pb-0">
        <aside className="hidden lg:block w-52 shrink-0 bg-white border-r border-gray-200 p-3 space-y-1.5 overflow-y-auto">
          {paletteContent}
        </aside>

        {/* Phone preview */}
        <div className="flex-1 min-w-0 overflow-y-auto flex justify-center py-4 sm:py-8 px-2" onClick={() => setSelectedId(null)}>
          <div className="w-full max-w-[375px]">
            <div className="rounded-[2rem] sm:rounded-[2.5rem] border-[6px] sm:border-[10px] border-hob-charcoal bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 text-sm" style={{ background: app.accent, color: 'white' }}>
                <Smartphone className="w-4 h-4" />
                <span className="font-semibold truncate">{bot?.name ?? 'Your bot'}</span>
              </div>
              <div className="h-[60vh] sm:h-[640px] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <AppRenderer
                  app={app}
                  stats={stats}
                  handlers={{ onSubmit: noop, onBuy: noop, onLink: () => {}, onClose: () => {} }}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onReorder={(blocks) => setBlocks(() => blocks)}
                />
              </div>
            </div>
            <p className="text-center text-xs text-gray-400 mt-3">
              Preview with sample numbers. Click a block to edit it, drag its grip to move it, press Delete to remove it.
            </p>
          </div>
        </div>

        <aside className="hidden lg:block w-80 shrink-0 bg-white border-l border-gray-200 p-4 overflow-y-auto">
          {panelContent}
        </aside>
      </div>

      {/* Phones and Telegram: palette and editor open as sheets from a bottom bar */}
      {mobileSheet && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 flex flex-col bg-white rounded-t-2xl shadow-[0_-8px_30px_rgba(0,0,0,0.15)] max-h-[70vh]" style={{ paddingBottom: 'calc(56px + env(safe-area-inset-bottom, 0px))' }}>
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
            <span className="text-sm font-semibold text-hob-indigo">{mobileSheet === 'add' ? 'Add a block' : selected ? 'Edit block' : 'App settings'}</span>
            <button className="p-2 text-gray-400" aria-label="Close" onClick={() => setMobileSheet(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-y-auto p-4 space-y-1.5">{mobileSheet === 'add' ? paletteContent : panelContent}</div>
        </div>
      )}
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-50 grid grid-cols-3 bg-white border-t border-gray-200 text-[11px] font-medium text-gray-600" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {[
          { key: 'add' as const, label: 'Add', icon: <Plus className="w-5 h-5" /> },
          { key: 'panel' as const, label: selected ? 'Edit block' : 'Settings', icon: <Pencil className="w-5 h-5" /> },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setMobileSheet(mobileSheet === tab.key ? null : tab.key)}
            className={`flex flex-col items-center gap-0.5 py-2 ${mobileSheet === tab.key ? 'text-hob-indigo' : ''}`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
        <button onClick={() => setShowTemplates(true)} className="flex flex-col items-center gap-0.5 py-2">
          <LayoutTemplate className="w-5 h-5" />
          Templates
        </button>
      </nav>

      {showTemplates && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setShowTemplates(false)}>
          <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-serif text-2xl font-bold text-hob-indigo">Start from a template</h2>
            <p className="text-sm text-gray-500 mb-5">
              This replaces the blocks in the builder. Your live app doesn't change until you publish.
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              {APP_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => applyTemplate(t)}
                  className="text-left p-4 rounded-xl border border-gray-200 hover:border-hob-indigo hover:bg-hob-cream transition-colors"
                >
                  <span className="text-2xl">{t.emoji}</span>
                  <span className="block font-semibold text-hob-charcoal mt-1">{t.name}</span>
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-hob-indigo/60">{t.category}</span>
                  <span className="block text-xs text-gray-500 mt-0.5">{t.description}</span>
                </button>
              ))}
            </div>
            <div className="mt-5 text-right">
              <Button variant="ghost" size="sm" onClick={() => setShowTemplates(false)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AppSettings({
  app,
  url,
  onChange,
  onTemplates,
}: {
  app: MiniApp;
  url: string | null;
  onChange: (patch: Partial<MiniApp>) => void;
  onTemplates: () => void;
}) {
  const { toast } = useToast();
  return (
    <div className="space-y-4 text-sm">
      <div>
        <h2 className="font-serif text-lg font-bold text-hob-indigo">Your Mini App</h2>
        <p className="text-xs text-gray-500">
          A page that opens inside Telegram, like an app. After you publish, a button next to your bot's message box opens it.
        </p>
      </div>
      <Input
        label="Button text"
        value={app.buttonText}
        hint="The label of the button that opens the app"
        onChange={(e) => onChange({ buttonText: e.target.value })}
      />
      <label className="flex flex-col gap-1 text-sm font-medium text-hob-charcoal">
        Main colour
        <span className="flex items-center gap-2">
          <input type="color" value={app.accent} onChange={(e) => onChange({ accent: e.target.value })} className="w-10 h-10 rounded-lg border border-gray-200" />
          <span className="text-xs text-gray-500">Used for buttons and goal bars</span>
        </span>
      </label>
      {url && (
        <div className="space-y-1">
          <p className="font-medium text-hob-charcoal">App link</p>
          <div className="flex gap-2">
            <code className="flex-1 truncate text-xs bg-gray-100 rounded-lg px-2 py-2">{url}</code>
            <button
              className="p-2 text-gray-500 hover:text-hob-indigo"
              title="Copy link"
              onClick={() => {
                void navigator.clipboard.writeText(url);
                toast('Link copied', 'info');
              }}
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-gray-500">
            To open the app from a message too, add a Link button in the flow builder with this link and tick "Open inside Telegram".
          </p>
        </div>
      )}
      <Button size="sm" variant="secondary" onClick={onTemplates}>
        <LayoutTemplate className="w-4 h-4" /> Start from a template
      </Button>
      <p className="text-xs text-gray-400">Click a block in the preview to edit it, or add new ones from the left.</p>
    </div>
  );
}
