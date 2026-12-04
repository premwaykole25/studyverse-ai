import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  NodeProps,
  Position,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  Network,
  Sparkles,
} from 'lucide-react';
import {
  AiErrorBanner,
  EmptyState,
  MaterialSelectorBar,
  SkeletonBlock,
} from '@/components/ui/Common';
import { ApiClientError, generateMindMapApi } from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { MindMapBranchNode, MindMapRecord } from '@/types/studyverse';

interface StudyNodeData extends Record<string, unknown> {
  label: string;
  description: string;
  category: 'core' | 'concept' | 'definition' | 'formula' | 'example';
  hasChildren: boolean;
  isCollapsed: boolean;
  onToggleCollapse?: (nodeId: string) => void;
}

const CATEGORY_STYLES: Record<StudyNodeData['category'], string> = {
  core: 'border-brand-500 bg-gradient-to-br from-brand-600 to-indigo-700 text-white shadow-glow',
  concept:
    'border-indigo-300 bg-white text-slate-900 dark:border-indigo-700 dark:bg-navy-900 dark:text-white',
  definition:
    'border-violet-300 bg-violet-50 text-violet-950 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-100',
  formula:
    'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100',
  example:
    'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100',
};

const MindMapCustomNode: React.FC<NodeProps> = ({ id, data }) => {
  const d = data as StudyNodeData;
  const styleClass = CATEGORY_STYLES[d.category] || CATEGORY_STYLES.concept;

  return (
    <div className={`min-w-[180px] max-w-[230px] rounded-2xl border-2 px-3.5 py-2.5 shadow-soft ${styleClass}`}>
      <Handle type="target" position={Position.Left} className="!h-2.5 !w-2.5 !bg-brand-500" />
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="block text-[9px] font-bold uppercase tracking-wider opacity-70">
            {d.category}
          </span>
          <p className="text-xs font-bold leading-snug">{d.label}</p>
        </div>
        {d.hasChildren && d.onToggleCollapse && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              d.onToggleCollapse?.(id);
            }}
            aria-label={d.isCollapsed ? 'Expand branch' : 'Collapse branch'}
            className="mt-0.5 rounded-md bg-black/10 p-0.5 hover:bg-black/20 dark:bg-white/10"
          >
            {d.isCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
      {d.description && (
        <p className="mt-1 text-[10px] leading-relaxed opacity-85">{d.description}</p>
      )}
      <Handle type="source" position={Position.Right} className="!h-2.5 !w-2.5 !bg-brand-500" />
    </div>
  );
};

const nodeTypes = { studyNode: MindMapCustomNode };

function buildFlowGraph(
  record: MindMapRecord,
  collapsedIds: Set<string>,
  onToggleCollapse: (id: string) => void
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  const rootId = 'root';
  const rootCollapsed = collapsedIds.has(rootId);

  nodes.push({
    id: rootId,
    type: 'studyNode',
    position: { x: 40, y: 260 },
    data: {
      label: record.centralTopic,
      description: record.summary,
      category: 'core',
      hasChildren: record.branches.length > 0,
      isCollapsed: rootCollapsed,
      onToggleCollapse,
    } satisfies StudyNodeData,
  });

  if (rootCollapsed) return { nodes, edges };

  let currentY = 30;
  const xStep = 290;

  const traverse = (
    item: MindMapBranchNode,
    parentId: string,
    depth: number
  ): { centerY: number } => {
    const children = item.children || [];
    const isCollapsed = collapsedIds.has(item.id);

    if (children.length === 0 || isCollapsed) {
      const y = currentY;
      currentY += 120;
      nodes.push({
        id: item.id,
        type: 'studyNode',
        position: { x: 40 + depth * xStep, y },
        data: {
          label: item.label,
          description: item.description,
          category: item.category,
          hasChildren: children.length > 0,
          isCollapsed,
          onToggleCollapse,
        } satisfies StudyNodeData,
      });
      edges.push({
        id: `e-${parentId}-${item.id}`,
        source: parentId,
        target: item.id,
        animated: depth === 1,
        style: { stroke: '#6366f1', strokeWidth: 2 },
      });
      return { centerY: y };
    }

    const childCenters: number[] = [];
    for (const child of children) {
      const res = traverse(child, item.id, depth + 1);
      childCenters.push(res.centerY);
    }

    const avgY =
      childCenters.reduce((a, b) => a + b, 0) / Math.max(1, childCenters.length);

    nodes.push({
      id: item.id,
      type: 'studyNode',
      position: { x: 40 + depth * xStep, y: avgY },
      data: {
        label: item.label,
        description: item.description,
        category: item.category,
        hasChildren: true,
        isCollapsed: false,
        onToggleCollapse,
      } satisfies StudyNodeData,
    });
    edges.push({
      id: `e-${parentId}-${item.id}`,
      source: parentId,
      target: item.id,
      animated: depth === 1,
      style: { stroke: '#6366f1', strokeWidth: 2 },
    });

    return { centerY: avgY };
  };

  const branchYs = record.branches.map((b) => traverse(b, rootId, 1).centerY);
  if (branchYs.length > 0) {
    nodes[0].position.y =
      branchYs.reduce((a, b) => a + b, 0) / branchYs.length;
  }

  return { nodes, edges };
}

