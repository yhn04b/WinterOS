import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookMarked,
  CalendarCheck2,
  Clock3,
  Flame,
  Network,
  Plus,
  RefreshCw,
  Target,
  Timer,
} from 'lucide-react';
import {
  formatApiError,
  getFocusSessions,
  getLearningAnalytics,
  getProgressOverview,
  getTasks,
  getTree,
  isAbortError,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  DailyTask,
  FocusSession,
  KnowledgeNode,
  LearningAnalyticsResponse,
  ProgressOverview,
} from '../api/types';
import type { AppRoute } from '../components/Layout';
import {
  EmptyState,
  ErrorBanner,
  LoadingCard,
  TaskStatusBadge,
} from '../components/StatusBadges';
import { StudyLogFormModal } from '../components/StudyLogFormModal';
import { FOCUS_MODE_LABELS } from '../constants/labels';
import { calcPercent, formatMinutes, getTodayDateString } from '../utils/format';

interface DashboardPageProps {
  onNavigate: (route: AppRoute, params?: Record<string, string | undefined>) => void;
  onRefreshHealth?: () => void;
}

const ANALYTICS_DAY_OPTIONS = [7, 14, 30] as const;

export function DashboardPage({ onNavigate, onRefreshHealth }: DashboardPageProps) {
  const today = getTodayDateString();
  const [overview, setOverview] = useState<ProgressOverview | null>(null);
  const [todayTasks, setTodayTasks] = useState<DailyTask[]>([]);
  const [allNodes, setAllNodes] = useState<KnowledgeNode[]>([]);
  const [activeFocus, setActiveFocus] = useState<FocusSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FormattedApiError | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);

  // Analytics state (7 / 14 / 30 days)
  const [analyticsDays, setAnalyticsDays] = useState<number>(14);
  const [analytics, setAnalytics] = useState<LearningAnalyticsResponse | null>(null);
  const [analyticsError, setAnalyticsError] = useState<FormattedApiError | null>(null);
  const analyticsSeqRef = useRef(0);
  const analyticsAbortRef = useRef<AbortController | null>(null);

  const loadAnalytics = useCallback(
    async (days: number) => {
      analyticsAbortRef.current?.abort();
      const controller = new AbortController();
      analyticsAbortRef.current = controller;
      const seq = ++analyticsSeqRef.current;

      setAnalyticsError(null);
      try {
        const res = await getLearningAnalytics(
          { days, end_date: today },
          { signal: controller.signal },
        );
        if (seq !== analyticsSeqRef.current || controller.signal.aborted) return;
        setAnalytics(res);
      } catch (err) {
        if (
          isAbortError(err) ||
          controller.signal.aborted ||
          seq !== analyticsSeqRef.current
        ) {
          return;
        }
        setAnalyticsError(formatApiError(err));
      }
    },
    [today],
  );

  const dataSeqRef = useRef(0);
  const dataAbortRef = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
    dataAbortRef.current?.abort();
    const controller = new AbortController();
    dataAbortRef.current = controller;
    const seq = ++dataSeqRef.current;
    const { signal } = controller;
    const isCurrent = () => seq === dataSeqRef.current && !signal.aborted;


    setLoading(true);
    setError(null);
    try {
      const [ov, taskRes, treeRes] = await Promise.all([
        getProgressOverview(today, { signal }),
        getTasks({ task_date: today }, { signal }),
        getTree({}, { signal }),
      ]);
      if (!isCurrent()) return;
      setOverview(ov);
      setTodayTasks(taskRes.items);
      setAllNodes(treeRes.nodes);
    } catch (err) {
      if (!isCurrent() || isAbortError(err)) return;
      setError(formatApiError(err));
    } finally {
      if (isCurrent()) setLoading(false);
    }

    // Non-blocking check for running focus session
    getFocusSessions({ status: 'running', limit: 1 }, { signal })
      .then((res) => {
        if (isCurrent()) setActiveFocus(res.active_session);
      })
      .catch((err) => {
        if (isCurrent() && !isAbortError(err)) setActiveFocus(null);
      });
  }, [today]);

  useEffect(() => {
    loadData();
    return () => dataAbortRef.current?.abort();
  }, [loadData]);

  useEffect(() => {
    loadAnalytics(analyticsDays);
    return () => {
      analyticsAbortRef.current?.abort();
    };
  }, [loadAnalytics, analyticsDays]);

  const totalPct = overview
    ? calcPercent(
        overview.tree_summary.mastered_nodes,
        overview.tree_summary.total_nodes,
      )
    : 0;
  const corePct = overview
    ? calcPercent(
        overview.tree_summary.core_mastered_nodes,
        overview.tree_summary.core_nodes,
      )
    : 0;

  const dailyPoints = analytics?.daily_minutes ?? [];
  const maxDailyMinutes = Math.max(
    1,
    ...dailyPoints.map((p) => p.minutes),
  );
  const domainAnalytics = analytics?.by_domain ?? [];
  const maxDomainMinutes = Math.max(
    1,
    ...domainAnalytics.map((d) => d.minutes),
  );
  const papersSummary = analytics?.papers_summary ?? {
    total: 0,
    unread: 0,
    reading: 0,
    read: 0,
  };

  // Lightweight SVG bar chart geometry
  const svgWidth = 640;
  const svgHeight = 160;
  const plotLeft = 12;
  const plotRight = 12;
  const plotTop = 18;
  const plotBottom = 26;
  const plotWidth = svgWidth - plotLeft - plotRight;
  const plotHeight = svgHeight - plotTop - plotBottom;
  const barStep = dailyPoints.length > 0 ? plotWidth / dailyPoints.length : plotWidth;
  const barWidth = Math.max(6, Math.min(28, barStep * 0.65));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            今日学习总览
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {overview?.date ?? today} · 先稳住「核心必学」寒假主线，不强求一次学完所有内容
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadData();
              loadAnalytics(analyticsDays);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            刷新
          </button>
          <button
            type="button"
            onClick={() => setLogModalOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" />
            记录学习时长
          </button>
        </div>
      </div>

      {/* Running Focus Session Shortcut Banner */}
      {activeFocus && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-300 bg-sky-50 px-5 py-3.5 text-sm text-sky-950 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <Timer className="h-5 w-5 shrink-0 text-sky-600" />
            <div>
              <p className="font-bold text-sky-900">
                有正在进行的{FOCUS_MODE_LABELS[activeFocus.mode]}会话
              </p>
              <p className="text-xs text-sky-800">
                {[
                  activeFocus.node_title ? `节点：${activeFocus.node_title}` : '',
                  activeFocus.task_title ? `任务：${activeFocus.task_title}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || '自由专注中'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('focus')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700"
          >
            回到专注计时
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && <ErrorBanner error={error} onRetry={loadData} />}

      {loading && !overview ? (
        <LoadingCard text="正在汇总今日学习进度…" />
      ) : overview ? (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>今日任务进度</span>
                <CalendarCheck2 className="h-4 w-4 text-sky-600" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-1.5">
                <span className="text-3xl font-bold tabular-nums text-slate-900">
                  {overview.today_tasks_completed}
                </span>
                <span className="text-sm text-slate-500">
                  / {overview.today_tasks_total} 项已完成
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                完成率{' '}
                {calcPercent(
                  overview.today_tasks_completed,
                  overview.today_tasks_total,
                )}
                %
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>今日学习时长</span>
                <Clock3 className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2.5 text-3xl font-bold tabular-nums text-slate-900">
                {overview.today_logged_minutes}
                <span className="ml-1 text-sm font-normal text-slate-500">分钟</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                约 {formatMinutes(overview.today_logged_minutes)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>连续学习 / 活跃天数</span>
                <Flame className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-slate-900">
                  {analytics ? analytics.current_streak_days : overview.active_study_days}
                  <span className="ml-1 text-sm font-normal text-slate-500">天</span>
                </span>
                {analytics && (
                  <span className="text-xs text-amber-700">连续</span>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                累计活跃 {overview.active_study_days} 天 ·{' '}
                {formatMinutes(overview.total_logged_minutes)}
              </p>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-medium text-rose-700">
                <span>核心必学已掌握</span>
                <Target className="h-4 w-4 text-rose-600" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-1.5">
                <span className="text-3xl font-bold tabular-nums text-rose-900">
                  {overview.tree_summary.core_mastered_nodes}
                </span>
                <span className="text-sm text-rose-700">
                  / {overview.tree_summary.core_nodes} 个核心节点
                </span>
              </div>
              <p className="mt-2 text-xs text-rose-700/80">
                核心掌握度 {corePct}%（寒假优先主线）
              </p>
            </div>
          </div>

          {/* Learning Analytics Section (Lightweight SVG/CSS) */}
          <section
            aria-label="学习统计趋势"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <BarChart3 className="h-5 w-5 text-sky-600" />
                  学习统计趋势
                </h2>
                {analytics && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    {analytics.start_date} ~ {analytics.end_date} · 累计{' '}
                    {formatMinutes(analytics.total_minutes_in_range)} · 活跃{' '}
                    {analytics.active_days_in_range} 天 · 连续学习{' '}
                    {analytics.current_streak_days} 天
                  </p>
                )}
              </div>

              <div
                role="group"
                aria-label="统计天数范围"
                className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
              >
                {ANALYTICS_DAY_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={analyticsDays === days}
                    onClick={() => setAnalyticsDays(days)}
                    className={`min-h-[44px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                      analyticsDays === days
                        ? 'bg-white text-sky-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {days}天
                  </button>
                ))}
              </div>
            </div>

            {analyticsError && (
              <ErrorBanner
                error={analyticsError}
                onRetry={() => loadAnalytics(analyticsDays)}
                className="mt-3"
              />
            )}

            {analytics && (
              <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Pure SVG Daily Bar Chart */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 lg:col-span-7">
                  <h3 className="mb-2 text-xs font-semibold text-slate-700">
                    每日学习分钟柱状图
                  </h3>
                  {analytics.total_minutes_in_range === 0 ? (
                    <div className="flex h-[160px] flex-col items-center justify-center text-center text-xs text-slate-500">
                      <p>最近 {analytics.days} 天暂无学习时长记录</p>
                      <button
                        type="button"
                        onClick={() => onNavigate('focus')}
                        className="mt-2 min-h-[44px] rounded-xl border border-sky-200 bg-white px-3.5 font-semibold text-sky-700 hover:bg-sky-50"
                      >
                        去启动一次专注计时
                      </button>
                    </div>
                  ) : (
                    <svg
                      role="img"
                      aria-label="每日学习分钟柱状图"
                      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                      className="h-[160px] w-full"
                    >
                      <line
                        x1={plotLeft}
                        y1={plotTop + plotHeight}
                        x2={svgWidth - plotRight}
                        y2={plotTop + plotHeight}
                        stroke="#cbd5e1"
                        strokeWidth={1}
                      />
                      {dailyPoints.map((pt, idx) => {
                        const h =
                          pt.minutes > 0
                            ? Math.max(4, (pt.minutes / maxDailyMinutes) * plotHeight)
                            : 0;
                        const x = plotLeft + idx * barStep + (barStep - barWidth) / 2;
                        const y = plotTop + plotHeight - h;
                        const labelStep =
                          dailyPoints.length > 16 ? 5 : dailyPoints.length > 8 ? 2 : 1;
                        const showLabel =
                          idx === 0 ||
                          idx === dailyPoints.length - 1 ||
                          idx % labelStep === 0;
                        const shortDate = pt.date.slice(5);
                        return (
                          <g key={pt.date}>
                            <rect
                              x={x}
                              y={pt.minutes > 0 ? y : plotTop + plotHeight - 2}
                              width={barWidth}
                              height={pt.minutes > 0 ? h : 2}
                              rx={3}
                              fill={pt.minutes > 0 ? '#0284c7' : '#e2e8f0'}
                            >
                              <title>
                                {`${pt.date}：${pt.minutes} 分钟 · 完成 ${pt.tasks_completed} 项任务`}
                              </title>
                            </rect>
                            {pt.minutes > 0 && dailyPoints.length <= 14 && (
                              <text
                                x={x + barWidth / 2}
                                y={Math.max(10, y - 4)}
                                textAnchor="middle"
                                fontSize={10}
                                fill="#475569"
                              >
                                {pt.minutes}
                              </text>
                            )}
                            {showLabel && (
                              <text
                                x={x + barWidth / 2}
                                y={svgHeight - 8}
                                textAnchor="middle"
                                fontSize={10}
                                fill="#64748b"
                              >
                                {shortDate}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>

                {/* Right Column: Domain Minutes Distribution & Papers Summary */}
                <div className="space-y-4 lg:col-span-5">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                    <h3 className="mb-2.5 text-xs font-semibold text-slate-700">
                      按领域时长分布
                    </h3>
                    {domainAnalytics.length === 0 ? (
                      <p className="text-xs text-slate-500">暂无领域统计数据</p>
                    ) : (
                      <div className="space-y-2">
                        {domainAnalytics.map((item) => {
                          const widthPct =
                            item.minutes > 0
                              ? Math.max(4, Math.round((item.minutes / maxDomainMinutes) * 100))
                              : 0;
                          return (
                            <button
                              key={item.domain_id}
                              type="button"
                              onClick={() =>
                                onNavigate('tree', { domain: item.domain_id })
                              }
                              className="block w-full rounded-lg text-left hover:bg-white/80"
                            >
                              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                                <span className="truncate font-medium text-slate-700">
                                  {item.domain_name}
                                </span>
                                <span className="shrink-0 tabular-nums text-slate-500">
                                  {item.minutes}m
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className="h-full rounded-full bg-indigo-500"
                                  style={{ width: `${widthPct}%` }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Papers Reading Status Summary Card */}
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
                        <BookMarked className="h-4 w-4 text-indigo-600" />
                        科研文献阅读状态（{papersSummary.total}）
                      </h3>
                      <button
                        type="button"
                        onClick={() => onNavigate('papers')}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        文献库
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-inset ring-slate-200">
                        <p className="font-bold tabular-nums text-slate-700">
                          {papersSummary.unread}
                        </p>
                        <p className="text-[11px] text-slate-500">未读</p>
                      </div>
                      <div className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-inset ring-sky-200">
                        <p className="font-bold tabular-nums text-sky-700">
                          {papersSummary.reading}
                        </p>
                        <p className="text-[11px] text-slate-500">在读</p>
                      </div>
                      <div className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-inset ring-emerald-200">
                        <p className="font-bold tabular-nums text-emerald-700">
                          {papersSummary.read}
                        </p>
                        <p className="text-[11px] text-slate-500">已读</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Dual Progress Card: Core vs Total */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">知识树掌握进度</h2>
              <button
                type="button"
                onClick={() => onNavigate('tree')}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold text-sky-700 hover:bg-sky-50"
              >
                <Network className="h-4 w-4" />
                打开科研知识树
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Core progress bar */}
              <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-rose-900">
                    核心必学进度（推荐优先）
                  </span>
                  <span className="font-bold tabular-nums text-rose-700">
                    {overview.tree_summary.core_mastered_nodes} /{' '}
                    {overview.tree_summary.core_nodes} ({corePct}%)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="核心必学进度"
                  aria-valuenow={corePct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-rose-100"
                >
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all"
                    style={{ width: `${corePct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-rose-800/80">
                  核心预计总时长：{formatMinutes(overview.tree_summary.core_estimated_minutes)}
                </p>
              </div>

              {/* Total progress bar */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-900">
                    全部知识树进度（含建议与进阶）
                  </span>
                  <span className="font-bold tabular-nums text-slate-700">
                    {overview.tree_summary.mastered_nodes} /{' '}
                    {overview.tree_summary.total_nodes} ({totalPct}%)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="全部知识树进度"
                  aria-valuenow={totalPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${totalPct}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                  <span>学习中 {overview.tree_summary.in_progress_nodes}</span>
                  <span>需复习 {overview.tree_summary.review_needed_nodes}</span>
                  <span>未开始 {overview.tree_summary.not_started_nodes}</span>
                  <span>
                    总预计 {formatMinutes(overview.tree_summary.total_estimated_minutes)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Per-domain Progress Cards */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">按领域学习进度</h2>
              <span className="text-xs text-slate-500">点击卡片跳转至对应领域知识树</span>
            </div>

            {overview.by_domain.length === 0 ? (
              <EmptyState
                title="暂无知识领域数据"
                description="可前往「数据管理」导入知识树或恢复默认 BCI/EEG 初始模板。"
                action={
                  <button
                    type="button"
                    onClick={() => onNavigate('data')}
                    className="min-h-[44px] rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
                  >
                    前往数据管理
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {overview.by_domain.map((domain) => {
                  const pct = calcPercent(domain.mastered_nodes, domain.total_nodes);
                  const dCorePct = calcPercent(
                    domain.core_mastered_nodes,
                    domain.core_nodes,
                  );
                  return (
                    <button
                      key={domain.domain_id}
                      type="button"
                      onClick={() =>
                        onNavigate('tree', { domain: domain.domain_id })
                      }
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:border-sky-300 hover:shadow-md"
                    >
                      <div>
                        <h3 className="text-sm font-bold leading-snug text-slate-900">
                          {domain.domain_name}
                        </h3>
                        <p className="mt-1.5 text-xs text-slate-500">
                          核心 {domain.core_mastered_nodes}/{domain.core_nodes}（{dCorePct}
                          %） · 总 {domain.mastered_nodes}/{domain.total_nodes}
                        </p>
                      </div>

                      <div className="mt-3 space-y-2">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-sky-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>已投入 {formatMinutes(domain.logged_minutes)}</span>
                          <span className="font-semibold text-sky-700">{pct}%</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Tasks Preview */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">今日任务清单</h2>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold text-sky-700 hover:bg-sky-50"
              >
                管理全部任务
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todayTasks.length === 0 ? (
              <EmptyState
                title="今天还没有安排学习任务"
                description="任务可自由创建，也可关联到具体知识节点，轻装推进即可。"
                action={
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="min-h-[44px] rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
                  >
                    去创建今日任务
                  </button>
                }
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {todayTasks.slice(0, 6).map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {task.node_title ? `关联节点：${task.node_title} · ` : '自由任务 · '}
                        计划 {task.planned_minutes}m / 实际 {task.actual_minutes}m
                      </p>
                    </div>
                    <TaskStatusBadge status={task.status} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}

      <StudyLogFormModal
        open={logModalOpen}
        nodes={allNodes}
        tasks={todayTasks}
        defaultDate={today}
        onClose={() => setLogModalOpen(false)}
        onSaved={() => {
          loadData();
          loadAnalytics(analyticsDays);
          onRefreshHealth?.();
        }}
      />
    </div>
  );
}
