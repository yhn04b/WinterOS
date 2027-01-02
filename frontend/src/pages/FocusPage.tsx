import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Network,
  Play,
  RefreshCw,
  Square,
  Timer,
  X,
  XCircle,
} from 'lucide-react';
import {
  ApiError,
  cancelFocusSession,
  finishFocusSession,
  formatApiError,
  getFocusSessions,
  getTasks,
  getTree,
  isAbortError,
  startFocusSession,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  DailyTask,
  FocusMode,
  FocusSession,
  KnowledgeNode,
} from '../api/types';
import type { AppRoute } from '../components/Layout';
import {
  EmptyState,
  ErrorBanner,
  FocusStatusBadge,
  LoadingCard,
} from '../components/StatusBadges';
import { FOCUS_MODE_LABELS } from '../constants/labels';
import {
  formatIsoDateTime,
  formatMinutes,
  formatTimerClock,
  getTodayDateString,
} from '../utils/format';

interface FocusPageProps {
  initialTask?: string;
  onNavigate: (route: AppRoute, params?: Record<string, string | undefined>) => void;
  onRefreshHealth?: () => void;
}

const POMODORO_PRESETS = [25, 45, 60] as const;

function calcElapsedSeconds(startedAt: string, nowMs: number): number {
  const startMs = Date.parse(startedAt);
  if (Number.isNaN(startMs)) return 0;
  return Math.max(0, Math.floor((nowMs - startMs) / 1000));
}

function suggestDurationMinutes(startedAt: string, nowMs: number): number {
  const elapsedMinutes = Math.round(calcElapsedSeconds(startedAt, nowMs) / 60);
  return Math.min(1440, Math.max(1, elapsedMinutes || 1));
}