export const MindMapsPage: React.FC = () => {
  const { state, activeMaterial, saveMindMap, pushToast } = useStudyVerse();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const flowWrapperRef = useRef<HTMLDivElement>(null);

  const activeMap = useMemo(() => {
    if (!activeMaterial) return null;
    return state.mindMaps.find((m) => m.materialId === activeMaterial.id) || null;
  }, [activeMaterial, state.mindMaps]);

  const handleToggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const { nodes, edges } = useMemo(() => {
    if (!activeMap) return { nodes: [], edges: [] };
    return buildFlowGraph(activeMap, collapsedIds, handleToggleCollapse);
  }, [activeMap, collapsedIds]);

  const handleGenerate = async () => {
    if (!activeMaterial) return;
    setError(null);
    setLoading(true);
    try {
      const res = await generateMindMapApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
      });

      const created: MindMapRecord = {
        id: `mm-${activeMaterial.id}`,
        materialId: activeMaterial.id,
        ...res.data,
        createdAt: new Date().toISOString(),
      };
      saveMindMap(created);
      setCollapsedIds(new Set());
      pushToast({
        title: 'AI Mind Map Generated',
        description: `Visual graph built for "${activeMaterial.title}".`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to generate mind map.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleExportImage = async () => {
    if (!flowWrapperRef.current) return;
    try {
      const dataUrl = await toPng(flowWrapperRef.current, {
        backgroundColor: state.settings.theme === 'dark' ? '#070a14' : '#f8fafc',
        pixelRatio: 2,
      });
      const link = document.createElement('a');
      link.download = `${(activeMap?.centralTopic || 'mindmap')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}.png`;
      link.href = dataUrl;
      link.click();
      pushToast({ title: 'Mind Map Exported as PNG', variant: 'success' });
    } catch {
      pushToast({
        title: 'Export Failed',
        description: 'Could not render mind map image in this browser.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Mind Map Studio
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Interactive concept graphs with expand/collapse branches, pan & zoom, and PNG export.
        </p>
      </div>

      <MaterialSelectorBar
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {activeMap && (
              <>
                <button
                  type="button"
                  onClick={() => setCollapsedIds(new Set())}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={handleExportImage}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export PNG
                </button>
              </>
            )}
            <button
              type="button"
              disabled={!activeMaterial || loading}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate Mind Map
            </button>
          </div>
        }
      />

      <AiErrorBanner error={error} onRetry={handleGenerate} onDismiss={() => setError(null)} />

      {!activeMaterial ? (
        <EmptyState
          icon={<Network className="h-6 w-6" />}
          title="No material selected"
          description="Upload or select a study material to generate an interactive mind map."
          action={
            <Link to="/workspace" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              Import Material
            </Link>
          }
        />
      ) : loading ? (
        <SkeletonBlock lines={7} />
      ) : !activeMap ? (
        <EmptyState
          icon={<Network className="h-6 w-6" />}
          title="No mind map generated for this material yet"
          description={`Click "Generate Mind Map" to visualize "${activeMaterial.title}" as an interactive concept tree.`}
          action={
            <button
              type="button"
              onClick={handleGenerate}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Generate Mind Map
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Click any branch chevron to collapse/expand subtopics. Drag to pan, scroll to zoom.
            </span>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                Concept
              </span>
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                Definition
              </span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                Formula
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                Example
              </span>
            </div>
          </div>

          <div
            ref={flowWrapperRef}
            className="h-[560px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-soft dark:border-slate-800 dark:bg-navy-950"
          >
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              minZoom={0.25}
              maxZoom={2}
            >
              <Background gap={20} size={1} />
              <Controls />
              <MiniMap
                nodeStrokeWidth={3}
                pannable
                zoomable
                className="!rounded-xl !border !border-slate-200 dark:!border-slate-800"
              />
            </ReactFlow>
          </div>
        </div>
      )}
    </div>
  );
};
