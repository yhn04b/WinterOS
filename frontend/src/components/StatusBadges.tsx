import type { ReactNode } from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import type {
  FocusStatus,
  GoalStatus,
  MasteryStatus,
  Priority,
  ReadingStatus,
  TaskStatus,
} from '../api/types';
import type { FormattedApiError } from '../api/client';
import {
  FOCUS_STATUS_META,
  GOAL_STATUS_META,
  MASTERY_META,
  PRIORITY_META,
  READING_STATUS_META,
  TASK_STATUS_META,
} from '../constants/labels';

export function PriorityBadge({ priority }: { priority: Priority }) {
  const meta = PRIORITY_META[priority] ?? PRIORITY_META.recommended;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function MasteryBadge({ status }: { status: MasteryStatus }) {
  const meta = MASTERY_META[status] ?? MASTERY_META.not_started;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const meta = TASK_STATUS_META[status] ?? TASK_STATUS_META.todo;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function ReadingStatusBadge({ status }: { status: ReadingStatus }) {
  const meta = READING_STATUS_META[status] ?? READING_STATUS_META.unread;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function GoalStatusBadge({ status }: { status: GoalStatus }) {
  const meta = GOAL_STATUS_META[status] ?? GOAL_STATUS_META.active;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function FocusStatusBadge({ status }: { status: FocusStatus }) {
  const meta = FOCUS_STATUS_META[status] ?? FOCUS_STATUS_META.running;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

interface ErrorBannerProps {
  context?: string;
  error: FormattedApiError | string;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorBanner({
  context,
  error,
  onRetry,
  onDismiss,
  className = '',
}: ErrorBannerProps) {
  const parsed: FormattedApiError =
    typeof error === 'string' ? { message: error } : error;

  const cyclePath =
    parsed.details && Array.isArray(parsed.details.cycle_path)
      ? parsed.details.cycle_path.map(String)
      : null;

  return (
    <div
      role="alert"
      className={`rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {context && <strong>{context}</strong>}
            <span className="font-medium text-rose-900">{parsed.message}</span>
            {parsed.code && (
              <code className="rounded bg-rose-100 px-1.5 py-0.5 text-xs font-mono text-rose-700">
                {parsed.code}
              </code>
            )}
          </div>
          {cyclePath && cyclePath.length > 0 && (
            <p className="text-xs text-rose-700">
              检测到环路径：
              <span className="font-mono">{cyclePath.join(' → ')}</span>
            </p>
          )}
          {parsed.details &&
            Object.keys(parsed.details).filter((k) => k !== 'cycle_path').length >
              0 && (
              <pre className="mt-1 overflow-x-auto rounded-lg bg-white/70 p-2 text-xs text-rose-800">
                {JSON.stringify(
                  Object.fromEntries(
                    Object.entries(parsed.details).filter(
                      ([k]) => k !== 'cycle_path',
                    ),
                  ),
                  null,
                  2,
                )}
              </pre>
            )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              重试
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[36px] rounded-lg px-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              关闭
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-slate-500">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingCard({ text = '正在加载数据…' }: { text?: string }) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-10 text-sm text-slate-500">
      <div className="mb-3 h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-sky-600" />
      <span>{text}</span>
    </div>
  );
}
