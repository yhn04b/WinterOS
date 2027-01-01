import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Clock3,
  ExternalLink,
  GitBranch,
  PlayCircle,
  Sparkles,
  X,
} from 'lucide-react';
import type { Domain, KnowledgeNode, TreeEdge } from '../api/types';
import { MASTERY_META, PRIORITY_META } from '../constants/labels';
import { calcPercent, formatMinutes } from '../utils/format';
import { MasteryBadge, PriorityBadge } from './StatusBadges';

interface TreeGraphViewProps {
  domains: Domain[];
  nodes: KnowledgeNode[];
  edges: TreeEdge[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onlyCoreActive?: boolean;
  onToggleOnlyCore?: () => void;
}

interface BuiltinStageDef {
  id: string;
  stageNumber: number;
  title: string;
  domainIds: readonly string[];
}

const BUILTIN_STAGES: readonly BuiltinStageDef[] = [
  {
    id: 'stage_1',
    stageNumber: 1,
    title: '打好工具与数学直觉',
    domainIds: ['python_sci', 'math_foundations'],
  },
  {
    id: 'stage_2',
    stageNumber: 2,
    title: '看懂脑电波与信号',
    domainIds: ['dsp', 'eeg_bci'],
  },
  {
    id: 'stage_3',
    stageNumber: 3,
    title: '机器学习与 PyTorch 动手练',
    domainIds: ['ml_dl', 'pytorch'],
  },
  {
    id: 'stage_4',
    stageNumber: 4,
    title: '读懂 Transformer 与 LaBraM 复现',
    domainIds: ['transformer_pretrain', 'labram_repro'],
  },
];

const BUILTIN_DOMAIN_IDS = new Set<string>(
  BUILTIN_STAGES.flatMap((stage) => stage.domainIds),
);

interface RoadmapStage {
  id: string;
  badge: string;
  title: string;
  domainNames: string[];
  nodes: KnowledgeNode[];
  masteredCount: number;
  totalMinutes: number;
  progressPercent: number;
}

function isNodeReadyToStart(node: KnowledgeNode): boolean {
  return (
    (node.mastery_status === 'not_started' || node.mastery_status === 'review_needed') &&
    node.unmet_prerequisites.length === 0
  );
}

function makeStage(
  id: string,
  badge: string,
  title: string,
  domainNames: string[],
  nodes: KnowledgeNode[],
): RoadmapStage {
  const masteredCount = nodes.filter((n) => n.mastery_status === 'mastered').length;
  const totalMinutes = nodes.reduce((sum, n) => sum + (n.estimated_minutes || 0), 0);
  return {
    id,
    badge,
    title,
    domainNames,
    nodes,
    masteredCount,
    totalMinutes,
    progressPercent: calcPercent(masteredCount, nodes.length),
  };
}

function buildRoadmapStages(domains: Domain[], nodes: KnowledgeNode[]): RoadmapStage[] {
  const domainMap = new Map(domains.map((d) => [d.id, d]));
  const stages: RoadmapStage[] = [];
  const placedNodeIds = new Set<string>();
  let maxBuiltInStageNum = 0;

  // 1. Built-in 4 stages for BCI roadmap
  for (const def of BUILTIN_STAGES) {
    const stageDomainOrder = new Map<string, number>();
    def.domainIds.forEach((id, idx) => stageDomainOrder.set(id, idx));

    const stageNodes = nodes
      .filter((n) => stageDomainOrder.has(n.domain_id))
      .sort((a, b) => {
        const da = stageDomainOrder.get(a.domain_id) ?? 999;
        const db = stageDomainOrder.get(b.domain_id) ?? 999;
        if (da !== db) return da - db;
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
        return a.title.localeCompare(b.title, 'zh-CN');
      });

    if (stageNodes.length === 0) continue;
    stageNodes.forEach((n) => placedNodeIds.add(n.id));
    maxBuiltInStageNum = Math.max(maxBuiltInStageNum, def.stageNumber);

    const presentDomainIds = def.domainIds.filter((id) =>
      stageNodes.some((n) => n.domain_id === id),
    );
    const domainNames = presentDomainIds.map((id) => domainMap.get(id)?.name ?? id);

    stages.push(makeStage(def.id, `阶段 ${def.stageNumber}`, def.title, domainNames, stageNodes));
  }

  // 2. Graceful fallback for custom imported domains sorted by sort_order (groups of 2)
  const customDomains = domains
    .filter((d) => !BUILTIN_DOMAIN_IDS.has(d.id))
    .slice()
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.name.localeCompare(b.name, 'zh-CN');
    })
    .filter((d) => nodes.some((n) => n.domain_id === d.id));

  let nextStageNum = maxBuiltInStageNum > 0 ? Math.max(maxBuiltInStageNum, stages.length) + 1 : 1;

  for (let i = 0; i < customDomains.length; i += 2) {
    const chunk = customDomains.slice(i, i + 2);
    const chunkOrder = new Map<string, number>();
    chunk.forEach((d, idx) => chunkOrder.set(d.id, idx));

    const chunkNodes = nodes
      .filter((n) => chunkOrder.has(n.domain_id) && !placedNodeIds.has(n.id))
      .sort((a, b) => {
        const da = chunkOrder.get(a.domain_id) ?? 999;
        const db = chunkOrder.get(b.domain_id) ?? 999;
        if (da !== db) return da - db;
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
        return a.title.localeCompare(b.title, 'zh-CN');
      });

    if (chunkNodes.length === 0) continue;
    chunkNodes.forEach((n) => placedNodeIds.add(n.id));

    stages.push(
      makeStage(
        `custom_${chunk.map((d) => d.id).join('_')}`,
        `阶段 ${nextStageNum++}`,
        chunk.map((d) => d.name).join(' · '),
        chunk.map((d) => d.name),
        chunkNodes,
      ),
    );
  }

  // 3. Defensive fallback for any orphan nodes whose domain is missing
  const orphanNodes = nodes
    .filter((n) => !placedNodeIds.has(n.id))
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.title.localeCompare(b.title, 'zh-CN');
    });

  if (orphanNodes.length > 0) {
    stages.push(
      makeStage(
        'stage_other',
        `阶段 ${nextStageNum}`,
        '其他领域',
        ['未归类领域'],
        orphanNodes,
      ),
    );
  }

  return stages;
}

