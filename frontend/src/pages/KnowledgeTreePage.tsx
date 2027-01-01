import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  GitFork,
  List,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { formatApiError, getTasks, getTree, isAbortError } from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  DailyTask,
  KnowledgeNode,
  KnowledgeNodeDetail,
  MasteryStatus,
  Priority,
  TreeResponse,
} from '../api/types';
import type { AppRoute } from '../components/Layout';
import { NodeDetailDrawer } from '../components/NodeDetailDrawer';
import { NodeFormModal } from '../components/NodeFormModal';
import { EmptyState, ErrorBanner, LoadingCard } from '../components/StatusBadges';
import { StudyLogFormModal } from '../components/StudyLogFormModal';
import { TaskFormModal } from '../components/TaskFormModal';
import { TreeGraphView } from '../components/TreeGraphView';
import { TreeListView } from '../components/TreeListView';
import {
  MASTERY_META,
  MASTERY_ORDER,
  PRIORITY_META,
  PRIORITY_ORDER,
} from '../constants/labels';
import { getTodayDateString } from '../utils/format';

interface KnowledgeTreePageProps {
  initialDomain?: string;
  initialNodeId?: string;
  onNavigate?: (route: AppRoute, params?: Record<string, string | undefined>) => void;
  onRefreshHealth?: () => void;
}

type ViewMode = 'graph' | 'list';

