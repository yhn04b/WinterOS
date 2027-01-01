import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  Clock3,
  Info,
  Network,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  deleteStudyLog,
  formatApiError,
  getStudyLogs,
  getTasks,
  getTree,
  isAbortError,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type { DailyTask, KnowledgeNode, StudyLog } from '../api/types';
import type { AppRoute } from '../components/Layout';
import { EmptyState, ErrorBanner, LoadingCard } from '../components/StatusBadges';
import { StudyLogFormModal } from '../components/StudyLogFormModal';
import { formatMinutes, getTodayDateString } from '../utils/format';

const STUDY_LOGS_LIMIT = 100;

interface StudyLogsPageProps {
  onNavigate: (route: AppRoute, params?: Record<string, string | undefined>) => void;
}

export function StudyLogsPage({ onNavigate }: StudyLogsPageProps) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [nodeFilter, setNodeFilter] = useState('');
  const [taskFilter, setTaskFilter] = useState('');

  const [logs, setLogs] = useState<StudyLog[]>([]);
  const [totalMinutes, setTotalMinutes] = useState(0);
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<FormattedApiError | null>(null);
  const [actionError, setActionError] = useState<{
    context: string;
    error: FormattedApiError;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  // A delayed write must trigger the current render's query, not its original filters.
  const [refreshKey, refreshAfterWrite] = useReducer((key: number) => key + 1, 0);
  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestSeqRef.current;

    setLoading(true);
    setLoadError(null);
    try {
      const [logRes, treeRes, taskRes] = await Promise.all([
        getStudyLogs(
          {
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            node_id: nodeFilter || undefined,
            task_id: taskFilter || undefined,
            limit: STUDY_LOGS_LIMIT,
          },
          { signal: controller.signal },
        ),
        getTree({}, { signal: controller.signal }),
        getTasks({}, { signal: controller.signal }),
      ]);
      if (reqId !== requestSeqRef.current || controller.signal.aborted) return;
      setLogs(logRes.items);
      setTotalMinutes(logRes.total_minutes);
      setNodes(treeRes.nodes);
      setTasks(taskRes.items);
    } catch (err) {
      if (
        isAbortError(err) ||
        controller.signal.aborted ||
        reqId !== requestSeqRef.current
      ) {
        return;
      }
      setLoadError(formatApiError(err));
    } finally {
      if (reqId === requestSeqRef.current && !controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [dateFrom, dateTo, nodeFilter, taskFilter]);

  useEffect(() => {
    loadData();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadData, refreshKey]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleDelete = async (log: StudyLog) => {
    const confirmed = window.confirm(
      `确认删除这条 ${log.duration_minutes} 分钟的学习记录？${
        log.task_id ? '关联任务的实际时长将同步扣减。' : ''
      }`,
    );
    if (!confirmed) return;
    setBusyId(log.id);
    setActionError(null);
    try {
      await deleteStudyLog(log.id);
      showToast('已删除学习记录');
      refreshAfterWrite();
    } catch (err) {
      setActionError({
        context: `删除学习记录（${log.study_date}，${log.duration_minutes} 分钟）失败`,
        error: formatApiError(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  const resetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setNodeFilter('');
    setTaskFilter('');
  };

  const hasFilters = Boolean(dateFrom || dateTo || nodeFilter || taskFilter);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            学习记录
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            手动记录每次专注学习时长与简短总结；累计时长自动聚合，但不会自动修改节点掌握状态。
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
        >
          <Plus className="h-4 w-4" />
          记录学习时长
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {/* Total Minutes Card */}
      <div className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white">
              <Clock3 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-sky-800">
                全部筛选结果累计时长
              </p>
              <p className="text-2xl font-bold tabular-nums text-sky-950">
                {totalMinutes} 分钟
                <span className="ml-2 text-sm font-normal text-sky-700">
                  （{formatMinutes(totalMinutes)}）
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-sky-800/80">
                统计当前筛选条件下全部匹配记录，不受列表显示条数上限影响
              </p>
            </div>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-sky-800 ring-1 ring-inset ring-sky-200">
            当前显示 {logs.length} 条
          </span>
        </div>

        {logs.length >= STUDY_LOGS_LIMIT && (
          <div
            role="note"
            className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              列表最多显示最近 {STUDY_LOGS_LIMIT} 条记录；上方累计时长仍统计全部筛选结果。如需查看更早记录，请缩小日期范围或添加筛选条件。
            </span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label
              htmlFor="logs-date-from"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              开始日期
            </label>
            <input
              id="logs-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="logs-date-to"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              结束日期
            </label>
            <input
              id="logs-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="logs-node-filter"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              关联知识节点
            </label>
            <select
              id="logs-node-filter"
              value={nodeFilter}
              onChange={(e) => setNodeFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部节点</option>
              {nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="logs-task-filter"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              关联任务
            </label>
            <select
              id="logs-task-filter"
              value={taskFilter}
              onChange={(e) => setTaskFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部任务</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.task_date} · {task.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-sky-700 hover:bg-sky-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              清除筛选
            </button>
          </div>
        )}
      </div>

      {loadError && <ErrorBanner error={loadError} onRetry={loadData} />}
      {actionError && (
        <ErrorBanner
          context={actionError.context}
          error={actionError.error}
          onDismiss={() => setActionError(null)}
        />
      )}

      {loading && logs.length === 0 ? (
        <LoadingCard text="正在加载学习记录…" />
      ) : logs.length === 0 ? (
        <EmptyState
          title="暂无学习时长记录"
          description="完成一段阅读、推导或写代码后，点击右上角即可记一笔学习时长。"
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-4 w-4" />
              记录学习时长
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <article
              key={log.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {log.study_date}
                  </span>
                  <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700 ring-1 ring-inset ring-sky-200">
                    {log.duration_minutes} 分钟
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-slate-800">
                  {log.summary || '（无文字摘要）'}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {log.node_id && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('tree', { node: log.node_id ?? undefined })
                      }
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 font-medium text-sky-800 hover:bg-sky-100"
                    >
                      <Network className="h-3.5 w-3.5" />
                      {log.node_title ?? log.node_id}
                    </button>
                  )}
                  {log.task_id && (
                    <button onClick={() => onNavigate("tasks", { task: log.task_id! })} className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-slate-600">
                      任务：{log.task_title ?? log.task_id}
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                aria-label={`删除学习记录 ${log.study_date} ${log.duration_minutes}分钟`}
                disabled={busyId === log.id}
                onClick={() => handleDelete(log)}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </article>
          ))}
        </div>
      )}

      <StudyLogFormModal
        open={modalOpen}
        nodes={nodes}
        tasks={tasks}
        defaultDate={getTodayDateString()}
        onClose={() => setModalOpen(false)}
        onSaved={(log) => {
          showToast(`已记录 ${log.duration_minutes} 分钟学习时长`);
          refreshAfterWrite();
        }}
      />
    </div>
  );
}
