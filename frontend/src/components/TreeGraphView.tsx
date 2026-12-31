import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Maximize2,
  Move,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Domain, KnowledgeNode, TreeEdge } from '../api/types';
import { MASTERY_META, PRIORITY_META } from '../constants/labels';
import { MasteryBadge, PriorityBadge } from './StatusBadges';

interface TreeGraphViewProps {
  domains: Domain[];
  nodes: KnowledgeNode[];
  edges: TreeEdge[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

const NODE_WIDTH = 236;
const NODE_HEIGHT = 128;
const COL_GAP = 72;
const ROW_GAP = 26;
const PAD_X = 48;
const PAD_Y = 44;

interface PositionedNode {
  node: KnowledgeNode;
  x: number;
  y: number;
  level: number;
}

function computeDagLayout(
  domains: Domain[],
  nodes: KnowledgeNode[],
  edges: TreeEdge[],
) {
  if (nodes.length === 0) {
    return { positioned: [] as PositionedNode[], width: 640, height: 320 };
  }

  const domainOrder = new Map<string, number>();
  domains.forEach((d, idx) => domainOrder.set(d.id, d.sort_order ?? idx * 10));

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  nodes.forEach((n) => {
    incoming.set(n.id, []);
    outgoing.set(n.id, []);
    inDegree.set(n.id, 0);
  });

  edges.forEach((edge) => {
    if (
      edge.source_id !== edge.target_id &&
      nodeMap.has(edge.source_id) &&
      nodeMap.has(edge.target_id)
    ) {
      incoming.get(edge.target_id)!.push(edge.source_id);
      outgoing.get(edge.source_id)!.push(edge.target_id);
      inDegree.set(edge.target_id, (inDegree.get(edge.target_id) ?? 0) + 1);
    }
  });

  // Topological level calculation with cycle guard
  const queue: string[] = [];
  const levelMap = new Map<string, number>();

  nodes.forEach((n) => {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      queue.push(n.id);
      levelMap.set(n.id, 0);
    }
  });

  const visited = new Set<string>();
  while (queue.length > 0) {
    const id = queue.shift()!;
    visited.add(id);
    const currentLevel = levelMap.get(id) ?? 0;
    for (const nextId of outgoing.get(id) ?? []) {
      const candidate = currentLevel + 1;
      if (candidate > (levelMap.get(nextId) ?? 0)) {
        levelMap.set(nextId, candidate);
      }
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) {
        queue.push(nextId);
      }
    }
  }

  // Fallback for any nodes left in a degenerate cyclic payload
  nodes.forEach((n) => {
    if (!visited.has(n.id)) {
      const fallback = levelMap.get(n.id) ?? 0;
      levelMap.set(n.id, fallback);
    }
  });

  const columns = new Map<number, KnowledgeNode[]>();
  nodes.forEach((n) => {
    const lvl = levelMap.get(n.id) ?? 0;
    const list = columns.get(lvl) ?? [];
    list.push(n);
    columns.set(lvl, list);
  });

  const sortedLevels = Array.from(columns.keys()).sort((a, b) => a - b);
  let maxRows = 1;
  const positioned: PositionedNode[] = [];

  sortedLevels.forEach((lvl, colIdx) => {
    const list = columns.get(lvl) ?? [];
    list.sort((a, b) => {
      const da = domainOrder.get(a.domain_id) ?? 999;
      const db = domainOrder.get(b.domain_id) ?? 999;
      if (da !== db) return da - db;
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.title.localeCompare(b.title, 'zh-CN');
    });
    if (list.length > maxRows) maxRows = list.length;

    const x = PAD_X + colIdx * (NODE_WIDTH + COL_GAP);
    list.forEach((node, rowIdx) => {
      const y = PAD_Y + rowIdx * (NODE_HEIGHT + ROW_GAP);
      positioned.push({ node, x, y, level: lvl });
    });
  });

  const width = Math.max(
    680,
    PAD_X * 2 + sortedLevels.length * NODE_WIDTH + Math.max(0, sortedLevels.length - 1) * COL_GAP,
  );
  const height = Math.max(
    360,
    PAD_Y * 2 + maxRows * NODE_HEIGHT + Math.max(0, maxRows - 1) * ROW_GAP,
  );

  return { positioned, width, height };
}