export function TreeGraphView({
  domains,
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  onlyCoreActive = false,
  onToggleOnlyCore,
}: TreeGraphViewProps) {
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());

  const domainNameMap = useMemo(
    () => new Map(domains.map((d) => [d.id, d.name])),
    [domains],
  );

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  useEffect(() => {
    if (focusedNodeId && !nodeMap.has(focusedNodeId)) {
      setFocusedNodeId(null);
    }
  }, [focusedNodeId, nodeMap]);

  const stages = useMemo(() => buildRoadmapStages(domains, nodes), [domains, nodes]);

  const activeFocusId =
    focusedNodeId && nodeMap.has(focusedNodeId) ? focusedNodeId : null;
  const focusedNode = activeFocusId ? nodeMap.get(activeFocusId) ?? null : null;

  const { prereqIds, prereqNodes, dependentIds, dependentNodes } = useMemo(() => {
    if (!activeFocusId || !focusedNode) {
      return {
        prereqIds: new Set<string>(),
        prereqNodes: [] as KnowledgeNode[],
        dependentIds: new Set<string>(),
        dependentNodes: [] as KnowledgeNode[],
      };
    }

    const pSet = new Set<string>();
    edges.forEach((edge) => {
      if (
        edge.target_id === activeFocusId &&
        edge.source_id !== activeFocusId &&
        nodeMap.has(edge.source_id)
      ) {
        pSet.add(edge.source_id);
      }
    });
    focusedNode.prerequisite_ids.forEach((id) => {
      if (id !== activeFocusId && nodeMap.has(id)) {
        pSet.add(id);
      }
    });

    const dSet = new Set<string>();
    edges.forEach((edge) => {
      if (
        edge.source_id === activeFocusId &&
        edge.target_id !== activeFocusId &&
        nodeMap.has(edge.target_id)
      ) {
        dSet.add(edge.target_id);
      }
    });

    const sortByOrder = (a: KnowledgeNode, b: KnowledgeNode) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.title.localeCompare(b.title, 'zh-CN');
    };

    const pNodes = Array.from(pSet)
      .map((id) => nodeMap.get(id)!)
      .sort(sortByOrder);
    const dNodes = Array.from(dSet)
      .map((id) => nodeMap.get(id)!)
      .sort(sortByOrder);

    return {
      prereqIds: pSet,
      prereqNodes: pNodes,
      dependentIds: dSet,
      dependentNodes: dNodes,
    };
  }, [activeFocusId, focusedNode, edges, nodeMap]);

  const jumpToFocusNode = (nodeId: string) => {
    setFocusedNodeId(nodeId);
    const el = cardRefs.current.get(nodeId);
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="space-y-4">
      {/* Roadmap Toolbar & Legend */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {onToggleOnlyCore && (
              <button
                type="button"
                aria-pressed={Boolean(onlyCoreActive)}
                onClick={onToggleOnlyCore}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
                  onlyCoreActive
                    ? 'border-rose-300 bg-rose-50 text-rose-800 ring-2 ring-rose-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                只看寒假主线（核心必学）
              </button>
            )}
            <span className="text-xs text-slate-500">
              自上而下自然滚动 · 点卡片查看 10 项教学详情 · 点「查关系」按需查看前置与解锁
            </span>
          </div>

          <div
            aria-label="路线图图例"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600"
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              已掌握
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              学习中
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-300">
                可开始
              </span>
              现在可开始
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-amber-500 bg-amber-50" />
              有未掌握前置
            </span>
          </div>
        </div>
      </div>

      {/* Sticky On-Demand Relation Bar */}
      {focusedNode && (
        <div
          role="region"
          aria-label="当前节点上下游关系"
          className="lg:sticky lg:top-2 z-20 rounded-2xl border border-sky-200 bg-sky-50/95 p-3.5 shadow-md backdrop-blur sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <GitBranch className="h-4 w-4 shrink-0 text-sky-700" />
              <p className="truncate text-sm font-bold text-slate-900">
                正在查看关系：{focusedNode.title}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectNode(focusedNode.id)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                打开详情
              </button>
              <button
                type="button"
                onClick={() => setFocusedNodeId(null)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                取消聚焦
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                <ArrowUp className="h-3.5 w-3.5 text-amber-600" />
                前置（{prereqNodes.length}）
              </div>
              {prereqNodes.length === 0 ? (
                <p className="text-xs text-slate-500">当前筛选范围内没有直接前置节点。</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {prereqNodes.map((item) => {
                    const mastered = item.mastery_status === 'mastered';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => jumpToFocusNode(item.id)}
                        className={`inline-flex min-h-[44px] min-w-[44px] max-w-full items-center gap-1.5 rounded-xl border px-3 text-left text-xs font-medium transition-colors ${
                          mastered
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-dashed border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        <span className="shrink-0 font-semibold">↑</span>
                        <span className="truncate">{item.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                <ArrowDown className="h-3.5 w-3.5 text-sky-600" />
                解锁后续（{dependentNodes.length}）
              </div>
              {dependentNodes.length === 0 ? (
                <p className="text-xs text-slate-500">当前筛选范围内没有直接后续节点。</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {dependentNodes.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => jumpToFocusNode(item.id)}
                      className="inline-flex min-h-[44px] min-w-[44px] max-w-full items-center gap-1.5 rounded-xl border border-sky-300 bg-white px-3 text-left text-xs font-medium text-sky-800 transition-colors hover:bg-sky-100"
                    >
                      <span className="shrink-0 font-semibold">↓</span>
                      <span className="truncate">{item.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Phased Learning Roadmap */}
      <div className="space-y-3">
        {stages.map((stage, stageIndex) => (
          <div key={stage.id}>
            <section
              aria-label={`${stage.badge} ${stage.title}`}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              {/* Stage Header */}
              <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex shrink-0 items-center rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                      {stage.badge}
                    </span>
                    <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                      {stage.title}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {stage.domainNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="w-full shrink-0 space-y-1.5 lg:w-64">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="font-semibold tabular-nums text-slate-800">
                      已掌握 {stage.masteredCount} / {stage.nodes.length}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-slate-500">
                      <Clock3 className="h-3.5 w-3.5" />
                      预计总时长 {formatMinutes(stage.totalMinutes)}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${stage.title}掌握进度`}
                    aria-valuenow={stage.progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                  >
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${stage.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Stage Node Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {stage.nodes.map((node) => {
                  const masteryMeta = MASTERY_META[node.mastery_status];
                  const priorityMeta = PRIORITY_META[node.priority];
                  const isSelected = selectedNodeId === node.id;
                  const isFocused = activeFocusId === node.id;
                  const isPrereq = activeFocusId !== null && prereqIds.has(node.id);
                  const isDependent =
                    activeFocusId !== null && dependentIds.has(node.id);
                  const isDimmed =
                    activeFocusId !== null && !isFocused && !isPrereq && !isDependent;

                  const readyToStart = isNodeReadyToStart(node);
                  const unmetCount = node.unmet_prerequisites.length;
                  const domainName = domainNameMap.get(node.domain_id) ?? node.domain_id;

                  let cardStyle =
                    masteryMeta.cardBorderClass ?? 'border-slate-200';
                  let relationRole: 'focused' | 'prereq' | 'dependent' | null = null;

                  if (isFocused) {
                    cardStyle = 'border-sky-600 ring-4 ring-sky-100';
                    relationRole = 'focused';
                  } else if (isPrereq) {
                    cardStyle =
                      node.mastery_status === 'mastered'
                        ? 'border-emerald-500 ring-2 ring-emerald-100'
                        : 'border-dashed border-amber-500 ring-2 ring-amber-100';
                    relationRole = 'prereq';
                  } else if (isDependent) {
                    cardStyle = 'border-sky-500 ring-2 ring-sky-100';
                    relationRole = 'dependent';
                  } else if (isSelected) {
                    cardStyle = 'border-sky-600 ring-2 ring-sky-100';
                  }

                  return (
                    <div
                      key={node.id}
                      ref={(el) => {
                        if (el) {
                          cardRefs.current.set(node.id, el);
                        } else {
                          cardRefs.current.delete(node.id);
                        }
                      }}
                      data-node-card="true"
                      data-node-id={node.id}
                      data-relation-role={relationRole ?? undefined}
                      className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border-2 bg-white transition-all ${cardStyle} ${
                        isDimmed ? 'opacity-40 hover:opacity-80' : 'shadow-sm hover:shadow-md'
                      }`}
                    >
                      {/* Main Card Action Button (Opens 10-field Detail Drawer) */}
                      <button
                        type="button"
                        onClick={() => onSelectNode(node.id)}
                        className="flex flex-1 flex-col justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-500">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${priorityMeta.dotClass}`}
                              />
                              <span className="truncate">{domainName}</span>
                            </span>
                            <span className="shrink-0 text-xs tabular-nums text-slate-400">
                              约 {formatMinutes(node.estimated_minutes)}
                            </span>
                          </div>

                          <h3 className="text-sm font-bold leading-snug text-slate-900">
                            {node.title}
                          </h3>
                          <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                            {node.plain_intro}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <PriorityBadge priority={node.priority} />
                          <MasteryBadge status={node.mastery_status} />

                          {readyToStart && (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-300">
                              <PlayCircle className="h-3.5 w-3.5" />
                              可开始
                            </span>
                          )}

                          {unmetCount > 0 && (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                              <AlertTriangle className="h-3 w-3" />
                              建议先看 {unmetCount} 项
                            </span>
                          )}

                          {relationRole === 'focused' && (
                            <span className="inline-flex items-center whitespace-nowrap rounded-full bg-sky-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                              当前聚焦
                            </span>
                          )}
                          {relationRole === 'prereq' && (
                            <span
                              className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                node.mastery_status === 'mastered'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-300'
                              }`}
                            >
                              ↑ 前置
                            </span>
                          )}
                          {relationRole === 'dependent' && (
                            <span className="inline-flex items-center whitespace-nowrap rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-inset ring-sky-300">
                              ↓ 解锁
                            </span>
                          )}
                        </div>
                      </button>

                      {/* Sibling Footer Action for Relation Focus (avoids nested buttons) */}
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-3 py-1.5">
                        <span className="truncate text-[11px] text-slate-500">
                          已学 {node.logged_minutes} 分钟 · 任务 {node.completed_task_count}/
                          {node.linked_task_count}
                        </span>
                        <button
                          type="button"
                          aria-pressed={isFocused}
                          onClick={() =>
                            setFocusedNodeId((prev) =>
                              prev === node.id ? null : node.id,
                            )
                          }
                          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                            isFocused
                              ? 'border-sky-300 bg-sky-100 text-sky-800 hover:bg-sky-200'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:text-sky-700'
                          }`}
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          {isFocused ? '取消聚焦' : '查关系'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Downward Stage Connector */}
            {stageIndex < stages.length - 1 && (
              <div
                aria-hidden="true"
                className="flex flex-col items-center justify-center py-2 text-slate-400"
              >
                <div className="h-3 w-0.5 bg-slate-300" />
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-sky-600 shadow-sm">
                  <ArrowDown className="h-4 w-4" />
                </div>
                <div className="h-3 w-0.5 bg-slate-300" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