export function KnowledgeTreePage({
  initialDomain = '',
  initialNodeId = '',
  onNavigate,
  onRefreshHealth,
}: KnowledgeTreePageProps) {
  const [domainFilter, setDomainFilter] = useState(initialDomain);
  const [priorityFilter, setPriorityFilter] = useState<Priority | ''>('');
  const [masteryFilter, setMasteryFilter] = useState<MasteryStatus | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('graph');

  const [treeData, setTreeData] = useState<TreeResponse | null>(null);
  const [allNodesCatalog, setAllNodesCatalog] = useState<KnowledgeNode[]>([]);
  const [tasksCatalog, setTasksCatalog] = useState<DailyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FormattedApiError | null>(null);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    initialNodeId || null,
  );
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);

  const [nodeFormOpen, setNodeFormOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<KnowledgeNodeDetail | null>(null);

  const [taskModalNodeId, setTaskModalNodeId] = useState<string | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const [logModalNodeId, setLogModalNodeId] = useState<string | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const treeRequestSeqRef = useRef(0);
  const treeAbortRef = useRef<AbortController | null>(null);
  const catalogRequestSeqRef = useRef(0);
  const catalogAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setDomainFilter(initialDomain || '');
  }, [initialDomain]);

  useEffect(() => {
    if (initialNodeId) {
      setSelectedNodeId(initialNodeId);
    }
  }, [initialNodeId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // A delayed write must trigger the current render's query, not its original filters.
  const [refreshKey, refreshAfterWrite] = useReducer((key: number) => key + 1, 0);
  const loadTree = useCallback(async () => {
    treeAbortRef.current?.abort();
    catalogAbortRef.current?.abort();

    const treeController = new AbortController();
    treeAbortRef.current = treeController;
    const treeReqId = ++treeRequestSeqRef.current;

    const hasFilter = Boolean(
      domainFilter || priorityFilter || masteryFilter || debouncedQuery.trim(),
    );

    const catalogReqId = ++catalogRequestSeqRef.current;
    let catalogController: AbortController | null = null;

    setLoading(true);
    setError(null);
    try {
      const filtered = await getTree(
        {
          domain: domainFilter || undefined,
          priority: priorityFilter || undefined,
          mastery_status: masteryFilter || undefined,
          q: debouncedQuery.trim() || undefined,
        },
        { signal: treeController.signal },
      );
      if (treeReqId !== treeRequestSeqRef.current || treeController.signal.aborted) {
        return;
      }
      setTreeData(filtered);

      if (!hasFilter) {
        if (catalogReqId === catalogRequestSeqRef.current) {
          setAllNodesCatalog(filtered.nodes);
        }
      } else {
        // Keep full catalog up to date for prerequisite & modal selectors
        catalogController = new AbortController();
        catalogAbortRef.current = catalogController;
        const activeCatalogController = catalogController;
        getTree({}, { signal: activeCatalogController.signal })
          .then((full) => {
            if (
              catalogReqId === catalogRequestSeqRef.current &&
              !activeCatalogController.signal.aborted
            ) {
              setAllNodesCatalog(full.nodes);
            }
          })
          .catch(() => undefined);
      }
    } catch (err) {
      if (
        isAbortError(err) ||
        treeController.signal.aborted ||
        treeReqId !== treeRequestSeqRef.current
      ) {
        return;
      }
      setError(formatApiError(err));
    } finally {
      if (
        treeReqId === treeRequestSeqRef.current &&
        !treeController.signal.aborted
      ) {
        setLoading(false);
      }
    }
  }, [domainFilter, priorityFilter, masteryFilter, debouncedQuery]);

  useEffect(() => {
    loadTree();
    return () => {
      treeAbortRef.current?.abort();
      catalogAbortRef.current?.abort();
    };
  }, [loadTree, refreshKey]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const openLogModalForNode = (node: KnowledgeNodeDetail) => {
    setLogModalNodeId(node.id);
    setLogModalOpen(true);
    getTasks()
      .then((res) => setTasksCatalog(res.items))
      .catch(() => setTasksCatalog([]));
  };

  const clearFilters = () => {
    setDomainFilter('');
    setPriorityFilter('');
    setMasteryFilter('');
    setSearchQuery('');
    setDebouncedQuery('');
  };

  const hasFilters = Boolean(
    domainFilter || priorityFilter || masteryFilter || searchQuery.trim(),
  );

  const summary = treeData?.summary;
  const domains = treeData?.domains ?? [];
  const visibleNodes = treeData?.nodes ?? [];
  const visibleEdges = treeData?.edges ?? [];
  const selectorNodes =
    allNodesCatalog.length > 0 ? allNodesCatalog : visibleNodes;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            科研知识树
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            支持跨前置自由学习与温和防卡壳提醒；掌握状态手动维护，点击任意节点查看完整 10 项教学字段。
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingNode(null);
            setNodeFormOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
        >
          <Plus className="h-4 w-4" />
          新增节点
        </button>
      </div>

      {toastMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {toastMessage}
        </div>
      )}

      {/* Summary Strip (always reflects full tree summary) */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs text-slate-500">全部节点 / 已掌握</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
              {summary.mastered_nodes} / {summary.total_nodes}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 px-4 py-3">
            <p className="text-xs text-rose-700">核心必学 / 已掌握</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-rose-900">
              {summary.core_mastered_nodes} / {summary.core_nodes}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs text-slate-500">学习中 / 需复习</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-sky-700">
              {summary.in_progress_nodes} /{' '}
              <span className="text-amber-700">{summary.review_needed_nodes}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs text-slate-500">建议学习 / 进阶拓展</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-slate-700">
              {summary.recommended_nodes} / {summary.advanced_nodes}
            </p>
          </div>
        </div>
      )}

      {/* Filter Bar & View Toggle */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
          <div className="relative xl:col-span-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索节点标题、介绍或 BCI 联系…"
              aria-label="搜索知识节点"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm"
            />
          </div>

          <div className="xl:col-span-3">
            <select
              aria-label="按领域筛选"
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部领域（{domains.length}）</option>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <select
              aria-label="按优先级筛选"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as Priority | '')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部优先级</option>
              {PRIORITY_ORDER.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <select
              aria-label="按掌握状态筛选"
              value={masteryFilter}
              onChange={(e) =>
                setMasteryFilter(e.target.value as MasteryStatus | '')
              }
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部掌握状态</option>
              {MASTERY_ORDER.map((m) => (
                <option key={m} value={m}>
                  {MASTERY_META[m].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 xl:col-span-2">
            <div
              role="group"
              aria-label="视图切换"
              className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-100 p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode('graph')}
                aria-pressed={viewMode === 'graph'}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition-colors ${
                  viewMode === 'graph'
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GitFork className="h-3.5 w-3.5" />
                路线图
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                列表视图
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            当前筛选命中 <strong className="text-slate-800">{visibleNodes.length}</strong> 个节点 ·{' '}
            <strong className="text-slate-800">{visibleEdges.length}</strong> 条依赖边
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 font-medium text-sky-700 hover:bg-sky-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              清除筛选
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner error={error} onRetry={loadTree} />}

      {loading && !treeData ? (
        <LoadingCard text="正在加载科研知识树…" />
      ) : visibleNodes.length === 0 ? (
        <EmptyState
          title="没有匹配的知识节点"
          description={
            hasFilters
              ? '当前筛选条件下没有结果，可以尝试放宽条件或清除筛选。'
              : '知识树暂时为空，可点击「新增节点」或前往「数据管理」恢复默认 BCI/EEG 模板。'
          }
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[44px] rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
              >
                清除筛选
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'graph' ? (
        <TreeGraphView
          domains={domains}
          nodes={visibleNodes}
          edges={visibleEdges}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
          onlyCoreActive={priorityFilter === 'core'}
          onToggleOnlyCore={() =>
            setPriorityFilter((prev) => (prev === 'core' ? '' : 'core'))
          }
        />
      ) : (
        <TreeListView
          domains={domains}
          nodes={visibleNodes}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
        />
      )}

      {/* Node Detail Drawer */}
      <NodeDetailDrawer
        nodeId={selectedNodeId}
        domains={domains}
        allNodes={selectorNodes}
        refreshKey={detailRefreshKey}
        onClose={() => setSelectedNodeId(null)}
        onSelectNode={(id) => setSelectedNodeId(id)}
        onNodeUpdated={() => {
          refreshAfterWrite();
          onRefreshHealth?.();
        }}
        onNodeDeleted={(deletedId) => {
          setSelectedNodeId((prev) => (prev === deletedId ? null : prev));
          showToast(`已删除节点 ${deletedId}，关联历史任务和学习记录已保留`);
          refreshAfterWrite();
          onRefreshHealth?.();
        }}
        onEditNode={(node) => {
          setEditingNode(node);
          setNodeFormOpen(true);
        }}
        onCreateTaskForNode={(node) => {
          setTaskModalNodeId(node.id);
          setTaskModalOpen(true);
        }}
        onLogStudyForNode={openLogModalForNode}
        onOpenPaper={
          onNavigate
            ? (paperId) => onNavigate('papers', { paper: paperId })
            : undefined
        }
        onNavigateToPapers={onNavigate ? () => onNavigate('papers') : undefined}
      />

      {/* Create / Edit Node Modal */}
      <NodeFormModal
        open={nodeFormOpen}
        domains={domains}
        allNodes={selectorNodes}
        editingNode={editingNode}
        onClose={() => setNodeFormOpen(false)}
        onSaved={(saved) => {
          showToast(editingNode ? `已保存「${saved.title}」` : `已创建「${saved.title}」`);
          setSelectedNodeId(saved.id);
          setDetailRefreshKey((k) => k + 1);
          refreshAfterWrite();
          onRefreshHealth?.();
        }}
      />

      {/* Quick Create Task Modal */}
      <TaskFormModal
        open={taskModalOpen}
        nodes={selectorNodes}
        defaultDate={getTodayDateString()}
        defaultNodeId={taskModalNodeId}
        onClose={() => setTaskModalOpen(false)}
        onSaved={(task) => {
          showToast(`已创建今日任务：${task.title}`);
          setDetailRefreshKey((k) => k + 1);
          refreshAfterWrite();
          onRefreshHealth?.();
        }}
      />

      {/* Quick Study Log Modal */}
      <StudyLogFormModal
        open={logModalOpen}
        nodes={selectorNodes}
        tasks={tasksCatalog}
        defaultDate={getTodayDateString()}
        defaultNodeId={logModalNodeId}
        onClose={() => setLogModalOpen(false)}
        onSaved={(log) => {
          showToast(`已记录 ${log.duration_minutes} 分钟学习时长（掌握状态未自动更改）`);
          setDetailRefreshKey((k) => k + 1);
          refreshAfterWrite();
        }}
      />
    </div>
  );
}