export function TreeGraphView({
  domains,
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
}: TreeGraphViewProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.92);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragState = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const domainNameMap = useMemo(
    () => new Map(domains.map((d) => [d.id, d.name])),
    [domains],
  );

  const layout = useMemo(
    () => computeDagLayout(domains, nodes, edges),
    [domains, nodes, edges],
  );

  const posMap = useMemo(
    () => new Map(layout.positioned.map((p) => [p.node.id, p])),
    [layout.positioned],
  );

  const nodeStatusMap = useMemo(
    () => new Map(nodes.map((n) => [n.id, n.mastery_status])),
    [nodes],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button[data-node-card="true"]')) {
      return;
    }
    dragState.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (!state || !state.active || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      state.moved = true;
    }
    setOffset({ x: state.originX + dx, y: state.originY + dy });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState.current?.pointerId === e.pointerId) {
      dragState.current = null;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  const zoomBy = (delta: number) => {
    setScale((prev) => Number(Math.min(1.8, Math.max(0.4, prev + delta)).toFixed(2)));
  };

  const resetView = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const fitToViewport = () => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      resetView();
      return;
    }
    const sx = (rect.width - 24) / layout.width;
    const sy = (rect.height - 24) / layout.height;
    const nextScale = Number(Math.min(1.15, Math.max(0.4, Math.min(sx, sy))).toFixed(2));
    setScale(nextScale);
    setOffset({
      x: Math.max(0, Math.round((rect.width - layout.width * nextScale) / 2)),
      y: 12,
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Move className="h-3.5 w-3.5 text-slate-400" />
            拖拽空白处平移 · 点击节点查看 10 项教学详情
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <span className="h-2.5 w-2.5 rounded-sm border border-amber-400 bg-amber-50" />
            虚线：未掌握前置
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <span className="h-2.5 w-2.5 rounded-sm border border-emerald-400 bg-emerald-50" />
            绿线：已掌握前置
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => zoomBy(-0.15)}
            aria-label="缩小图谱"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[52px] text-center text-xs font-semibold tabular-nums text-slate-700">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomBy(0.15)}
            aria-label="放大图谱"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={fitToViewport}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">适应画布</span>
          </button>
          <button
            type="button"
            onClick={resetView}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">重置</span>
          </button>
        </div>
      </div>

      {/* Interactive DAG Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'none' }}
        className="relative h-[560px] w-full cursor-grab overflow-hidden bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] active:cursor-grabbing sm:h-[620px]"
      >
        <div
          className="relative origin-top-left transition-transform duration-75"
          style={{
            width: `${layout.width}px`,
            height: `${layout.height}px`,
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          }}
        >
          {/* SVG Edges */}
          <svg
            width={layout.width}
            height={layout.height}
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="arrow-default"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="#94a3b8" />
              </marker>
              <marker
                id="arrow-unmet"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="#d97706" />
              </marker>
              <marker
                id="arrow-mastered"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="#059669" />
              </marker>
              <marker
                id="arrow-outgoing"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="#0284c7" />
              </marker>
            </defs>

            {edges.map((edge) => {
              const from = posMap.get(edge.source_id);
              const to = posMap.get(edge.target_id);
              if (!from || !to) return null;

              const startX = from.x + NODE_WIDTH;
              const startY = from.y + NODE_HEIGHT / 2;
              const endX = to.x;
              const endY = to.y + NODE_HEIGHT / 2;
              const dx = Math.max(44, Math.abs(endX - startX) * 0.45);
              const d = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

              const isIncoming = selectedNodeId === edge.target_id;
              const isOutgoing = selectedNodeId === edge.source_id;
              const sourceMastered = nodeStatusMap.get(edge.source_id) === 'mastered';

              let stroke = '#94a3b8';
              let strokeWidth = 1.6;
              let dash: string | undefined;
              let marker = 'url(#arrow-default)';
              let opacity = selectedNodeId ? 0.25 : 0.72;

              if (isIncoming) {
                opacity = 1;
                strokeWidth = 2.6;
                if (sourceMastered) {
                  stroke = '#059669';
                  marker = 'url(#arrow-mastered)';
                } else {
                  stroke = '#d97706';
                  dash = '6 4';
                  marker = 'url(#arrow-unmet)';
                }
              } else if (isOutgoing) {
                opacity = 0.95;
                strokeWidth = 2.4;
                stroke = '#0284c7';
                marker = 'url(#arrow-outgoing)';
              }

              return (
                <path
                  key={`${edge.source_id}->${edge.target_id}`}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dash}
                  markerEnd={marker}
                  opacity={opacity}
                />
              );
            })}
          </svg>

          {/* Positioned Node Cards */}
          {layout.positioned.map(({ node, x, y }) => {
            const masteryMeta = MASTERY_META[node.mastery_status];
            const priorityMeta = PRIORITY_META[node.priority];
            const isSelected = selectedNodeId === node.id;
            const hasUnmet = node.unmet_prerequisites.length > 0;
            const domainName = domainNameMap.get(node.domain_id) ?? node.domain_id;

            return (
              <button
                key={node.id}
                type="button"
                data-node-card="true"
                onClick={() => onSelectNode(node.id)}
                style={{
                  left: `${x}px`,
                  top: `${y}px`,
                  width: `${NODE_WIDTH}px`,
                  height: `${NODE_HEIGHT}px`,
                }}
                className={`absolute flex flex-col justify-between rounded-2xl border-2 bg-white p-3 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  isSelected
                    ? 'border-sky-600 ring-4 ring-sky-100'
                    : masteryMeta.cardBorderClass ?? 'border-slate-200'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] font-medium text-slate-500">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${priorityMeta.dotClass}`}
                      />
                      <span className="truncate">{domainName}</span>
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                      约 {node.estimated_minutes}m
                    </span>
                  </div>
                  <div className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
                    {node.title}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <PriorityBadge priority={node.priority} />
                    <MasteryBadge status={node.mastery_status} />
                  </div>
                  {hasUnmet && (
                    <span
                      title={`有 ${node.unmet_prerequisites.length} 个未掌握前置`}
                      className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {node.unmet_prerequisites.length}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