export function FocusPage({ initialTask, onNavigate, onRefreshHealth }: FocusPageProps) {
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<FormattedApiError | null>(null);
  const [actionError, setActionError] = useState<{
    context: string;
    error: FormattedApiError;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Start form state
  const [mode, setMode] = useState<FocusMode>('pomodoro');
  const [plannedMinutes, setPlannedMinutes] = useState('25');
  const [nodeId, setNodeId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [note, setNote] = useState('');

  // Live clock tick
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Finish modal state
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [finishDate, setFinishDate] = useState(getTodayDateString());
  const [finishMinutes, setFinishMinutes] = useState('25');
  const [finishSummary, setFinishSummary] = useState('');
  const [finishError, setFinishError] = useState<FormattedApiError | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const [refreshKey, refreshData] = useReducer((k: number) => k + 1, 0);

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestSeqRef.current;

    setLoading(true);
    setLoadError(null);
    try {
      const [focusRes, treeRes, taskRes] = await Promise.all([
        getFocusSessions({ limit: 30 }, { signal: controller.signal }),
        getTree({}, { signal: controller.signal }),
        getTasks({}, { signal: controller.signal }),
      ]);
      if (reqId !== requestSeqRef.current || controller.signal.aborted) return;
      setSessions(focusRes.items);
      setActiveSession(focusRes.active_session);
      const selected = taskRes.items.find(t => t.id === initialTask);
      if (selected && !focusRes.active_session) {
        setTaskId(selected.id);
        setNodeId(selected.node_id ?? "");
      }
      setNodes(treeRes.nodes);
      setTasks(taskRes.items);
      setNowMs(Date.now());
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
  }, []);

  useEffect(() => {
    loadData();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadData, refreshKey]);

  useEffect(() => {
    if (!activeSession) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setActionError(null);
    setNotice(null);

    let planned: number | null = null;
    if (mode === 'pomodoro') {
      const parsed = Number(plannedMinutes.trim());
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 180) {
        setActionError({
          context: '启动专注失败',
          error: { message: '番茄钟时长须为 1 至 180 之间的整数（分钟）' },
        });
        return;
      }
      planned = parsed;
    }

    setBusy(true);
    try {
      const created = await startFocusSession({
        mode,
        planned_minutes: planned,
        node_id: nodeId || null,
        task_id: taskId || null,
        note: note.trim(),
      });
      setActiveSession(created);
      setNowMs(Date.now());
      setNote('');
      setNotice(
        `已开始${FOCUS_MODE_LABELS[created.mode]}${
          created.planned_minutes ? `（计划 ${created.planned_minutes} 分钟）` : ''
        }，专注结束前可随时回来继续。`,
      );
      refreshData();
    } catch (err) {
      setActionError({
        context: '启动专注会话失败',
        error: formatApiError(err),
      });
      if (err instanceof ApiError && err.status === 409) {
        refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const openFinishModal = () => {
    if (!activeSession) return;
    const now = Date.now();
    setNowMs(now);
    setFinishDate(getTodayDateString());
    setFinishMinutes(String(suggestDurationMinutes(activeSession.started_at, now)));
    setFinishSummary(activeSession.note ?? '');
    setFinishError(null);
    setFinishModalOpen(true);
  };

  // IMPORTANT: Never call updateNode when finishing a focus session!
  const handleFinishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || busy) return;
    setFinishError(null);
    setActionError(null);

    const parsedMinutes = Number(finishMinutes.trim());
    if (
      !Number.isInteger(parsedMinutes) ||
      parsedMinutes < 1 ||
      parsedMinutes > 1440
    ) {
      setFinishError({ message: '实际专注时长须为 1 至 1440 之间的整数（分钟）' });
      return;
    }

    setBusy(true);
    try {
      const res = await finishFocusSession(activeSession.id, {
        study_date: finishDate || undefined,
        duration_minutes: parsedMinutes,
        summary: finishSummary.trim(),
      });
      setFinishModalOpen(false);
      setActiveSession(null);
      setNotice(
        `专注已完成（${res.study_log.duration_minutes} 分钟），已写入学习记录，未自动修改知识掌握状态。`,
      );
      onRefreshHealth?.();
      refreshData();
    } catch (err) {
      const formatted = formatApiError(err);
      setFinishError(formatted);
      if (err instanceof ApiError && err.status === 409) {
        setFinishModalOpen(false);
        setActionError({
          context: '结束专注会话失败',
          error: formatted,
        });
        refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCancelSession = async () => {
    if (!activeSession || busy) return;
    const ok = window.confirm('确认取消当前专注会话？取消后不会写入学习记录。');
    if (!ok) return;
    setActionError(null);
    setNotice(null);
    setBusy(true);
    try {
      await cancelFocusSession(activeSession.id);
      setActiveSession(null);
      setNotice('已取消当前专注会话（未写入学习记录）。');
      refreshData();
    } catch (err) {
      setActionError({
        context: '取消专注会话失败',
        error: formatApiError(err),
      });
      if (err instanceof ApiError && err.status === 409) {
        refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  // Compute live clock display for active session
  const elapsedSeconds = activeSession
    ? calcElapsedSeconds(activeSession.started_at, nowMs)
    : 0;
  const plannedSeconds = activeSession?.planned_minutes
    ? activeSession.planned_minutes * 60
    : null;
  const isPomodoroOvertime =
    activeSession?.mode === 'pomodoro' &&
    plannedSeconds !== null &&
    elapsedSeconds > plannedSeconds;
  const remainingSeconds =
    activeSession?.mode === 'pomodoro' && plannedSeconds !== null
      ? Math.max(0, plannedSeconds - elapsedSeconds)
      : 0;
  const overtimeSeconds = isPomodoroOvertime
    ? elapsedSeconds - (plannedSeconds ?? 0)
    : 0;
  const pomodoroPct =
    activeSession?.mode === 'pomodoro' && plannedSeconds && plannedSeconds > 0
      ? Math.min(100, Math.round((elapsedSeconds / plannedSeconds) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            专注计时
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            支持番茄钟与正计时；同一时刻仅保留 1 个进行中会话。完成专注后自动写入学习记录，绝不自动修改知识掌握状态。
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          刷新状态
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {actionError && (
        <ErrorBanner
          context={actionError.context}
          error={actionError.error}
          onDismiss={() => setActionError(null)}
        />
      )}
      {loadError && <ErrorBanner error={loadError} onRetry={loadData} />}

      {loading && sessions.length === 0 && !activeSession ? (
        <LoadingCard text="正在加载专注会话…" />
      ) : (
        <>
          {/* Active Session Panel OR Start Form */}
          {activeSession ? (
            <section
              aria-label="当前进行中专注会话"
              className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 via-white to-indigo-50 p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <FocusStatusBadge status={activeSession.status} />
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                    {FOCUS_MODE_LABELS[activeSession.mode]}
                    {activeSession.planned_minutes
                      ? ` · 目标 ${activeSession.planned_minutes} 分钟`
                      : ''}
                  </span>
                </div>
                <span className="text-xs text-slate-500">
                  开始于 {formatIsoDateTime(activeSession.started_at)}
                </span>
              </div>

              <div className="my-6 flex flex-col items-center text-center">
                <div
                  data-testid="focus-timer-display"
                  aria-live="off"
                  className={`font-mono text-5xl font-bold tracking-tight tabular-nums sm:text-6xl ${
                    isPomodoroOvertime ? 'text-amber-600' : 'text-slate-900'
                  }`}
                >
                  {activeSession.mode === 'pomodoro'
                    ? isPomodoroOvertime
                      ? `+${formatTimerClock(overtimeSeconds)}`
                      : formatTimerClock(remainingSeconds)
                    : formatTimerClock(elapsedSeconds)}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {activeSession.mode === 'pomodoro'
                    ? isPomodoroOvertime
                      ? `已超出计划时长（累计已专注 ${formatTimerClock(elapsedSeconds)}）`
                      : `已专注 ${formatTimerClock(elapsedSeconds)} · 剩余倒计时`
                    : '正计时累计专注时长'}
                </p>

                {activeSession.mode === 'pomodoro' && (
                  <div
                    role="progressbar"
                    aria-label="番茄钟进度"
                    aria-valuenow={pomodoroPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-4 h-2.5 w-full max-w-md overflow-hidden rounded-full bg-slate-200"
                  >
                    <div
                      className={`h-full rounded-full transition-all ${
                        isPomodoroOvertime ? 'bg-amber-500' : 'bg-sky-600'
                      }`}
                      style={{ width: `${pomodoroPct}%` }}
                    />
                  </div>
                )}
              </div>

              {(activeSession.node_title ||
                activeSession.task_title ||
                activeSession.note) && (
                <div className="mb-5 flex flex-wrap justify-center gap-2 text-xs text-slate-700">
                  {activeSession.node_id && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('tree', { node: activeSession.node_id! })
                      }
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 font-medium hover:border-sky-300 hover:text-sky-700"
                    >
                      <Network className="h-3.5 w-3.5 text-sky-600" />
                      {activeSession.node_title ?? activeSession.node_id}
                    </button>
                  )}
                  {activeSession.task_title && (
                    <span className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-3 font-medium">
                      关联任务：{activeSession.task_title}
                    </span>
                  )}
                  {activeSession.note && (
                    <span className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-3 text-slate-600">
                      备注：{activeSession.note}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={openFinishModal}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Square className="h-4 w-4" />
                  结束并记录学习时长
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCancelSession}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" />
                  取消本次专注
                </button>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
                <Timer className="h-5 w-5 text-sky-600" />
                开始新的专注会话
              </h2>

              <form onSubmit={handleStart} className="space-y-4 text-sm">
                {/* Mode Toggle */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={mode === 'pomodoro'}
                    onClick={() => setMode('pomodoro')}
                    className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold transition-colors ${
                      mode === 'pomodoro'
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    番茄钟（倒计时）
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === 'stopwatch'}
                    onClick={() => setMode('stopwatch')}
                    className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold transition-colors ${
                      mode === 'stopwatch'
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    正计时（自由时长）
                  </button>
                </div>

                {/* Pomodoro presets & custom duration */}
                {mode === 'pomodoro' && (
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-slate-700">
                      目标专注时长（1–180 分钟）
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {POMODORO_PRESETS.map((preset) => {
                        const active = plannedMinutes.trim() === String(preset);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setPlannedMinutes(String(preset))}
                            className={`min-h-[44px] min-w-[68px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-sky-500 bg-sky-50 text-sky-700'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {preset} 分钟
                          </button>
                        );
                      })}
                      <div className="flex items-center gap-1.5">
                        <label htmlFor="focus-planned-minutes" className="sr-only">
                          自定义番茄钟分钟数
                        </label>
                        <input
                          id="focus-planned-minutes"
                          type="number"
                          min={1}
                          max={180}
                          step={1}
                          value={plannedMinutes}
                          onChange={(e) => setPlannedMinutes(e.target.value)}
                          className="min-h-[44px] w-24 rounded-xl border border-slate-300 px-3 text-sm tabular-nums"
                        />
                        <span className="text-xs text-slate-500">分钟</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label
                      htmlFor="focus-node-id"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      关联知识节点（可选）
                    </label>
                    <select
                      id="focus-node-id"
                      value={nodeId}
                      onChange={(e) => setNodeId(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="">不关联具体知识节点</option>
                      {nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="focus-task-id"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      关联每日任务（可选）
                    </label>
                    <select
                      id="focus-task-id"
                      value={taskId}
                      onChange={(e) => setTaskId(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="">不关联具体任务</option>
                      {tasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.task_date} · {t.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="focus-note"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    本次专注目标备注（可选）
                  </label>
                  <input
                    id="focus-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="例如：精读 LaBraM 第 3 节神经分词器设计"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-6 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                  >
                    <Play className="h-4 w-4" />
                    {busy ? '启动中…' : '开始专注'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Recent Focus Sessions */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Clock3 className="h-4 w-4 text-sky-600" />
                近期专注记录（{sessions.length}）
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('logs')}
                className="min-h-[44px] rounded-xl px-3 text-xs font-semibold text-sky-700 hover:bg-sky-50"
              >
                查看全部学习记录
              </button>
            </div>

            {sessions.length === 0 ? (
              <EmptyState
                icon={<Timer className="h-6 w-6" />}
                title="暂无专注记录"
                description="启动一次番茄钟或正计时，完成后会自动沉淀为学习时长记录。"
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <FocusStatusBadge status={session.status} />
                        <span className="font-semibold text-slate-900">
                          {FOCUS_MODE_LABELS[session.mode]}
                          {session.planned_minutes
                            ? `（计划 ${session.planned_minutes}m）`
                            : ''}
                        </span>
                        {session.duration_minutes !== null && (
                          <span className="text-xs font-semibold text-emerald-700">
                            实际 {formatMinutes(session.duration_minutes)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        开始：{formatIsoDateTime(session.started_at)}
                        {session.ended_at
                          ? ` · 结束：${formatIsoDateTime(session.ended_at)}`
                          : ''}
                      </p>
                      {(session.node_title || session.task_title || session.note) && (
                        <p className="text-xs text-slate-600">
                          {[
                            session.node_title ? `节点：${session.node_title}` : '',
                            session.task_title ? `任务：${session.task_title}` : '',
                            session.note || '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Finish Focus Session Modal */}
      {finishModalOpen && activeSession && (
        <div className="fixed inset-0 z-50 !m-0 flex items-center justify-center p-3 sm:p-5">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setFinishModalOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="结束专注会话"
            className="relative z-10 w-full max-w-2xl max-h-full overflow-y-auto winter-scroll rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                结束专注并写入学习记录
              </h2>
              <button
                type="button"
                aria-label="关闭结束专注弹窗"
                onClick={() => setFinishModalOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFinishSubmit} className="space-y-3 p-4 text-sm">
              {finishError && <ErrorBanner error={finishError} />}

              <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
                结束本次专注后，系统将自动创建学习时长记录
                {activeSession.task_title
                  ? `并累加关联任务「${activeSession.task_title}」的实际时长`
                  : ''}
                ；<strong>不会自动修改知识节点的掌握状态</strong>。
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="finish-study-date"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    学习日期 *
                  </label>
                  <input
                    id="finish-study-date"
                    type="date"
                    required
                    value={finishDate}
                    onChange={(e) => setFinishDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="finish-duration-minutes"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    实际分钟数（1–1440）*
                  </label>
                  <input
                    id="finish-duration-minutes"
                    type="number"
                    required
                    min={1}
                    max={1440}
                    step={1}
                    value={finishMinutes}
                    onChange={(e) => setFinishMinutes(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="finish-summary"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  本次学习总结（可选）
                </label>
                <textarea
                  id="finish-summary"
                  rows={3}
                  value={finishSummary}
                  onChange={(e) => setFinishSummary(e.target.value)}
                  placeholder="记下刚弄明白的概念或待解决的问题…"
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFinishModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  继续专注
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[44px] rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busy ? '提交中…' : '确认完成并保存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
