import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  useReactFlow,
  NodeToolbar,
  Position,
  type Connection,
  type Edge,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  ChevronLeft,
  LayoutDashboard,
  Smartphone,
  Save,
  Rocket,
  AlertTriangle,
  ClipboardList,
  MessageCircle,
  Pencil,
  LayoutTemplate,
  Undo2,
  History,
  Redo2,
  Copy,
  Trash2,
  Wand2,
  Plus,
  Play,
  ListOrdered,
  Network,
} from 'lucide-react';
import { flowSchema, flowWarnings, type Flow, type FlowNode, type FlowWarning, type NodeType } from '@hob/flow';
import { botsApi, commandsApi, flowsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import HomeLogo from '../components/layout/HomeLogo';
import DraftStatus from '../components/layout/DraftStatus';
import GuestChip from '../components/layout/GuestChip';
import { useAutosave } from '../lib/useAutosave';
import UnsavedBar from '../components/layout/UnsavedBar';
import PublishDialog from '../components/PublishDialog';
import EditorHelp from '../components/EditorHelp';
import { useUnsavedGuard } from '../lib/useUnsavedGuard';
import Spinner from '../components/ui/Spinner';
import BlockNode, { type BlockNodeType } from '../components/flow/BlockNode';
import Inspector from '../components/flow/Inspector';
import StepsView from '../components/flow/StepsView';
import { addCommand, commandsToBlocks, insertStep, removeCommand, removeStep, type Slot } from '../components/flow/steps';
import TestChat from '../components/flow/TestChat';
import VersionHistory from '../components/flow/VersionHistory';
import { FLOW_CATEGORIES, FLOW_TEMPLATES, type FlowTemplate } from '../components/flow/templates';
import { localizeNodes } from '../components/flow/localize';
import { BLOCKS, PALETTE_GROUPS, connect, createBlock, layout, newId, outHandles } from '../components/flow/blocks';
import { isTyping, useHistory, type UpdateOptions } from '../lib/useHistory';
import Sheet from '../components/mobile/Sheet';
import MoreMenu from '../components/mobile/MoreMenu';
import PickerGrid from '../components/mobile/PickerGrid';
import { useT, type TFn } from '../i18n';

const DRAG_TYPE = 'application/x-botsmith-block';
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = IS_MAC ? '⌘' : 'Ctrl';

const nodeTypes = { block: BlockNode };

/** What a flow warning means, in words, and how to fix it */
function warningText(w: FlowWarning, t: TFn): string {
  switch (w.kind) {
    case 'deadButton':
      return t('The button "{button}" leads nowhere yet. Draw an arrow from it to the next block.', { button: w.button });
    case 'loop':
      return t('These blocks go round in a circle without waiting for the person, so the bot stops partway. Add a button or a question to the circle.');
    case 'unreachable':
      return t("Nothing leads to this block, so nobody will see it. Connect it with an arrow, or delete it.");
  }
}

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function FlowEditorPage() {
  return (
    <ReactFlowProvider>
      <FlowEditor />
    </ReactFlowProvider>
  );
}

function FlowEditor() {
  const { id: botId } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { t, tMessage, locale } = useT();
  const qc = useQueryClient();
  const { screenToFlowPosition, fitView, setCenter, getZoom } = useReactFlow();
  const navigate = useNavigate();

  const { data: bot } = useQuery({
    queryKey: ['bot', botId],
    queryFn: () => botsApi.get(botId!).then((r) => r.data.bot),
    enabled: !!botId,
  });
  const { data: remote, isLoading } = useQuery({
    queryKey: ['flow', botId],
    queryFn: () => flowsApi.get(botId!).then((r) => r.data),
    enabled: !!botId,
    // Always start from what the server has now: a copy kept from an earlier visit would miss a
    // template loaded or a change saved since, and the editor only reads it once when it opens
    staleTime: 0,
    gcTime: 0,
  });

  // The flow's blocks are the single source of truth; canvas nodes and edges are derived.
  // They live in an undo history so every change can be undone with Ctrl/Cmd+Z.
  const history = useHistory<FlowNode[]>();
  const blocks = history.present;
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedEdges, setSelectedEdges] = useState<Set<string>>(new Set());
  const [dirty, setDirty] = useState(false);
  useUnsavedGuard(dirty);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // A bot without a Telegram bot key behind it opens the key step when you publish, wherever you press Publish
  const [connecting, setConnecting] = useState(false);
  const [panel, setPanel] = useState<'edit' | 'test'>('edit');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  // Steps: the bot as a plain list (the default). Map: the canvas with arrows, for people who want it.
  const [view, setViewState] = useState<'steps' | 'map'>(() => {
    try {
      return localStorage.getItem('hob_flow_view') === 'map' ? 'map' : 'steps';
    } catch {
      return 'steps';
    }
  });
  const setView = (next: 'steps' | 'map') => {
    setViewState(next);
    try {
      localStorage.setItem('hob_flow_view', next);
    } catch {
      /* storage can be blocked */
    }
  };
  // Text commands from before the flow builder: moved into the flow, then deleted once it's saved
  const { data: oldCommands } = useQuery({
    queryKey: ['commands', botId],
    queryFn: () => commandsApi.list(botId!).then((r) => r.data.commands),
    enabled: !!botId,
  });
  const movedCommandIds = useRef<string[]>([]);
  // On phones the canvas fills the screen; adding, editing and testing open as sheets
  const [mobileSheet, setMobileSheet] = useState<'add' | 'edit' | 'test' | null>(null);
  // Bumped to restart the test chat when the whole flow is replaced
  const [chatKey, setChatKey] = useState(0);
  // Copied blocks for Ctrl/Cmd+V
  const clipboard = useRef<FlowNode[]>([]);
  // Each drag of blocks on the canvas becomes one undo step
  const dragSeq = useRef(0);

  // ?template=<id> (from the Templates page) loads that template as an unsaved draft
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (!remote || blocks !== null) return;
    const template = FLOW_TEMPLATES.find((tpl) => tpl.id === searchParams.get('template'));
    if (template) {
      history.reset(layout(localizeNodes(template.nodes, t)));
      setDirty(true);
      setPanel('test');
      setTimeout(() => fitView({ maxZoom: 1, duration: 300 }), 100);
      setSearchParams({}, { replace: true });
      toast(t('"{name}" loaded. Try it in the test chat, then Publish.', { name: t(template.name) }), 'info');
    } else {
      history.reset(layout(remote.draft.nodes));
    }
  }, [remote, blocks, searchParams, setSearchParams, toast, history, fitView, t]);

  // A newer copy from the server (a template loaded elsewhere, another tab) replaces what is shown,
  // unless there are unsaved changes here
  const shown = useRef({ blocks, dirty, reset: history.reset });
  shown.current = { blocks, dirty, reset: history.reset };
  useEffect(() => {
    const { blocks: current, dirty: unsaved, reset } = shown.current;
    if (!remote || current === null || unsaved) return;
    const next = layout(remote.draft.nodes);
    if (JSON.stringify(next) !== JSON.stringify(current)) reset(next);
  }, [remote]);

  const { update: updateHistory } = history;
  const update = useCallback(
    (fn: (prev: FlowNode[]) => FlowNode[], options?: UpdateOptions) => {
      updateHistory(fn, options);
      setDirty(true);
    },
    [updateHistory],
  );

  const selectOnly = (ids: string[]) => {
    setSelectedIds(new Set(ids));
    setSelectedEdges(new Set());
  };

  const nodes: BlockNodeType[] = useMemo(
    () =>
      (blocks ?? []).map((block) => ({
        id: block.id,
        type: 'block',
        position: block.position ?? { x: 0, y: 0 },
        selected: selectedIds.has(block.id),
        data: { block, active: panel === 'test' && block.id === activeId },
      })),
    [blocks, selectedIds, panel, activeId],
  );

  const edges: Edge[] = useMemo(
    () =>
      (blocks ?? []).flatMap((block) =>
        outHandles(block)
          .filter((h) => h.target)
          .map((h) => {
            const id = `${block.id}|${h.id}`;
            return {
              id,
              source: block.id,
              sourceHandle: h.id,
              target: h.target!,
              animated: block.type === 'start',
              selected: selectedEdges.has(id),
              // Selected arrows turn red so it's clear what Delete will remove
              style: selectedEdges.has(id) ? { stroke: '#dc2626', strokeWidth: 3 } : undefined,
            };
          }),
      ),
    [blocks, selectedEdges],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<BlockNodeType>[]) => {
      const selects = changes.filter((c) => c.type === 'select');
      if (selects.length) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          for (const c of selects) {
            if (c.type !== 'select') continue;
            if (c.selected) next.add(c.id);
            else next.delete(c.id);
          }
          return next;
        });
      }
      const moved = new Map(
        changes.flatMap((c) => (c.type === 'position' && c.position ? [[c.id, c.position] as const] : [])),
      );
      const removed = new Set(changes.flatMap((c) => (c.type === 'remove' ? [c.id] : [])));
      if (moved.size) {
        update((prev) => prev.map((b) => (moved.has(b.id) ? { ...b, position: moved.get(b.id) } : b)), {
          coalesce: `drag:${dragSeq.current}`,
        });
      }
      if (removed.size) {
        update((prev) => removeBlocks(prev, removed));
        setSelectedIds((prev) => new Set([...prev].filter((id) => !removed.has(id))));
      }
    },
    [update],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      const selects = changes.filter((c) => c.type === 'select');
      if (selects.length) {
        setSelectedEdges((prev) => {
          const next = new Set(prev);
          for (const c of selects) {
            if (c.type !== 'select') continue;
            if (c.selected) next.add(c.id);
            else next.delete(c.id);
          }
          return next;
        });
      }
      const removed = changes.flatMap((c) => (c.type === 'remove' ? [c.id] : []));
      if (!removed.length) return;
      update((prev) => disconnect(prev, removed));
      setSelectedEdges(new Set());
    },
    [update],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      if (!c.sourceHandle || c.source === c.target) return;
      update((prev) => prev.map((b) => (b.id === c.source ? connect(b, c.sourceHandle!, c.target) : b)));
    },
    [update],
  );

  const addBlock = (type: NodeType, at?: { x: number; y: number }) => {
    const all = blocks ?? [];
    // Dropped: where it was dropped. Clicked or tapped: under the selected block (and linked
    // to it when it has a free arrow), else under the lowest block, so it never lands on top of another.
    const after = selectedIds.size === 1 ? all.find((b) => selectedIds.has(b.id)) : undefined;
    const lowest = all.reduce<FlowNode | undefined>((low, b) => ((b.position?.y ?? 0) > (low?.position?.y ?? -Infinity) ? b : low), undefined);
    const anchor = after ?? lowest;
    const position = at
      ? { x: at.x - 120, y: at.y - 30 }
      : anchor?.position
        ? { x: anchor.position.x, y: anchor.position.y + 190 }
        : screenToFlowPosition({ x: window.innerWidth / 2 - 120, y: window.innerHeight / 3 });
    const block = createBlock(type, position, all, t);
    const freeHandle = !at && after && type !== 'start' ? outHandles(after).find((h) => !h.target) : undefined;
    update((prev) => [...prev.map((b) => (freeHandle && b.id === after!.id ? connect(b, freeHandle.id, block.id) : b)), block]);
    selectOnly([block.id]);
    setPanel('edit');
    setMobileSheet((sheet) => (sheet === 'add' ? null : sheet));
    if (!at) setTimeout(() => setCenter(position.x + 120, position.y + 40, { zoom: getZoom(), duration: 300 }), 50);
  };

  // Drag a block from the palette and drop it where you want it
  const onDrop = (e: React.DragEvent) => {
    const type = e.dataTransfer.getData(DRAG_TYPE) as NodeType;
    if (!type || !(type in BLOCKS)) return;
    e.preventDefault();
    addBlock(type, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
  };

  const deleteSelection = useCallback(() => {
    if (selectedIds.size) {
      const ids = new Set(selectedIds);
      update((prev) => removeBlocks(prev, ids));
    } else if (selectedEdges.size) {
      const ids = [...selectedEdges];
      update((prev) => disconnect(prev, ids));
    }
    setSelectedIds(new Set());
    setSelectedEdges(new Set());
  }, [selectedIds, selectedEdges, update]);

  /** Copies blocks with new ids; links between copied blocks are kept, links outside are dropped. */
  const pasteBlocks = useCallback(
    (source: FlowNode[]) => {
      if (!source.length || !blocks) return;
      const ids = new Map(source.map((b) => [b.id, newId()]));
      const copies: FlowNode[] = [];
      for (const b of source) {
        let copy: FlowNode = structuredClone({
          ...b,
          id: ids.get(b.id)!,
          position: { x: (b.position?.x ?? 0) + 40, y: (b.position?.y ?? 0) + 40 },
        });
        for (const h of outHandles(copy)) copy = connect(copy, h.id, h.target && ids.get(h.target));
        // A copied /command would clash with the original, so pick a free one
        if (copy.type === 'start') {
          const fresh = createBlock('start', copy.position!, [...blocks, ...copies]);
          if (fresh.type === 'start') copy = { ...copy, trigger: fresh.trigger };
        }
        copies.push(copy);
      }
      update((prev) => [...prev, ...copies]);
      selectOnly(copies.map((c) => c.id));
      // Paste again lands a little further along
      clipboard.current = copies;
    },
    [blocks, update],
  );

  const tidyUp = () => {
    update((prev) => layout(prev.map(({ position, ...b }) => b as FlowNode)));
    setTimeout(() => fitView({ maxZoom: 1, duration: 300 }), 50);
  };

  const validation = useMemo(
    () => (blocks ? flowSchema.safeParse({ version: 1, nodes: blocks }) : null),
    [blocks],
  );
  const problem = validation && !validation.success ? validation.error.issues[0] : null;
  const validFlow: Flow | null = validation?.success ? validation.data : null;
  // Allowed, but almost always a mistake: shown one at a time, with the blocks selected
  const warnings = useMemo(() => (validFlow ? flowWarnings(validFlow) : []), [validFlow]);
  const [warningAt, setWarningAt] = useState(0);
  const showWarning = () => {
    const w = warnings[warningAt % warnings.length];
    if (!w) return;
    setWarningAt((i) => i + 1);
    selectOnly(w.kind === 'loop' ? w.nodeIds : [w.nodeId]);
    toast(warningText(w, t), 'info');
  };

  const applyTemplate = (template: FlowTemplate) => {
    update(() => layout(localizeNodes(template.nodes, t)));
    selectOnly([]);
    setShowTemplates(false);
    setChatKey((k) => k + 1);
    setPanel('test');
    setTimeout(() => fitView({ maxZoom: 1, duration: 300 }), 50);
  };

  // An earlier published version back on the canvas, as one undoable step; it goes live when published
  const openVersion = (nodes: FlowNode[], publishedAt: string) => {
    update(() => layout(nodes));
    selectOnly([]);
    setShowVersions(false);
    setChatKey((k) => k + 1);
    setTimeout(() => fitView({ maxZoom: 1, duration: 300 }), 50);
    toast(t('The version from {date} is on the canvas. Publish to make it live again.', { date: new Date(publishedAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) }), 'info');
  };

  const save = async (): Promise<boolean> => {
    if (!blocks) return false;
    setSaving(true);
    try {
      await flowsApi.save(botId!, { version: 1, nodes: blocks });
      // Commands that were moved into the flow are now part of it
      const moved = movedCommandIds.current;
      movedCommandIds.current = [];
      if (moved.length) {
        await Promise.allSettled(moved.map((cid) => commandsApi.delete(botId!, cid)));
        qc.invalidateQueries({ queryKey: ['commands', botId] });
      }
      // Edits made while this was saving are not in it: they stay unsaved and get their own save
      if (shown.current.blocks === blocks) setDirty(false);
      qc.invalidateQueries({ queryKey: ['flow', botId] });
      return true;
    } catch (err) {
      toast(errorMessage(err, t('Failed to save flow')), 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setPublishing(true);
    try {
      if (dirty && !(await save())) return;
      const { data } = await flowsApi.publish(botId!);
      qc.invalidateQueries({ queryKey: ['flow', botId] });
      qc.invalidateQueries({ queryKey: ['flow-versions', botId] });
      if (bot?.practice) return setConnecting(true);
      if (data.warning) toast(tMessage(data.warning), 'info');
      else toast(bot?.isActive ? t('Published! Your bot is running the new flow.') : t('Published. Activate the bot to go live.'), 'success');
    } catch (err) {
      toast(errorMessage(err, t('Failed to publish')), 'error');
    } finally {
      setPublishing(false);
    }
  };

  useAutosave(blocks, dirty && !problem && !saving && !publishing, save);

  // Keyboard shortcuts: save, undo/redo, copy/paste/duplicate, delete, select all, deselect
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
      } else if (mod && key === 'c' && selectedIds.size) {
        clipboard.current = (blocks ?? []).filter((b) => selectedIds.has(b.id));
      } else if (mod && key === 'v' && clipboard.current.length) {
        e.preventDefault();
        pasteBlocks(clipboard.current);
      } else if (mod && key === 'd' && selectedIds.size) {
        e.preventDefault();
        pasteBlocks((blocks ?? []).filter((b) => selectedIds.has(b.id)));
      } else if (mod && key === 'a') {
        e.preventDefault();
        selectOnly((blocks ?? []).map((b) => b.id));
      } else if (key === 'escape') {
        selectOnly([]);
      }
      // Delete/Backspace are handled by the canvas (deleteKeyCode) so arrows work too
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const startTriggers = new Set((blocks ?? []).flatMap((b) => (b.type === 'start' ? [b.trigger.toLowerCase()] : [])));
  const unmoved = (oldCommands ?? []).filter((c) => !startTriggers.has(c.trigger.toLowerCase()));

  // Picking a step: edit it on the right (a sheet on phones)
  const selectStep = (id: string) => {
    selectOnly([id]);
    setPanel('edit');
    if (window.matchMedia('(max-width: 1023px)').matches) setMobileSheet('edit');
  };
  const insertAt = (slot: Slot, type: NodeType) => {
    const result = insertStep(blocks ?? [], slot.from, slot.handle, type, t);
    update(() => result.blocks);
    selectStep(result.added.id);
  };
  const newCommand = () => {
    const result = addCommand(blocks ?? [], t);
    update(() => result.blocks);
    selectStep(result.added.id);
  };
  const moveCommands = () => {
    movedCommandIds.current = [...movedCommandIds.current, ...unmoved.map((c) => c.id)];
    update((prev) => [...prev, ...commandsToBlocks(unmoved, prev)]);
    toast(t('Moved. They save by themselves.'), 'info');
  };

  const selected = selectedIds.size === 1 ? (blocks?.find((b) => selectedIds.has(b.id)) ?? null) : null;

  if (isLoading || !blocks) {
    return (
      <div className="min-h-screen bg-hob-cream flex items-center justify-center">
        <Spinner className="w-10 h-10" />
      </div>
    );
  }

  const paletteContent = (
    <>
          {PALETTE_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1 pb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 px-1 pt-1">{t(group.title)}</p>
              {group.types.map((type) => {
                const meta = BLOCKS[type];
                const Icon = meta.icon;
                return (
                  <button
                    key={type}
                    onClick={() => addBlock(type)}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DRAG_TYPE, type);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    title={t('Click to add, or drag onto the canvas')}
                    className="w-full flex items-start gap-2.5 p-2 rounded-xl text-left hover:bg-hob-cream transition-colors cursor-grab active:cursor-grabbing"
                  >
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
          ))}
          <div className="text-[11px] text-gray-400 px-1 pt-3 leading-snug space-y-1">
            <p>{t('Click or drag a block onto the canvas. Connect blocks by dragging from a gold dot, or with "go to" on the right.')}</p>
            <p>
              <Kbd>Delete</Kbd> {t("removes what's selected")} · <Kbd>{MOD}+Z</Kbd> {t('undo')} · <Kbd>{MOD}+D</Kbd> {t('duplicate')} ·{' '}
              <Kbd>{MOD}+C</Kbd>/<Kbd>{MOD}+V</Kbd> {t('copy/paste')} · <Kbd>Shift</Kbd>+{t('drag to select many')}
            </p>
          </div>
    </>
  );

  const panelContent = (
    <>
          <div className="grid grid-cols-2 gap-1 m-3 p-1 bg-gray-100 rounded-xl text-sm font-medium">
            <button
              onClick={() => setPanel('edit')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg ${panel === 'edit' ? 'bg-white shadow-sm text-hob-indigo' : 'text-gray-500'}`}
            >
              <Pencil className="w-3.5 h-3.5" /> {t('Edit')}
            </button>
            <button
              onClick={() => setPanel('test')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg ${panel === 'test' ? 'bg-white shadow-sm text-hob-indigo' : 'text-gray-500'}`}
            >
              <MessageCircle className="w-3.5 h-3.5" /> {t('Test chat')}
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-4 pt-1">
            {panel === 'test' ? (
              <TestChat key={chatKey} flow={validFlow} onActiveChange={setActiveId} botId={botId} />
            ) : selected ? (
              <Inspector
                key={selected.id}
                block={selected}
                blocks={blocks}
                onChange={(next) => update((prev) => prev.map((b) => (b.id === next.id ? next : b)), { coalesce: `edit:${next.id}` })}
                onDelete={deleteSelection}
              />
            ) : selectedIds.size > 1 ? (
              <div className="text-sm text-gray-600 space-y-3">
                <h2 className="font-serif text-lg font-bold text-hob-indigo">{t('{count} blocks selected', { count: selectedIds.size })}</h2>
                <p className="text-xs text-gray-500">{t('Drag any of them to move them together.')}</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => pasteBlocks((blocks ?? []).filter((b) => selectedIds.has(b.id)))}>
                    <Copy className="w-3.5 h-3.5" /> {t('Duplicate')}
                  </Button>
                  <Button size="sm" variant="danger" onClick={deleteSelection}>
                    <Trash2 className="w-3.5 h-3.5" /> {t('Delete')}
                  </Button>
                </div>
              </div>
            ) : (
              <HowItWorks onTemplates={() => setShowTemplates(true)} onTest={() => setPanel('test')} />
            )}
          </div>
    </>
  );

  return (
    <div className="h-screen flex flex-col bg-hob-cream">
      {/* Toolbar */}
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
        <h1 className="hidden sm:block font-serif font-bold text-hob-indigo">{t('Flow builder')}</h1>
        <div className="flex items-center gap-0.5 p-0.5 bg-gray-100 rounded-lg text-xs font-medium" role="group" aria-label={t('View')}>
          <button onClick={() => setView('steps')} className={`inline-flex items-center gap-1 px-2 py-1 rounded-md ${view === 'steps' ? 'bg-white shadow-sm text-hob-indigo' : 'text-gray-500'}`}>
            <ListOrdered className="w-3.5 h-3.5" /> {t('Steps')}
          </button>
          <button onClick={() => setView('map')} className={`inline-flex items-center gap-1 px-2 py-1 rounded-md ${view === 'map' ? 'bg-white shadow-sm text-hob-indigo' : 'text-gray-500'}`}>
            <Network className="w-3.5 h-3.5" /> {t('Map')}
          </button>
        </div>
        <DraftStatus className="hidden md:inline-flex ml-2" dirty={dirty} saving={saving} unpublished={!!remote?.hasUnpublishedChanges} publishedAt={remote?.publishedAt} />
        <GuestChip className="hidden md:inline-flex ml-2" />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {problem && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs text-red-600 whitespace-nowrap" title={tMessage(problem.message)}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {t('Needs fixing')}
            </span>
          )}
          {problem && (
            <button
              className="md:hidden p-2 text-red-600"
              aria-label={t('Show the problem')}
              onClick={() => toast(tMessage(problem.message), 'error')}
            >
              <AlertTriangle className="w-5 h-5" />
            </button>
          )}
          {!problem && warnings.length > 0 && (
            <button
              onClick={showWarning}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-amber-700 bg-amber-50 hover:bg-amber-100 whitespace-nowrap"
              title={t('Things to check before you publish. Tap to see the next one.')}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('{count} to check', { count: warnings.length })}</span>
              <span className="sm:hidden">{warnings.length}</span>
            </button>
          )}
          <EditorHelp kind="flow" />
          <div className="flex items-center">
            <IconButton title={`${t('Undo')} (${MOD}+Z)`} disabled={!history.canUndo} onClick={() => { history.undo(); setDirty(true); }}>
              <Undo2 className="w-4 h-4" />
            </IconButton>
            <IconButton title={`${t('Redo')} (${MOD}+Shift+Z)`} disabled={!history.canRedo} onClick={() => { history.redo(); setDirty(true); }}>
              <Redo2 className="w-4 h-4" />
            </IconButton>
            <span className="hidden lg:inline-flex">
              <IconButton title={t('Tidy up: arrange all blocks neatly')} onClick={tidyUp}>
                <Wand2 className="w-4 h-4" />
              </IconButton>
              <IconButton title={t('Published versions: go back to an earlier one')} onClick={() => setShowVersions(true)}>
                <History className="w-4 h-4" />
              </IconButton>
            </span>
          </div>
          {/* Phones: the less common actions live in a menu */}
          <MoreMenu
            className="lg:hidden"
            items={[
              { label: t('Templates'), icon: <LayoutTemplate className="w-4 h-4" />, onClick: () => setShowTemplates(true) },
              { label: t('Tidy up the blocks'), icon: <Wand2 className="w-4 h-4" />, onClick: tidyUp },
              { label: t('Published versions'), icon: <History className="w-4 h-4" />, onClick: () => setShowVersions(true) },
              { label: t('How it works'), icon: <Pencil className="w-4 h-4" />, onClick: () => { selectOnly([]); setMobileSheet('edit'); } },
              { label: t('Submissions'), icon: <ClipboardList className="w-4 h-4" />, onClick: () => navigate(`/bots/${botId}/submissions`) },
              // A way out of the builder: inside Telegram there is no browser back button
              { label: t('App builder'), icon: <Smartphone className="w-4 h-4" />, onClick: () => navigate(`/bots/${botId}/app`) },
              { label: t('Your bot'), icon: <LayoutDashboard className="w-4 h-4" />, onClick: () => navigate(`/bots/${botId}`) },
            ]}
          />
          <Button variant="ghost" size="sm" className="hidden lg:inline-flex" onClick={() => setShowTemplates(true)}>
            <LayoutTemplate className="w-4 h-4" /> <span className="hidden xl:inline">{t('Templates')}</span>
          </Button>
          <Link to={`/bots/${botId}/submissions`} className="hidden lg:block">
            <Button variant="ghost" size="sm">
              <ClipboardList className="w-4 h-4" /> <span className="hidden xl:inline">{t('Submissions')}</span>
            </Button>
          </Link>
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
        {/* Palette */}
        <aside className={`${view === 'map' ? 'hidden lg:block' : 'hidden'} w-52 shrink-0 bg-white border-r border-gray-200 p-3 space-y-1.5 overflow-y-auto`}>
          {paletteContent}
        </aside>

        {/* Canvas */}
        <div
          className="flex-1 min-w-0"
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes(DRAG_TYPE)) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }
          }}
          onDrop={onDrop}
        >
          {view === 'steps' ? (
            <StepsView
              blocks={blocks}
              selectedId={selected?.id ?? null}
              oldCommands={unmoved.length}
              onSelect={selectStep}
              onInsert={insertAt}
              onRemoveStep={(id) => {
                update((prev) => removeStep(prev, id, t));
                setSelectedIds((prev) => new Set([...prev].filter((x) => x !== id)));
              }}
              onRemoveCommand={(id) => {
                update((prev) => removeCommand(prev, id, t));
                selectOnly([]);
              }}
              onAddCommand={newCommand}
              onImportCommands={moveCommands}
            />
          ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeDragStart={() => {
              dragSeq.current += 1;
            }}
            onPaneClick={() => selectOnly([])}
            deleteKeyCode={['Delete', 'Backspace']}
            multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
            selectionKeyCode="Shift"
            fitView
            fitViewOptions={{ maxZoom: 1 }}
            defaultEdgeOptions={{ style: { strokeWidth: 2, stroke: '#1E1B4B' } }}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={20} color="#e5e1d8" />
            {/* Phones zoom with two fingers, so the zoom buttons only show on bigger screens */}
            <Controls showInteractive={false} className="!hidden lg:!flex" />
            <MiniMap pannable zoomable className="!bg-white !hidden xl:!block" />
            {/* Quick actions next to the selected block */}
            {selected && (
              <NodeToolbar nodeId={selected.id} isVisible position={Position.Top} offset={8}>
                <div className="hidden lg:flex gap-1 bg-white rounded-lg shadow-md border border-gray-200 p-1">
                  <IconButton title={`${t('Duplicate')} (${MOD}+D)`} onClick={() => pasteBlocks([selected])}>
                    <Copy className="w-3.5 h-3.5" />
                  </IconButton>
                  <IconButton title={t('Delete (Delete key)')} onClick={deleteSelection} danger>
                    <Trash2 className="w-3.5 h-3.5" />
                  </IconButton>
                </div>
              </NodeToolbar>
            )}
          </ReactFlow>
          )}

          {/* Phones: floating buttons over the canvas */}
          <div
            className="lg:hidden absolute inset-x-0 bottom-0 z-10 p-3 flex items-end gap-2 pointer-events-none"
            style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
          >
            {view === 'map' && (selected || selectedIds.size > 1) ? (
              // Something is selected: what you can do with it
              <div className="pointer-events-auto flex-1 flex items-center gap-1 rounded-2xl bg-white shadow-lg border border-gray-200 p-1.5">
                <span className="flex-1 min-w-0 px-2 text-sm font-medium text-hob-charcoal truncate">
                  {selected ? t(BLOCKS[selected.type].label) : t('{count} blocks', { count: selectedIds.size })}
                </span>
                {selected && (
                  <Button size="sm" onClick={() => setMobileSheet('edit')}>
                    <Pencil className="w-4 h-4" /> {t('Edit')}
                  </Button>
                )}
                {selected && (
                  <IconButton title={t('Add a block after this one')} onClick={() => setMobileSheet('add')}>
                    <Plus className="w-5 h-5" />
                  </IconButton>
                )}
                <IconButton title={t('Duplicate')} onClick={() => pasteBlocks((blocks ?? []).filter((b) => selectedIds.has(b.id)))}>
                  <Copy className="w-5 h-5" />
                </IconButton>
                <IconButton title={t('Delete')} onClick={deleteSelection} danger>
                  <Trash2 className="w-5 h-5" />
                </IconButton>
              </div>
            ) : (
              <>
                <button
                  onClick={() => {
                    setPanel('test');
                    setMobileSheet('test');
                  }}
                  className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white shadow-lg border border-gray-200 px-4 py-3 text-sm font-medium text-hob-indigo"
                >
                  <Play className="w-4 h-4" /> {t('Test the bot')}
                </button>
                {view === 'map' && (
                <button
                  onClick={() => setMobileSheet('add')}
                  aria-label={t('Add a block')}
                  className="pointer-events-auto ml-auto inline-flex items-center gap-2 rounded-full bg-hob-indigo text-white shadow-lg px-5 py-3 text-sm font-semibold"
                >
                  <Plus className="w-5 h-5" /> {t('Add')}
                </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right panel: edit the selected block, or try the bot */}
        <aside className="hidden lg:flex w-80 shrink-0 bg-white border-l border-gray-200 flex-col min-h-0">
          {panelContent}
        </aside>
      </div>

      {/* Phones: pick a block, and the menu closes */}
      <Sheet open={mobileSheet === 'add'} title={t('Add a block')} onClose={() => setMobileSheet(null)}>
        <PickerGrid
          groups={PALETTE_GROUPS.map((g) => ({
            title: t(g.title),
            items: g.types.map((type) => ({ key: type, label: t(BLOCKS[type].label), icon: BLOCKS[type].icon, accent: BLOCKS[type].accent })),
          }))}
          onPick={(type) => addBlock(type as NodeType)}
        />
      </Sheet>
      <Sheet
        open={mobileSheet === 'edit'}
        title={selected ? t('Edit block') : t('How your bot works')}
        tall
        onClose={() => setMobileSheet(null)}
        footer={
          <Button className="w-full" onClick={() => setMobileSheet(null)}>
            {t('Done')}
          </Button>
        }
      >
        <div className="p-4">
          {selected ? (
            <Inspector
              key={selected.id}
              block={selected}
              blocks={blocks}
              onChange={(next) => update((prev) => prev.map((b) => (b.id === next.id ? next : b)), { coalesce: `edit:${next.id}` })}
              onDelete={() => {
                deleteSelection();
                setMobileSheet(null);
              }}
            />
          ) : (
            <HowItWorks
              onTemplates={() => {
                setMobileSheet(null);
                setShowTemplates(true);
              }}
              onTest={() => setMobileSheet('test')}
            />
          )}
        </div>
      </Sheet>
      <Sheet open={mobileSheet === 'test'} title={t('Test chat')} tall onClose={() => setMobileSheet(null)}>
        <div className="h-full flex flex-col p-3">
          <TestChat key={chatKey} flow={validFlow} onActiveChange={setActiveId} hideTitle botId={botId} />
        </div>
      </Sheet>

      {showVersions && <VersionHistory botId={botId!} onOpen={openVersion} onClose={() => setShowVersions(false)} />}
      {showTemplates && (
        <TemplatePicker replaces={(blocks?.length ?? 0) > 2} onPick={applyTemplate} onClose={() => setShowTemplates(false)} />
      )}
    </div>
  );
}

function HowItWorks({ onTemplates, onTest }: { onTemplates: () => void; onTest: () => void }) {
  const { t } = useT();
  const steps = [
    ['1', t('A Command block starts the conversation'), t('e.g. when someone sends /start. Each command also appears in the bot\'s "/" menu.')],
    ['2', t('Blocks run top to bottom along the arrows'), t('Send a message, ask a question, check the answer, save it, or take a payment.')],
    ['3', t('Buttons branch the conversation'), t('Each button gets its own arrow. Put buttons under a message, or show them as a keyboard like an app menu.')],
    ['4', t('Try it, then Publish'), t('The Test chat runs your bot right here. Publish makes it live in Telegram.')],
  ];
  return (
    <div className="text-sm text-gray-600 space-y-4">
      <h2 className="font-serif text-lg font-bold text-hob-indigo">{t('How your bot works')}</h2>
      <ol className="space-y-3">
        {steps.map(([n, title, body]) => (
          <li key={n} className="flex gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-hob-indigo text-white text-xs font-bold flex items-center justify-center">{n}</span>
            <span>
              <span className="block font-medium text-hob-charcoal">{title}</span>
              <span className="block text-xs text-gray-500">{body}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={onTemplates}>
          <LayoutTemplate className="w-4 h-4" /> {t('Start from a template')}
        </Button>
        <Button size="sm" variant="ghost" onClick={onTest}>
          <MessageCircle className="w-4 h-4" /> {t('Try it')}
        </Button>
      </div>
      <p className="text-xs text-gray-400">{t('Click any block on the canvas to edit it.')}</p>
    </div>
  );
}

function TemplatePicker({
  replaces,
  onPick,
  onClose,
}: {
  replaces: boolean;
  onPick: (t: FlowTemplate) => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const [category, setCategory] = useState('All');
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-serif text-2xl font-bold text-hob-indigo">{t('Start from a template')}</h2>
        <p className="text-sm text-gray-500 mb-5">
          {t('Pick one, then change the texts and buttons to fit your business.')}
          {replaces && (
            <span className="block text-amber-700 mt-1">
              {t("This replaces what's on the canvas. Your live bot doesn't change until you publish.")}
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-1.5 mb-4">
          {['All', ...FLOW_CATEGORIES].map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-3 py-1 rounded-full text-sm border ${category === c ? 'bg-hob-indigo text-white border-hob-indigo' : 'border-gray-200 text-gray-600 hover:border-hob-indigo'}`}
            >
              {c === 'All' ? t('All') : t(c)}
            </button>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FLOW_TEMPLATES.filter((tpl) => category === 'All' || tpl.category === category).map((tpl) => (
            <button
              key={tpl.id}
              onClick={() => onPick(tpl)}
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
          <Button variant="ghost" size="sm" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </div>
    </div>
  );
}

function IconButton({
  title,
  onClick,
  disabled,
  danger,
  children,
}: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
      className={`p-2.5 lg:p-1.5 rounded-lg disabled:opacity-30 ${danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-600 hover:bg-gray-100'}`}
    >
      {children}
    </button>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="px-1 py-px rounded border border-gray-200 bg-gray-50 font-sans text-[10px] text-gray-600">{children}</kbd>;
}

/** Removes arrows by their edge ids (`<block id>|<handle id>`). */
function disconnect(blocks: FlowNode[], edgeIds: string[]): FlowNode[] {
  return blocks.map((b) => {
    let next = b;
    for (const edgeId of edgeIds) {
      const [source, handle] = edgeId.split('|');
      if (source === b.id && handle) next = connect(next, handle, undefined);
    }
    return next;
  });
}

/** Deletes blocks and clears every arrow that pointed at them. */
function removeBlocks(blocks: FlowNode[], ids: Set<string>): FlowNode[] {
  if (!ids.size) return blocks;
  return blocks
    .filter((b) => !ids.has(b.id))
    .map((b) => outHandles(b).reduce((acc, h) => (h.target && ids.has(h.target) ? connect(acc, h.id, undefined) : acc), b));
}
