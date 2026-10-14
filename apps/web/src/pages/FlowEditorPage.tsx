import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ChevronLeft, Save, Rocket, AlertTriangle, ClipboardList, MessageCircle, Pencil, LayoutTemplate } from 'lucide-react';
import { flowSchema, type Flow, type FlowNode, type NodeType } from '@hob/flow';
import { botsApi, flowsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import HomeLogo from '../components/layout/HomeLogo';
import Spinner from '../components/ui/Spinner';
import BlockNode, { type BlockNodeType } from '../components/flow/BlockNode';
import Inspector from '../components/flow/Inspector';
import TestChat from '../components/flow/TestChat';
import { FLOW_TEMPLATES, type FlowTemplate } from '../components/flow/templates';
import { BLOCKS, PALETTE_GROUPS, connect, createBlock, layout, outHandles } from '../components/flow/blocks';

const nodeTypes = { block: BlockNode };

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
  const qc = useQueryClient();
  const { screenToFlowPosition, fitView } = useReactFlow();

  const { data: bot } = useQuery({
    queryKey: ['bot', botId],
    queryFn: () => botsApi.get(botId!).then((r) => r.data.bot),
    enabled: !!botId,
  });
  const { data: remote, isLoading } = useQuery({
    queryKey: ['flow', botId],
    queryFn: () => flowsApi.get(botId!).then((r) => r.data),
    enabled: !!botId,
  });

  // The flow's blocks are the single source of truth; canvas nodes and edges are derived
  const [blocks, setBlocks] = useState<FlowNode[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [panel, setPanel] = useState<'edit' | 'test'>('edit');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  // Bumped to restart the test chat when the whole flow is replaced
  const [chatKey, setChatKey] = useState(0);

  // ?template=<id> (from the Templates page) loads that template as an unsaved draft
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (!remote || blocks !== null) return;
    const template = FLOW_TEMPLATES.find((t) => t.id === searchParams.get('template'));
    if (template) {
      setBlocks(layout(structuredClone(template.nodes)));
      setDirty(true);
      setPanel('test');
      setSearchParams({}, { replace: true });
      toast(`"${template.name}" loaded. Try it in the test chat, then Publish.`, 'info');
    } else {
      setBlocks(layout(remote.draft.nodes));
    }
  }, [remote, blocks, searchParams, setSearchParams, toast]);

  const update = useCallback((fn: (prev: FlowNode[]) => FlowNode[]) => {
    setBlocks((prev) => (prev ? fn(prev) : prev));
    setDirty(true);
  }, []);

  const nodes: BlockNodeType[] = useMemo(
    () =>
      (blocks ?? []).map((block) => ({
        id: block.id,
        type: 'block',
        position: block.position ?? { x: 0, y: 0 },
        selected: block.id === selectedId,
        data: { block, active: panel === 'test' && block.id === activeId },
      })),
    [blocks, selectedId, panel, activeId],
  );

  const edges: Edge[] = useMemo(
    () =>
      (blocks ?? []).flatMap((block) =>
        outHandles(block)
          .filter((h) => h.target)
          .map((h) => ({
            id: `${block.id}|${h.id}`,
            source: block.id,
            sourceHandle: h.id,
            target: h.target!,
            animated: block.type === 'start',
          })),
      ),
    [blocks],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<BlockNodeType>[]) => {
      for (const change of changes) {
        if (change.type === 'select' && change.selected) setSelectedId(change.id);
      }
      const moved = new Map(
        changes.flatMap((c) => (c.type === 'position' && c.position ? [[c.id, c.position] as const] : [])),
      );
      const removed = new Set(changes.flatMap((c) => (c.type === 'remove' ? [c.id] : [])));
      if (!moved.size && !removed.size) return;
      update((prev) => removeBlocks(prev.map((b) => (moved.has(b.id) ? { ...b, position: moved.get(b.id) } : b)), removed));
    },
    [update],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      const removed = changes.flatMap((c) => (c.type === 'remove' ? [c.id] : []));
      if (!removed.length) return;
      update((prev) =>
        prev.map((b) => {
          let next = b;
          for (const edgeId of removed) {
            const [source, handle] = edgeId.split('|');
            if (source === b.id && handle) next = connect(next, handle, undefined);
          }
          return next;
        }),
      );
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

  const addBlock = (type: NodeType) => {
    const center = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    const block = createBlock(type, { x: center.x - 120 + Math.random() * 40, y: center.y - 60 + Math.random() * 40 }, blocks ?? []);
    update((prev) => [...prev, block]);
    setSelectedId(block.id);
  };

  const validation = useMemo(
    () => (blocks ? flowSchema.safeParse({ version: 1, nodes: blocks }) : null),
    [blocks],
  );
  const problem = validation && !validation.success ? validation.error.issues[0] : null;
  const validFlow: Flow | null = validation?.success ? validation.data : null;

  const applyTemplate = (template: FlowTemplate) => {
    update(() => layout(structuredClone(template.nodes)));
    setSelectedId(null);
    setShowTemplates(false);
    setChatKey((k) => k + 1);
    setPanel('test');
    setTimeout(() => fitView({ maxZoom: 1, duration: 300 }), 50);
  };

  const save = async (): Promise<boolean> => {
    if (!blocks) return false;
    setSaving(true);
    try {
      await flowsApi.save(botId!, { version: 1, nodes: blocks });
      setDirty(false);
      qc.invalidateQueries({ queryKey: ['flow', botId] });
      return true;
    } catch (err) {
      toast(errorMessage(err, 'Failed to save flow'), 'error');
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
      if (data.warning) toast(data.warning, 'info');
      else toast(bot?.isActive ? 'Published! Your bot is running the new flow.' : 'Published. Activate the bot to go live.', 'success');
    } catch (err) {
      toast(errorMessage(err, 'Failed to publish'), 'error');
    } finally {
      setPublishing(false);
    }
  };

  // Ctrl/Cmd+S saves
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        if (dirty && !problem) void save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const selected = blocks?.find((b) => b.id === selectedId) ?? null;

  if (isLoading || !blocks) {
    return (
      <div className="min-h-screen bg-hob-cream flex items-center justify-center">
        <Spinner className="w-10 h-10" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-hob-cream">
      {/* Toolbar */}
      <header className="flex items-center gap-3 px-4 py-2.5 bg-white border-b border-gray-200">
        <HomeLogo />
        <Link to={`/bots/${botId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-hob-indigo">
          <ChevronLeft className="w-4 h-4" /> {bot?.name ?? 'Bot'}
        </Link>
        <span className="text-gray-300">/</span>
        <h1 className="font-serif font-bold text-hob-indigo">Flow builder</h1>
        <span className="text-xs text-gray-400 ml-2">
          {dirty ? 'Unsaved changes' : remote?.publishedAt ? `Published ${new Date(remote.publishedAt).toLocaleString()}` : 'Not published yet'}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {problem && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs text-red-600 max-w-xs truncate" title={problem.message}>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {problem.message}
            </span>
          )}
          <Button variant="ghost" size="sm" onClick={() => setShowTemplates(true)}>
            <LayoutTemplate className="w-4 h-4" /> Templates
          </Button>
          <Link to={`/bots/${botId}/submissions`}>
            <Button variant="ghost" size="sm">
              <ClipboardList className="w-4 h-4" /> Submissions
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={() => void save()} loading={saving} disabled={!dirty || !!problem}>
            <Save className="w-4 h-4" /> Save
          </Button>
          <Button size="sm" onClick={publish} loading={publishing} disabled={!!problem}>
            <Rocket className="w-4 h-4" /> Publish
          </Button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Palette */}
        <aside className="w-52 shrink-0 bg-white border-r border-gray-200 p-3 space-y-1.5 overflow-y-auto">
          {PALETTE_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1 pb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 px-1 pt-1">{group.title}</p>
              {group.types.map((type) => {
                const meta = BLOCKS[type];
                const Icon = meta.icon;
                return (
                  <button
                    key={type}
                    onClick={() => addBlock(type)}
                    className="w-full flex items-start gap-2.5 p-2 rounded-xl text-left hover:bg-hob-cream transition-colors"
                  >
                    <span className={`p-1.5 rounded-lg ${meta.accent}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span>
                      <span className="block text-sm font-medium text-hob-charcoal">{meta.label}</span>
                      <span className="block text-[11px] text-gray-500 leading-tight">{meta.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
          <p className="text-[11px] text-gray-400 px-1 pt-3 leading-snug">
            Connect blocks by dragging from a gold dot to another block, or pick "go to" in the panel on the right.
            Select a block or arrow and press Backspace to delete it.
          </p>
        </aside>

        {/* Canvas */}
        <div className="flex-1 min-w-0">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onPaneClick={() => setSelectedId(null)}
            fitView
            fitViewOptions={{ maxZoom: 1 }}
            defaultEdgeOptions={{ style: { strokeWidth: 2, stroke: '#1E1B4B' } }}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={20} color="#e5e1d8" />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable className="!bg-white !hidden xl:!block" />
          </ReactFlow>
        </div>

        {/* Right panel: edit the selected block, or try the bot */}
        <aside className="w-80 shrink-0 bg-white border-l border-gray-200 flex flex-col min-h-0">
          <div className="grid grid-cols-2 gap-1 m-3 p-1 bg-gray-100 rounded-xl text-sm font-medium">
            <button
              onClick={() => setPanel('edit')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg ${panel === 'edit' ? 'bg-white shadow-sm text-hob-indigo' : 'text-gray-500'}`}
            >
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
            <button
              onClick={() => setPanel('test')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg ${panel === 'test' ? 'bg-white shadow-sm text-hob-indigo' : 'text-gray-500'}`}
            >
              <MessageCircle className="w-3.5 h-3.5" /> Test chat
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-4 pt-1">
            {panel === 'test' ? (
              <TestChat key={chatKey} flow={validFlow} onActiveChange={setActiveId} />
            ) : selected ? (
              <Inspector
                key={selected.id}
                block={selected}
                blocks={blocks}
                onChange={(next) => update((prev) => prev.map((b) => (b.id === next.id ? next : b)))}
                onDelete={() => {
                  update((prev) => removeBlocks(prev, new Set([selected.id])));
                  setSelectedId(null);
                }}
              />
            ) : (
              <HowItWorks onTemplates={() => setShowTemplates(true)} onTest={() => setPanel('test')} />
            )}
          </div>
        </aside>
      </div>

      {showTemplates && (
        <TemplatePicker replaces={(blocks?.length ?? 0) > 2} onPick={applyTemplate} onClose={() => setShowTemplates(false)} />
      )}
    </div>
  );
}

function HowItWorks({ onTemplates, onTest }: { onTemplates: () => void; onTest: () => void }) {
  const steps = [
    ['1', 'A Command block starts the conversation', 'e.g. when someone sends /start. Each command also appears in the bot\'s "/" menu.'],
    ['2', 'Blocks run top to bottom along the arrows', 'Send a message, ask a question, check the answer, save it, or take a payment.'],
    ['3', 'Buttons branch the conversation', 'Each button gets its own arrow. Put buttons under a message, or show them as a keyboard like an app menu.'],
    ['4', 'Try it, then Publish', 'The Test chat runs your bot right here. Publish makes it live in Telegram.'],
  ];
  return (
    <div className="text-sm text-gray-600 space-y-4">
      <h2 className="font-serif text-lg font-bold text-hob-indigo">How your bot works</h2>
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
          <LayoutTemplate className="w-4 h-4" /> Start from a template
        </Button>
        <Button size="sm" variant="ghost" onClick={onTest}>
          <MessageCircle className="w-4 h-4" /> Try it
        </Button>
      </div>
      <p className="text-xs text-gray-400">Click any block on the canvas to edit it.</p>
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
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full p-6 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-serif text-2xl font-bold text-hob-indigo">Start from a template</h2>
        <p className="text-sm text-gray-500 mb-5">
          Pick one, then change the texts and buttons to fit your business.
          {replaces && (
            <span className="block text-amber-700 mt-1">
              This replaces what's on the canvas. Your live bot doesn't change until you publish.
            </span>
          )}
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FLOW_TEMPLATES.map((t) => (
            <button
              key={t.id}
              onClick={() => onPick(t)}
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
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}

/** Deletes blocks and clears every arrow that pointed at them. */
function removeBlocks(blocks: FlowNode[], ids: Set<string>): FlowNode[] {
  if (!ids.size) return blocks;
  return blocks
    .filter((b) => !ids.has(b.id))
    .map((b) => outHandles(b).reduce((acc, h) => (h.target && ids.has(h.target) ? connect(acc, h.id, undefined) : acc), b));
}
