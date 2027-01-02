import { useRecordBusy } from '../utils/useRecordBusy';
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  Network,
  NotebookPen,
  Pencil,
  Plus,
  Save,
  Target,
  Trash2,
} from 'lucide-react';
import {
  deleteReflection,
  deleteWeeklyGoal,
  formatApiError,
  getReflections,
  getTree,
  getWeeklyGoals,
  isAbortError,
  updateWeeklyGoal,
  upsertReflection,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  GoalStatus,
  KnowledgeNode,
  Reflection,
  ReflectionPeriod,
  WeeklyGoal,
} from '../api/types';
import type { AppRoute } from '../components/Layout';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import {
  EmptyState,
  ErrorBanner,
  GoalStatusBadge,
  LoadingCard,
} from '../components/StatusBadges';
import { WeeklyGoalFormModal } from '../components/WeeklyGoalFormModal';
import {
  GOAL_STATUS_META,
  GOAL_STATUS_ORDER,
  REFLECTION_MOOD_OPTIONS,
} from '../constants/labels';
import {
  calcPercent,
  formatIsoDateTime,
  formatMinutes,
  formatWeekRange,
  FIRST_WEEK,
  LAST_WEEK,
  LAST_GOAL_WEEK,
  getTodayDateString,
  getWeekStartDateString,
  shiftDateString,
  shiftWeekStartString,
} from '../utils/format';

interface PlanReviewPageProps {
  onNavigate: (route: AppRoute, params?: Record<string, string | undefined>) => void;
}

type ReflectionViewMode = 'edit' | 'preview' | 'split';

