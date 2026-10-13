import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
import { ChevronLeft, Save, Rocket, AlertTriangle, ClipboardList } from 'lucide-react';
import { flowSchema, type FlowNode, type NodeType } from '@hob/flow';
import { botsApi, flowsApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import BlockNode, { type BlockNodeType } from '../components/flow/BlockNode';
import Inspector from '../components/flow/Inspector';
import { BLOCKS, PALETTE, connect, createBlock, layout, outHandles } from '../components/flow/blocks';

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
  const { screenToFlowPosition } = useReactFlow();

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

  useEffect(() => {
    if (remote && blocks === null) setBlocks(layout(remote.draft.nodes));
  }, [remote, blocks]);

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
        data: { block },
      })),
    [blocks, selectedId],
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
    const block = createBlock(type, { x: center.x - 120 + Math.random() * 40, y: center.y - 60 + Math.random() * 40 });
    update((prev) => [...prev, block]);
    setSelectedId(block.id);
  };

  const validation = useMemo(
    () => (blocks ? flowSchema.safeParse({ version: 1, nodes: blocks }) : null),
    [blocks],
  );
  const problem = validation && !validation.success ? validation.error.issues[0] : null;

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
      await flowsApi.publish(botId!);
      qc.invalidateQueries({ queryKey: ['flow', botId] });
      toast(bot?.isActive ? 'Published! Your bot is running the new flow.' : 'Published. Activate the bot to go live.', 'success');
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
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 px-1 mb-2">Add block</p>
          {PALETTE.map((type) => {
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
          <p className="text-[11px] text-gray-400 px-1 pt-3 leading-snug">
            Drag from a gold dot to another block to connect them. Select an arrow or block and press Backspace to delete it.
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
            <MiniMap pannable zoomable className="!bg-white" />
          </ReactFlow>
        </div>

        {/* Inspector */}
        <aside className="w-80 shrink-0 bg-white border-l border-gray-200 p-4 overflow-y-auto">
          {selected ? (
            <Inspector
              key={selected.id}
              block={selected}
              onChange={(next) => update((prev) => prev.map((b) => (b.id === next.id ? next : b)))}
              onDelete={() => {
                update((prev) => removeBlocks(prev, new Set([selected.id])));
                setSelectedId(null);
              }}
            />
          ) : (
            <div className="text-sm text-gray-500 space-y-2">
              <h2 className="font-serif text-lg font-bold text-hob-indigo">Edit a block</h2>
              <p>Select a block on the canvas to edit its text, buttons or settings.</p>
              <p>
                Changes are saved as a draft. Your bot keeps running the last published version until you press{' '}
                <strong>Publish</strong>.
              </p>
            </div>
          )}
        </aside>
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
