import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Network,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  deleteTask,
  formatApiError,
  getTasks,
  getTree,
  isAbortError,
  updateTask,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type { DailyTask, KnowledgeNode, TaskStatus } from '../api/types';
import type { AppRoute } from '../components/Layout';
import {
  EmptyState,
  ErrorBanner,
  LoadingCard,
  MasteryBadge,
  TaskStatusBadge,
} from '../components/StatusBadges';
import { StudyLogFormModal } from '../components/StudyLogFormModal';
import { TaskFormModal } from '../components/TaskFormModal';
import { TASK_STATUS_META, TASK_STATUS_ORDER } from '../constants/labels';
import { getTodayDateString, shiftDateString } from '../utils/format';

interface TasksPageProps {
  initialTask?: string;
  onNavigate: (route: AppRoute, params?: Record<string, string | undefined>) => void;
  onRefreshHealth?: () => void;
}

interface MasteryReminderState {
  taskTitle: string;
  nodeId: string;
  nodeTitle: string;
}

export function TasksPage({ initialTask, onNavigate, onRefreshHealth }: TasksPageProps) {
  const [selectedDate, setSelectedDate] = useState(initialTask ? "" : getTodayDateString());
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [nodeFilter, setNodeFilter] = useState('');

  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<FormattedApiError | null>(null);
  const [actionError, setActionError] = useState<{
    context: string;
    error: FormattedApiError;
  } | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<DailyTask | null>(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDefaultTask, setLogDefaultTask] = useState<DailyTask | null>(null);

  const [masteryReminder, setMasteryReminder] =
    useState<MasteryReminderState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const filtersRef = useRef({ selectedDate, statusFilter, nodeFilter });
  filtersRef.current = { selectedDate, statusFilter, nodeFilter };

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
      const [taskRes, treeRes] = await Promise.all([
        getTasks(
          {
            task_date: selectedDate || undefined,
            status: statusFilter || undefined,
            node_id: nodeFilter || undefined,
          },
          { signal: controller.signal },
        ),
        getTree({}, { signal: controller.signal }),
      ]);
      if (reqId !== requestSeqRef.current || controller.signal.aborted) return;
      setTasks(taskRes.items);
      setNodes(treeRes.nodes);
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
  }, [selectedDate, statusFilter, nodeFilter]);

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

  // IMPORTANT: Never call updateNode when a task is completed!
  const handleStatusChange = async (task: DailyTask, nextStatus: TaskStatus) => {
    if (busyTaskId === task.id) return;
    setBusyTaskId(task.id);
    setActionError(null);
    try {
      const updated = await updateTask(task.id, { status: nextStatus });
      const activeFilters = filtersRef.current;
      setTasks((prev) =>
        prev
          .map((t) => (t.id === task.id ? updated : t))
          .filter((t) => {
            if (activeFilters.selectedDate && t.task_date !== activeFilters.selectedDate) {
              return false;
            }
            if (activeFilters.statusFilter && t.status !== activeFilters.statusFilter) {
              return false;
            }
            if (activeFilters.nodeFilter && t.node_id !== activeFilters.nodeFilter) {
              return false;
            }
            return true;
          }),
      );
      if (updated.mastery_reminder && updated.node_id) {
        setMasteryReminder({
          taskTitle: updated.title,
          nodeId: updated.node_id,
          nodeTitle: updated.node_title ?? updated.node_id,
        });
      }
      onRefreshHealth?.();
      refreshAfterWrite();
    } catch (err) {
      setActionError({
        context: `将任务「${task.title}」标为${nextStatus === 'done' ? '完成' : TASK_STATUS_META[nextStatus].label}失败`,
        error: formatApiError(err),
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDelete = async (task: DailyTask) => {
    const confirmed = window.confirm(
      `确认删除任务「${task.title}」？关联的历史学习时长记录不会被删除。`,
    );
    if (!confirmed) return;
    setBusyTaskId(task.id);
    setActionError(null);
    try {
      await deleteTask(task.id);
      refreshAfterWrite();
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      showToast('已删除任务，关联学习记录已保留');
      onRefreshHealth?.();
    } catch (err) {
      setActionError({
        context: `删除任务「${task.title}」失败`,
        error: formatApiError(err),
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  const doneCount = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            每日任务
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            任务完成不会自动改变节点掌握状态；关联未掌握前置节点时仅温和提醒，不阻断推进。
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTask(null);
            setTaskModalOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
        >
          <Plus className="h-4 w-4" />
          新建任务
        </button>
      </div>

      {/* Mastery Decoupling Reminder Banner */}
      {masteryReminder && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold text-emerald-900">
                  任务「{masteryReminder.taskTitle}」已完成，但系统未自动修改掌握状态
                </p>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  完成任务并不等于彻底掌握「{masteryReminder.nodeTitle}
                  」。你可以对照该节点的掌握标准自测，自行决定是否手动更新掌握状态。
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onNavigate('tree', { node: masteryReminder.nodeId })
                }
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                前往查看掌握标准
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMasteryReminder(null)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-emerald-300 bg-white px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
              >
                暂不修改
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900"
        >
          {toast}
        </div>
      )}

      {/* Date & Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedDate((d) => shiftDateString(d || getTodayDateString(), -1))
              }
              aria-label="前一天"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              aria-label="选择任务日期"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
            <button
              type="button"
              onClick={() =>
                setSelectedDate((d) => shiftDateString(d || getTodayDateString(), 1))
              }
              aria-label="后一天"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(getTodayDateString())}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              今天
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold ${
                selectedDate === ''
                  ? 'border-sky-600 bg-sky-50 text-sky-700'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              全部日期
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              aria-label="按任务状态筛选"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部状态</option>
              {TASK_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_META[s].label}
                </option>
              ))}
            </select>

            <select
              aria-label="按关联节点筛选"
              value={nodeFilter}
              onChange={(e) => setNodeFilter(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部关联节点</option>
              {nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          当前显示 <strong className="text-slate-800">{tasks.length}</strong> 条任务 · 已完成{' '}
          <strong className="text-emerald-700">{doneCount}</strong> 条
        </p>
      </div>

      {loadError && <ErrorBanner error={loadError} onRetry={loadData} />}
      {actionError && (
        <ErrorBanner
          context={actionError.context}
          error={actionError.error}
          onDismiss={() => setActionError(null)}
        />
      )}

      {loading && tasks.length === 0 ? (
        <LoadingCard text="正在加载任务列表…" />
      ) : tasks.length === 0 ? (
        <EmptyState
          title={
            statusFilter || nodeFilter
              ? '当前筛选条件下暂无任务'
              : selectedDate
                ? `${selectedDate} 暂无任务`
                : '暂无符合条件的任务'
          }
          description={
            statusFilter || nodeFilter
              ? '可清除筛选查看全部任务，或新建一条任务。'
              : '点击「新建任务」添加今日计划，自由任务或关联知识节点均可。'
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(statusFilter || nodeFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('');
                    setNodeFilter('');
                  }}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  清除筛选
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
              >
                <Plus className="h-4 w-4" />
                新建任务
              </button>
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {tasks.slice().sort((a,b) => Number(b.id === initialTask) - Number(a.id === initialTask)).map((task) => {
            const busy = busyTaskId === task.id;
            const hasUnmet = task.unmet_prerequisites.length > 0;

            return (
              <article
                key={task.id}
                className={`rounded-2xl border bg-white p-4 shadow-sm transition-colors sm:p-5 ${
                  task.status === 'done'
                    ? 'border-emerald-200 bg-emerald-50/20'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <TaskStatusBadge status={task.status} />
                      <span className="text-xs font-medium text-slate-500">
                        {task.task_date}
                      </span>
                      <span className="text-xs text-slate-500">
                        计划 {task.planned_minutes}m · 实际 {task.actual_minutes}m
                      </span>
                    </div>

                    <h2
                      className={`text-base font-semibold ${
                        task.status === 'done'
                          ? 'text-slate-600 line-through'
                          : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                      <button className="ml-3 text-sm text-sky-700" onClick={() => onNavigate("focus", { task: task.id })}>开始专注</button>
                    </h2>

                    {task.note && (
                      <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600">
                        {task.note}
                      </p>
                    )}

                    {/* Linked Knowledge Node */}
                    {task.node_id && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('tree', { node: task.node_id ?? undefined })
                          }
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 text-xs font-medium text-sky-800 hover:bg-sky-100"
                        >
                          <Network className="h-3.5 w-3.5" />
                          <span>{task.node_title ?? task.node_id}</span>
                        </button>
                        {task.node_mastery_status && (
                          <MasteryBadge status={task.node_mastery_status} />
                        )}
                      </div>
                    )}

                    {/* Non-blocking Unmet Prerequisite Hint */}
                    {hasUnmet && (
                      <div
                        role="note"
                        className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <div className="space-y-1">
                          <span className="font-medium">
                            温和提醒：关联节点存在 {task.unmet_prerequisites.length}{' '}
                            个未掌握前置（不限制完成此任务）
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {task.unmet_prerequisites.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => onNavigate('tree', { node: p.id })}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-amber-300 bg-white px-3 text-xs font-medium text-amber-900 hover:bg-amber-100"
                              >
                                {p.title}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-col sm:items-end">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {task.status !== 'done' ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusChange(task, 'done')}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          标为完成
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusChange(task, 'todo')}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          改回待办
                        </button>
                      )}

                      {task.status === 'todo' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatusChange(task, 'in_progress')}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-3 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-60"
                        >
                          开始进行
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setLogDefaultTask(task);
                          setLogModalOpen(true);
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Clock3 className="h-3.5 w-3.5 text-sky-600" />
                        记时长
                      </button>
                      <button
                        type="button"
                        aria-label={`编辑任务 ${task.title}`}
                        onClick={() => {
                          setEditingTask(task);
                          setTaskModalOpen(true);
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`删除任务 ${task.title}`}
                        disabled={busy}
                        onClick={() => handleDelete(task)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <TaskFormModal
        open={taskModalOpen}
        nodes={nodes}
        defaultDate={selectedDate || getTodayDateString()}
        editingTask={editingTask}
        onClose={() => setTaskModalOpen(false)}
        onSaved={(saved, isEdit) => {
          if (
            isEdit &&
            'mastery_reminder' in saved &&
            saved.mastery_reminder &&
            saved.node_id
          ) {
            setMasteryReminder({
              taskTitle: saved.title,
              nodeId: saved.node_id,
              nodeTitle: saved.node_title ?? saved.node_id,
            });
          }
          showToast(isEdit ? '任务已更新' : '已创建新任务');
          refreshAfterWrite();
          onRefreshHealth?.();
        }}
      />

      <StudyLogFormModal
        open={logModalOpen}
        nodes={nodes}
        tasks={tasks}
        defaultDate={logDefaultTask?.task_date || getTodayDateString()}
        defaultNodeId={logDefaultTask?.node_id ?? null}
        defaultTaskId={logDefaultTask?.id ?? null}
        onClose={() => setLogModalOpen(false)}
        onSaved={(log) => {
          showToast(`已记录 ${log.duration_minutes} 分钟（任务实际时长已同步累加）`);
          refreshAfterWrite();
        }}
      />
    </div>
  );
}