export function PlanReviewPage({ onNavigate }: PlanReviewPageProps) {
  const today = getTodayDateString();
  const currentWeekStart = getWeekStartDateString(today);

  // Weekly goals state
  const [selectedWeekStart, setSelectedWeekStart] = useState(currentWeekStart);
  const [goalStatusFilter, setGoalStatusFilter] = useState<GoalStatus | ''>('');
  const [goals, setGoals] = useState<WeeklyGoal[]>([]);
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [goalsLoading, setGoalsLoading] = useState(true);
  const [goalsLoadError, setGoalsLoadError] = useState<FormattedApiError | null>(null);
  const [goalsActionError, setGoalsActionError] = useState<{
    context: string;
    error: FormattedApiError;
  } | null>(null);
  const { isBusy, beginWrite, endWrite } = useRecordBusy();
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<WeeklyGoal | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const goalsSeqRef = useRef(0);
  const goalsAbortRef = useRef<AbortController | null>(null);
  const [goalsRefreshKey, refreshGoals] = useReducer((k: number) => k + 1, 0);

  // Reflections state
  const [periodType, setPeriodType] = useState<ReflectionPeriod>('daily');
  const [dailyKey, setDailyKey] = useState(today);
  const [legacy, setLegacy] = useState<Reflection | null>(null);
  const [deletingLegacy, setDeletingLegacy] = useState(false);
  const [weeklyKey, setWeeklyKey] = useState(currentWeekStart);
  const periodKey = periodType === 'daily' ? dailyKey : weeklyKey;

  const [reflectionsList, setReflectionsList] = useState<Reflection[]>([]);
  const [reflLoading, setReflLoading] = useState(true);
  const [reflLoadError, setReflLoadError] = useState<FormattedApiError | null>(null);
  const [reflError, setReflError] = useState<FormattedApiError | null>(null);
  const [reflSaving, setReflSaving] = useState(false);
  const [reflSavedNotice, setReflSavedNotice] = useState<string | null>(null);
  const [reflViewMode, setReflViewMode] = useState<ReflectionViewMode>('edit');

  const [contentDraft, setContentDraft] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [moodDraft, setMoodDraft] = useState('');
  const [savedMood, setSavedMood] = useState('');
  const [reflUpdatedAt, setReflUpdatedAt] = useState<string | null>(null);
  const [pendingSwitchAction, setPendingSwitchAction] = useState<(() => void) | null>(
    null,
  );

  // History can refresh independently while the Monday editor is still loading.
  const historySeqRef = useRef(0);
  const reflSessionRef = useRef(0);
  const activePeriodTypeRef = useRef<ReflectionPeriod>(periodType);
  const activePeriodRef = useRef(`${periodType}:${periodKey}`);
  const reflSeqRef = useRef(0);
  const reflAbortRef = useRef<AbortController | null>(null);
  const contentDraftRef = useRef('');
  const moodDraftRef = useRef('');
  contentDraftRef.current = contentDraft;
  moodDraftRef.current = moodDraft;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  // Load weekly goals & node catalog
  const loadGoals = useCallback(async () => {
    goalsAbortRef.current?.abort();
    const controller = new AbortController();
    goalsAbortRef.current = controller;
    const seq = ++goalsSeqRef.current;

    setGoalsLoading(true);
    setGoalsLoadError(null);
    try {
      const [goalRes, treeRes] = await Promise.all([
        getWeeklyGoals(
          {
            week_start: selectedWeekStart,
            status: goalStatusFilter || undefined,
          },
          { signal: controller.signal },
        ),
        getTree({}, { signal: controller.signal }),
      ]);
      if (seq !== goalsSeqRef.current || controller.signal.aborted) return;
      setGoals(goalRes.items);
      setNodes(treeRes.nodes);
    } catch (err) {
      if (
        isAbortError(err) ||
        controller.signal.aborted ||
        seq !== goalsSeqRef.current
      ) {
        return;
      }
      setGoalsLoadError(formatApiError(err));
    } finally {
      if (seq === goalsSeqRef.current && !controller.signal.aborted) {
        setGoalsLoading(false);
      }
    }
  }, [selectedWeekStart, goalStatusFilter]);

  useEffect(() => {
    loadGoals();
    return () => {
      goalsAbortRef.current?.abort();
    };
  }, [loadGoals, goalsRefreshKey]);

  // Clear previous period list immediately when switching daily <-> weekly
  useLayoutEffect(() => {
    activePeriodTypeRef.current = periodType;
    historySeqRef.current++;
    setReflectionsList([]);
  }, [periodType]);

  // Reset reflection session and draft immediately on periodType / periodKey switch
  useLayoutEffect(() => {
    setLegacy(null);
    activePeriodRef.current = `${periodType}:${periodKey}`;
    reflSessionRef.current++;
    setContentDraft('');
    setSavedContent('');
    setMoodDraft('');
    setSavedMood('');
    setReflUpdatedAt(null);
    setReflError(null);
    setReflSavedNotice(null);
    setReflSaving(false);
    setPendingSwitchAction(null);
  }, [periodType, periodKey]);

  const loadReflections = useCallback(async () => {
    reflAbortRef.current?.abort();
    const controller = new AbortController();
    reflAbortRef.current = controller;
    const seq = ++reflSeqRef.current;
    const historySeq = ++historySeqRef.current;
    const capturedSession = reflSessionRef.current;
    const capturedKey = `${periodType}:${periodKey}`;

    setReflLoading(true);
    setReflLoadError(null);
    try {
      const [listRes, exactRes] = await Promise.all([
        getReflections(
          { period_type: periodType, limit: 30 },
          { signal: controller.signal },
        ),
        getReflections(
          {
            period_type: periodType,
            key_from: periodKey,
            key_to: periodKey,
            limit: 1,
          },
          { signal: controller.signal },
        ),
      ]);
      if (
        seq !== reflSeqRef.current ||
        controller.signal.aborted ||
        capturedSession !== reflSessionRef.current ||
        activePeriodRef.current !== capturedKey
      ) {
        return;
      }
      if (
        historySeq === historySeqRef.current &&
        activePeriodTypeRef.current === periodType
      ) {
        setReflectionsList(listRes.items);
      }
      const current =
        exactRes.items.find(
          (r) => r.period_type === periodType && r.period_key === periodKey,
        ) ??
        listRes.items.find(
          (r) => r.period_type === periodType && r.period_key === periodKey,
        );
      const nextContent = current?.content_md ?? '';
      const nextMood = current?.mood ?? '';
      setContentDraft(nextContent);
      setSavedContent(nextContent);
      setMoodDraft(nextMood);
      setSavedMood(nextMood);
      setReflUpdatedAt(current?.updated_at ?? null);
    } catch (err) {
      if (
        isAbortError(err) ||
        controller.signal.aborted ||
        seq !== reflSeqRef.current
      ) {
        return;
      }
      setReflLoadError(formatApiError(err));
    } finally {
      if (seq === reflSeqRef.current && !controller.signal.aborted) {
        setReflLoading(false);
      }
    }
  }, [periodType, periodKey]);

  useEffect(() => {
    loadReflections();
    return () => {
      reflAbortRef.current?.abort();
    };
  }, [loadReflections]);

  const isReflDirty = contentDraft !== savedContent || moodDraft !== savedMood;

  useEffect(() => {
    if (!isReflDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isReflDirty]);

  const requestReflSwitch = (action: () => void) => {
    if (isReflDirty) {
      setPendingSwitchAction(() => action);
      return;
    }
    action();
  };

  // Weekly Goal actions
  const handleGoalStatusChange = async (goal: WeeklyGoal, nextStatus: GoalStatus) => {
    if (isBusy(goal.id) || goal.status === nextStatus) return;
    beginWrite(goal.id);
    setGoalsActionError(null);
    try {
      await updateWeeklyGoal(goal.id, { status: nextStatus });
      showToast(`已将目标「${goal.title}」设为${GOAL_STATUS_META[nextStatus].label}`);
      refreshGoals();
    } catch (err) {
      setGoalsActionError({
        context: `更新目标「${goal.title}」状态失败`,
        error: formatApiError(err),
      });
    } finally {
      endWrite(goal.id);
    }
  };

  const handleGoalDelete = async (goal: WeeklyGoal) => {
    if (!window.confirm(`确认删除每周目标「${goal.title}」？`)) return;
    beginWrite(goal.id);
    setGoalsActionError(null);
    try {
      await deleteWeeklyGoal(goal.id);
      setGoals((prev) => prev.filter((g) => g.id !== goal.id));
      showToast(`已删除目标「${goal.title}」`);
      refreshGoals();
    } catch (err) {
      setGoalsActionError({
        context: `删除目标「${goal.title}」失败`,
        error: formatApiError(err),
      });
    } finally {
      endWrite(goal.id);
    }
  };

  // Reflection save & delete
  const handleSaveReflection = async () => {
    if (reflSaving || reflLoading || reflLoadError) return;
    const targetType = periodType;
    const targetKey = periodKey;
    const capturedSession = reflSessionRef.current;
    const capturedIdentity = `${targetType}:${targetKey}`;
    const submittedContent = contentDraft;
    const submittedMood = moodDraft;

    const isCurrent = () =>
      reflSessionRef.current === capturedSession &&
      activePeriodRef.current === capturedIdentity;

    setReflSaving(true);
    setReflError(null);
    setReflSavedNotice(null);
    try {
      const saved = await upsertReflection(targetType, targetKey, {
        content_md: submittedContent,
        mood: submittedMood,
      });
      if (isCurrent()) {
        setSavedContent(saved.content_md);
        setSavedMood(saved.mood);
        setReflUpdatedAt(saved.updated_at);
        if (
          contentDraftRef.current === submittedContent &&
          moodDraftRef.current === submittedMood
        ) {
          setContentDraft(saved.content_md);
          setMoodDraft(saved.mood);
          setReflSavedNotice(`已保存 ${targetKey} 复盘`);
          setPendingSwitchAction(null);
        }
      }
      if (activePeriodTypeRef.current === saved.period_type) {
        const refreshId = ++historySeqRef.current;
        setReflectionsList((prev) => {
          const rest = prev.filter(
            (r) => !(r.period_type === saved.period_type && r.period_key === saved.period_key),
          );
          return [saved, ...rest].sort((a, b) =>
            b.period_key.localeCompare(a.period_key),
          );
        });
        try {
          const latest = await getReflections({period_type:saved.period_type,limit:30});
          if (refreshId === historySeqRef.current) setReflectionsList(latest.items);
        } catch { showToast("已保存，历史列表刷新失败"); }
      }
    } catch (err) {
      if (isCurrent()) {
        setReflError(formatApiError(err));
      }
    } finally {
      if (isCurrent()) setReflSaving(false);
    }
  };

  const handleDeleteLegacy = async (key: string) => {
    if (deletingLegacy || !window.confirm(`确认删除 ${key} 的旧版非周一记录？`)) return;
    setDeletingLegacy(true);
    setReflError(null);
    try {
      await deleteReflection('weekly', key);
      if (activePeriodTypeRef.current !== 'weekly') return;
      setLegacy(prev => prev?.period_key === key ? null : prev);
      setReflectionsList(prev =>
        prev.filter(item => !(item.period_type === 'weekly' && item.period_key === key)),
      );
      // Refresh only history so a Monday draft survives legacy cleanup.
      const historySeq = ++historySeqRef.current;
      try {
        const list = await getReflections({ period_type: 'weekly', limit: 30 });
        if (
          activePeriodTypeRef.current === 'weekly' &&
          historySeq === historySeqRef.current
        ) {
          setReflectionsList(list.items);
        }
      } catch {
        showToast('旧记录已删除，历史列表刷新失败');
      }
    } catch (err) {
      showToast(`删除旧记录失败：${formatApiError(err).message}`);
    } finally {
      setDeletingLegacy(false);
    }
  };

  const handleDeleteReflection = async () => {
    if (reflSaving || reflLoading || reflLoadError) return;
    if (!reflUpdatedAt && !savedContent && !savedMood) return;
    const targetType = periodType;
    const targetKey = periodKey;
    if (!window.confirm(`确认删除 ${targetKey} 的复盘记录？`)) return;
    const capturedSession = reflSessionRef.current;
    const capturedIdentity = `${targetType}:${targetKey}`;
    const isCurrent = () =>
      reflSessionRef.current === capturedSession &&
      activePeriodRef.current === capturedIdentity;

    setReflSaving(true);
    setReflError(null);
    setReflSavedNotice(null);
    try {
      await deleteReflection(targetType, targetKey);
      if (isCurrent()) {
        setContentDraft('');
        setSavedContent('');
        setMoodDraft('');
        setSavedMood('');
        setReflUpdatedAt(null);
        setReflSavedNotice(`已删除 ${targetKey} 复盘`);
        setPendingSwitchAction(null);
      }
      if (activePeriodTypeRef.current === targetType) {
        const historySeq = ++historySeqRef.current;
        setReflectionsList((prev) =>
          prev.filter(
            (r) => !(r.period_type === targetType && r.period_key === targetKey),
          ),
        );
        try {
          const list = await getReflections({ period_type: targetType, limit: 30 });
          if (
            activePeriodTypeRef.current === targetType &&
            historySeq === historySeqRef.current
          ) {
            setReflectionsList(list.items);
          }
        } catch {
          showToast('复盘已删除，历史列表刷新失败');
        }
      }
    } catch (err) {
      if (isCurrent()) {
        setReflError(formatApiError(err));
      }
    } finally {
      if (isCurrent()) setReflSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            计划与复盘
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            设定每周学习目标并按学习记录自动汇总时长进度；通过每日/每周 Markdown 复盘沉淀思考（不会自动修改知识掌握状态）。
          </p>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {/* Upper Section: Weekly Goals */}
      <section
        aria-label="每周目标"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-sky-600" />
            <h2 className="text-lg font-bold text-slate-900">每周目标</h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setGoalModalOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" />
            新增每周目标
          </button>
        </div>

        {/* Week & Status Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label="上一周"
              disabled={selectedWeekStart === "0001-01-01"}
              onClick={() =>
                setSelectedWeekStart((w) => shiftWeekStartString(w, -1))
              }
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 text-xs font-semibold tabular-nums text-slate-800 sm:text-sm">
              {formatWeekRange(selectedWeekStart)}
            </span>
            <button
              type="button"
              aria-label="下一周"
              disabled={selectedWeekStart >= LAST_GOAL_WEEK}
              onClick={() =>
                setSelectedWeekStart((w) => shiftWeekStartString(w, 1))
              }
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {selectedWeekStart !== currentWeekStart && (
              <button
                type="button"
                onClick={() => setSelectedWeekStart(currentWeekStart)}
                className="min-h-[44px] rounded-xl px-3 text-xs font-medium text-sky-700 hover:bg-sky-50"
              >
                回到本周
              </button>
            )}
          </div>

          <select
            aria-label="按目标状态筛选"
            value={goalStatusFilter}
            onChange={(e) => setGoalStatusFilter(e.target.value as GoalStatus | '')}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">全部状态</option>
            {GOAL_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {GOAL_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>

        {goalsActionError && (
          <ErrorBanner
            context={goalsActionError.context}
            error={goalsActionError.error}
            onDismiss={() => setGoalsActionError(null)}
          />
        )}
        {goalsLoadError && (
          <ErrorBanner error={goalsLoadError} onRetry={loadGoals} />
        )}

        {goalsLoading && goals.length === 0 ? (
          <LoadingCard text="正在加载每周目标…" />
        ) : goals.length === 0 ? (
          <EmptyState
            icon={<Target className="h-6 w-6" />}
            title="本周暂无学习目标"
            description="设置 1–3 个具体可衡量的周目标，并可选绑定知识节点追踪累计分钟。"
            action={
              <button
                type="button"
                onClick={() => {
                  setEditingGoal(null);
                  setGoalModalOpen(true);
                }}
                className="min-h-[44px] rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
              >
                创建本周目标
              </button>
            }
          />
        ) : (
          <div className="space-y-3">
            {goals.map((goal) => {
              const pct =
                goal.target_minutes > 0
                  ? calcPercent(goal.actual_minutes, goal.target_minutes)
                  : goal.actual_minutes > 0
                    ? 100
                    : 0;
              const busy = isBusy(goal.id);

              return (
                <article
                  key={goal.id}
                  data-testid={`goal-card-${goal.id}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <GoalStatusBadge status={goal.status} />
                        <h3 className="text-sm font-bold text-slate-900">
                          {goal.title}
                        </h3>
                      </div>

                      {goal.node_id && (
                        <button
                          type="button"
                          onClick={() => onNavigate('tree', { node: goal.node_id! })}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-slate-200 hover:bg-sky-50"
                        >
                          <Network className="h-3.5 w-3.5" />
                          {goal.node_title ?? goal.node_id}
                        </button>
                      )}

                      {goal.note && (
                        <p className="text-xs leading-relaxed text-slate-600">
                          {goal.note}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`编辑目标 ${goal.title}`}
                        onClick={() => {
                          setEditingGoal(goal);
                          setGoalModalOpen(true);
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`删除目标 ${goal.title}`}
                        onClick={() => handleGoalDelete(goal)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>
                        已完成 {formatMinutes(goal.actual_minutes)} / 目标{' '}
                        {goal.target_minutes > 0
                          ? formatMinutes(goal.target_minutes)
                          : '未设上限'}
                      </span>
                      <span className="font-semibold tabular-nums text-sky-700">
                        {pct}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`${goal.title} 进度`}
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                    >
                      <div
                        className={`h-full rounded-full transition-all ${
                          goal.status === 'completed'
                            ? 'bg-emerald-500'
                            : 'bg-sky-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Quick Status Switcher */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {GOAL_STATUS_ORDER.map((s) => {
                      const active = goal.status === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          disabled={busy}
                          aria-pressed={active}
                          onClick={() => handleGoalStatusChange(goal, s)}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                            active
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {GOAL_STATUS_META[s].label}
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Lower Section: Daily / Weekly Reflections */}
      <section
        aria-label="每日与每周复盘"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <NotebookPen className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">每日 / 每周复盘</h2>
          </div>

          <div
            role="group"
            aria-label="复盘周期类型"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
          >
            <button
              type="button"
              aria-pressed={periodType === 'daily'}
              onClick={() =>
                requestReflSwitch(() => setPeriodType('daily'))
              }
              className={`min-h-[44px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                periodType === 'daily'
                  ? 'bg-white text-sky-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              每日复盘
            </button>
            <button
              type="button"
              aria-pressed={periodType === 'weekly'}
              onClick={() =>
                requestReflSwitch(() => setPeriodType('weekly'))
              }
              className={`min-h-[44px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                periodType === 'weekly'
                  ? 'bg-white text-sky-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              每周复盘
            </button>
          </div>
        </div>

        {/* Period Key Selector & Editor View Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label={periodType === 'daily' ? '前一天' : '前一周'}
              disabled={periodType === 'weekly' && weeklyKey === FIRST_WEEK}
              onClick={() =>
                requestReflSwitch(() => {
                  if (periodType === 'daily') {
                    setDailyKey((d) => shiftDateString(d, -1));
                  } else {
                    setWeeklyKey((w) => shiftWeekStartString(w, -1));
                  }
                })
              }
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {periodType === 'daily' ? (
              <input
                type="date"
                aria-label="选择复盘日期"
                value={dailyKey}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next) requestReflSwitch(() => setDailyKey(next));
                }}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm tabular-nums"
              />
            ) : (
              <span className="px-2 text-xs font-semibold tabular-nums text-slate-800 sm:text-sm">
                {formatWeekRange(weeklyKey)}
              </span>
            )}

            <button
              type="button"
              aria-label={periodType === 'daily' ? '后一天' : '后一周'}
              disabled={periodType === 'weekly' && weeklyKey === LAST_WEEK}
              onClick={() =>
                requestReflSwitch(() => {
                  if (periodType === 'daily') {
                    setDailyKey((d) => shiftDateString(d, 1));
                  } else {
                    setWeeklyKey((w) => shiftWeekStartString(w, 1));
                  }
                })
              }
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="复盘状态心情"
              value={moodDraft}
              disabled={reflLoading || Boolean(reflLoadError)}
              onChange={(e) => setMoodDraft(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium disabled:opacity-50"
            >
              {REFLECTION_MOOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  状态：{opt.label}
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label="复盘编辑模式"
              className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5"
            >
              <button
                type="button"
                aria-pressed={reflViewMode === 'edit'}
                onClick={() => setReflViewMode('edit')}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                  reflViewMode === 'edit'
                    ? 'bg-sky-50 text-sky-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                编辑
              </button>
              <button
                type="button"
                aria-pressed={reflViewMode === 'preview'}
                onClick={() => setReflViewMode('preview')}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                  reflViewMode === 'preview'
                    ? 'bg-sky-50 text-sky-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                预览
              </button>
              <button
                type="button"
                aria-pressed={reflViewMode === 'split'}
                onClick={() => setReflViewMode('split')}
                className={`hidden min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold sm:inline-flex ${
                  reflViewMode === 'split'
                    ? 'bg-sky-50 text-sky-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                分栏
              </button>
            </div>
          </div>
        </div>

        {/* Unsaved Switch Confirmation */}
        {pendingSwitchAction && (
          <div
            role="alertdialog"
            aria-label="未保存复盘提醒"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>当前复盘有未保存修改，确定切换周期吗？</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingSwitchAction(null)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-medium text-slate-700 hover:bg-slate-50"
                >
                  继续编辑
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingSwitchAction;
                    setPendingSwitchAction(null);
                    action();
                  }}
                  className="min-h-[44px] rounded-xl bg-amber-600 px-3 font-semibold text-white hover:bg-amber-700"
                >
                  放弃修改并切换
                </button>
              </div>
            </div>
          </div>
        )}

        {reflLoadError && (
          <ErrorBanner error={reflLoadError} onRetry={loadReflections} />
        )}
        {reflError && (
          <ErrorBanner
            context="保存/删除复盘失败"
            error={reflError}
            onDismiss={() => setReflError(null)}
          />
        )}

        {reflLoading ? (
          <LoadingCard text="正在加载复盘记录…" />
        ) : reflLoadError ? null : (
          <div
            className={
              reflViewMode === 'split'
                ? 'grid grid-cols-1 gap-3 md:grid-cols-2'
                : 'space-y-3'
            }
          >
            {(reflViewMode === 'edit' || reflViewMode === 'split') && (
              <div>
                <label htmlFor="reflection-editor" className="sr-only">
                  复盘 Markdown 内容
                </label>
                <textarea
                  id="reflection-editor"
                  rows={8}
                  value={contentDraft}
                  onChange={(e) => {
                    setContentDraft(e.target.value);
                    if (reflSavedNotice) setReflSavedNotice(null);
                  }}
                  placeholder={
                    periodType === 'daily'
                      ? '今天学懂了什么？卡在哪里？明天最重要的一步是什么？（支持 Markdown 与 LaTeX）'
                      : '本周核心推进回顾、踩坑记录与下周学习计划…（支持 Markdown 与 LaTeX）'
                  }
                  className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50/50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:bg-white"
                />
              </div>
            )}

            {(reflViewMode === 'preview' || reflViewMode === 'split') && (
              <div
                data-testid="reflection-preview"
                className="min-h-[176px] rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
              >
                <MarkdownRenderer
                  content={contentDraft}
                  emptyText="暂无复盘内容，切换到「编辑」开始记录。"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-500">
            {reflSaving ? (
              <span className="font-medium text-sky-700">正在处理…</span>
            ) : isReflDirty ? (
              <span className="font-medium text-amber-700">有未保存修改</span>
            ) : reflSavedNotice ? (
              <span className="font-medium text-emerald-700">{reflSavedNotice}</span>
            ) : reflUpdatedAt ? (
              <span>最近保存：{formatIsoDateTime(reflUpdatedAt)}</span>
            ) : (
              <span>尚未保存 {periodKey} 的复盘</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!reflLoading &&
              !reflLoadError &&
              (reflUpdatedAt || savedContent || savedMood) && (
                <button
                  type="button"
                  disabled={reflSaving || reflLoading || Boolean(reflLoadError)}
                  onClick={handleDeleteReflection}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  删除复盘
                </button>
              )}
            <button
              type="button"
              disabled={
                !isReflDirty || reflSaving || reflLoading || Boolean(reflLoadError)
              }
              onClick={handleSaveReflection}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {reflSaving ? '保存中…' : '保存复盘'}
            </button>
          </div>
        </div>

        {/* History List */}
        {legacy && (
          <section aria-label="旧版非周一记录" className="space-y-3 rounded-xl bg-amber-50 p-4 text-sm">
            <h3 className="font-semibold">{legacy.period_key} · 旧版非周一记录（只读）</h3>
            <p>心情：{REFLECTION_MOOD_OPTIONS.find(opt => opt.value === legacy.mood)?.label ?? legacy.mood}</p>
            <MarkdownRenderer content={legacy.content_md} />
            <p>切换仅打开所属周一的复盘，不会复制或覆盖内容。</p>
            <div className="flex flex-wrap gap-4">
              <button type="button" className="min-h-[44px] text-indigo-700"
                onClick={() => {
                  const monday = getWeekStartDateString(legacy.period_key);
                  if (monday === weeklyKey) return setLegacy(null);
                  requestReflSwitch(() => setWeeklyKey(monday));
                }}>
                切换到所属周一
              </button>
              <button type="button" className="min-h-[44px] text-red-700"
                disabled={deletingLegacy || reflSaving || reflLoading}
                onClick={() => handleDeleteLegacy(legacy.period_key)}>
                删除此旧记录
              </button>
            </div>
          </section>
        )}

        {reflectionsList.length > 0 && (
          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-xs font-semibold text-slate-500">
              近期{periodType === 'daily' ? '每日' : '每周'}复盘（{reflectionsList.length}）
            </h3>
            <div className="flex flex-wrap gap-2">
              {reflectionsList.slice(0, 12).map((item) => {
                const monday = item.period_type === 'weekly' ? getWeekStartDateString(item.period_key) : null;
                const isLegacy = monday !== null && monday !== item.period_key;
                const active = item.period_key === periodKey;
                return (
                  <button
                    key={`${item.period_type}-${item.period_key}`}
                    type="button"
                    onClick={() => isLegacy ? setLegacy(item) :
                      requestReflSwitch(() => {
                        if (monday === null) {
                          setDailyKey(item.period_key);
                        } else {
                          setWeeklyKey(monday);
                        }
                      })
                    }
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.period_key}{isLegacy && ' · 旧版非周一记录'}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <WeeklyGoalFormModal
        open={goalModalOpen}
        nodes={nodes}
        defaultWeekStart={selectedWeekStart}
        editingGoal={editingGoal}
        onClose={() => setGoalModalOpen(false)}
        onSaved={(saved, isEdit) => {
          showToast(
            isEdit ? `已更新目标「${saved.title}」` : `已创建目标「${saved.title}」`,
          );
          if (saved.week_start !== selectedWeekStart) {
            setSelectedWeekStart(saved.week_start);
          }
          refreshGoals();
        }}
      />
    </div>
  );
}
