import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  Clock3,
  Flame,
  Network,
  Plus,
  RefreshCw,
  Target,
} from 'lucide-react';
import {
  formatApiError,
  getProgressOverview,
  getTasks,
  getTree,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type { DailyTask, KnowledgeNode, ProgressOverview } from '../api/types';
import type { AppRoute } from '../components/Layout';
import {
  EmptyState,
  ErrorBanner,
  LoadingCard,
  TaskStatusBadge,
} from '../components/StatusBadges';
import { StudyLogFormModal } from '../components/StudyLogFormModal';
import { calcPercent, formatMinutes, getTodayDateString } from '../utils/format';

interface DashboardPageProps {
  onNavigate: (route: AppRoute, params?: Record<string, string | undefined>) => void;
  onRefreshHealth?: () => void;
}

export function DashboardPage({ onNavigate, onRefreshHealth }: DashboardPageProps) {
  const today = getTodayDateString();
  const [overview, setOverview] = useState<ProgressOverview | null>(null);
  const [todayTasks, setTodayTasks] = useState<DailyTask[]>([]);
  const [allNodes, setAllNodes] = useState<KnowledgeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FormattedApiError | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, taskRes, treeRes] = await Promise.all([
        getProgressOverview(today),
        getTasks({ task_date: today }),
        getTree(),
      ]);
      setOverview(ov);
      setTodayTasks(taskRes.items);
      setAllNodes(treeRes.nodes);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
            onClick={loadData}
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
                <span>累计学习与活跃天数</span>
                <Flame className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-2.5 text-3xl font-bold tabular-nums text-slate-900">
                {overview.active_study_days}
                <span className="ml-1 text-sm font-normal text-slate-500">天</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                累计 {formatMinutes(overview.total_logged_minutes)}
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
          onRefreshHealth?.();
        }}
      />
    </div>
  );
}
