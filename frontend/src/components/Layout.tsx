import type { ReactNode } from 'react';
import {
  Activity,
  BookMarked,
  BookOpenCheck,
  CalendarCheck2,
  Clock3,
  Database,
  LayoutDashboard,
  Network,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import type { HealthResponse } from '../api/types';

export type AppRoute =
  | 'dashboard'
  | 'tree'
  | 'papers'
  | 'focus'
  | 'plan'
  | 'tasks'
  | 'logs'
  | 'data';

interface NavItem {
  id: AppRoute;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: '今日总览', shortLabel: '总览', icon: LayoutDashboard },
  { id: 'tree', label: '科研知识树', shortLabel: '知识树', icon: Network },
  { id: 'papers', label: '科研文献', shortLabel: '文献', icon: BookMarked },
  { id: 'focus', label: '专注计时', shortLabel: '专注', icon: Timer },
  { id: 'plan', label: '计划与复盘', shortLabel: '计划', icon: Target },
  { id: 'tasks', label: '每日任务', shortLabel: '任务', icon: CalendarCheck2 },
  { id: 'logs', label: '学习记录', shortLabel: '记录', icon: Clock3 },
  { id: 'data', label: '数据管理', shortLabel: '数据', icon: Database },
];

interface LayoutProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, params?: Record<string, string | undefined>) => void;
  health: HealthResponse | null;
  healthError: boolean;
  children: ReactNode;
}

export function Layout({
  currentRoute,
  onNavigate,
  health,
  healthError,
  children,
}: LayoutProps) {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50 text-slate-900 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900">
              Winter OS
            </h1>
            <p className="truncate text-xs text-slate-500">BCI/EEG 科研学习工作台</p>
          </div>
        </div>

        <nav aria-label="主导航" className="flex-1 space-y-1.5 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    active ? 'text-sky-600' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 px-4 py-4">
          <div className="rounded-xl bg-slate-50 px-3.5 py-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <Activity
                  className={`h-3.5 w-3.5 ${
                    healthError
                      ? 'text-rose-500'
                      : health
                        ? 'text-emerald-500'
                        : 'text-slate-400'
                  }`}
                />
                服务状态
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  healthError
                    ? 'bg-rose-100 text-rose-700'
                    : health
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                }`}
              >
                {healthError ? '离线' : health ? '在线' : '连接中'}
              </span>
            </div>
            {health && (
              <div className="mt-2 space-y-0.5 text-[11px] text-slate-500">
                <p>
                  API v{health.api_version} · Schema v{health.db_schema_version}
                </p>
                <p>
                  {health.node_count} 个节点 · {health.task_count} 条任务
                </p>
              </div>
            )}
          </div>
          <p className="mt-3 flex items-center gap-1.5 px-1 text-[11px] text-slate-400">
            <BookOpenCheck className="h-3.5 w-3.5 shrink-0" />
            <span>任务完成 ≠ 自动掌握</span>
          </p>
        </div>
      </aside>

      {/* Tablet / iPad Top Header + Touch Nav */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900">
                  Winter OS
                </div>
                <div className="truncate text-[11px] text-slate-500">
                  BCI/EEG 科研学习工作台
                </div>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                healthError
                  ? 'bg-rose-100 text-rose-700'
                  : health
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-200 text-slate-600'
              }`}
            >
              {healthError ? '后端离线' : health ? `v${health.api_version} 在线` : '连接中'}
            </span>
          </div>

          <nav
            aria-label="移动端主导航"
            className="grid grid-cols-4 gap-1 border-t border-slate-100 px-2 py-1.5"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-sky-50 text-sky-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-sky-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
