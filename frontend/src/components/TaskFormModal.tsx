import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { createTask, formatApiError, updateTask } from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  DailyTask,
  KnowledgeNode,
  TaskStatus,
  UpdateTaskPayload,
  UpdateTaskResponse,
} from '../api/types';
import { TASK_STATUS_META, TASK_STATUS_ORDER } from '../constants/labels';
import { getTodayDateString } from '../utils/format';
import { ErrorBanner } from './StatusBadges';

interface TaskFormModalProps {
  open: boolean;
  nodes: KnowledgeNode[];
  defaultDate?: string;
  defaultNodeId?: string | null;
  editingTask?: DailyTask | null;
  onClose: () => void;
  onSaved: (task: DailyTask | UpdateTaskResponse, isEdit: boolean) => void;
}

export function TaskFormModal({
  open,
  nodes,
  defaultDate,
  defaultNodeId = null,
  editingTask = null,
  onClose,
  onSaved,
}: TaskFormModalProps) {
  const isEdit = Boolean(editingTask);

  const [title, setTitle] = useState('');
  const [taskDate, setTaskDate] = useState(defaultDate || getTodayDateString());
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [nodeId, setNodeId] = useState('');
  const [plannedMinutes, setPlannedMinutes] = useState('45');
  const [actualMinutes, setActualMinutes] = useState('0');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormattedApiError | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTask) {
      setTitle(editingTask.title);
      setTaskDate(editingTask.task_date);
      setStatus(editingTask.status);
      setNodeId(editingTask.node_id ?? '');
      setPlannedMinutes(String(editingTask.planned_minutes));
      setActualMinutes(String(editingTask.actual_minutes));
      setNote(editingTask.note ?? '');
    } else {
      setTitle('');
      setTaskDate(defaultDate || getTodayDateString());
      setStatus('todo');
      setNodeId(defaultNodeId ?? '');
      setPlannedMinutes('45');
      setActualMinutes('0');
      setNote('');
    }
  }, [open, editingTask, defaultDate, defaultNodeId]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === nodeId) ?? null,
    [nodes, nodeId],
  );

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError({ message: '请填写任务标题' });
      return;
    }
    const trimmedPlanned = plannedMinutes.trim();
    const planned = trimmedPlanned === '' ? 0 : Number(trimmedPlanned);
    if (!Number.isInteger(planned) || planned < 0) {
      setError({ message: '计划时长必须为不小于 0 的整数（分钟）' });
      return;
    }

    const trimmedActual = actualMinutes.trim();
    const actual = trimmedActual === '' ? 0 : Number(trimmedActual);
    if (isEdit && (!Number.isInteger(actual) || actual < 0)) {
      setError({ message: '实际时长必须为不小于 0 的整数（分钟）' });
      return;
    }

    const nextTitle = title.trim();
    const nextNodeId = nodeId || null;
    const nextNote = note.trim();

    if (isEdit && editingTask) {
      const patch: UpdateTaskPayload = {};

      if (nextTitle !== editingTask.title) patch.title = nextTitle;
      if (taskDate !== editingTask.task_date) patch.task_date = taskDate;
      if (status !== editingTask.status) patch.status = status;
      if (nextNodeId !== (editingTask.node_id ?? null)) {
        patch.node_id = nextNodeId;
      }
      if (planned !== editingTask.planned_minutes) patch.planned_minutes = planned;
      if (actual !== editingTask.actual_minutes) patch.actual_minutes = actual;
      if (nextNote !== (editingTask.note ?? '').trim()) patch.note = nextNote;

      if (Object.keys(patch).length === 0) {
        onClose();
        return;
      }

      setSubmitting(true);
      try {
        const res = await updateTask(editingTask.id, patch);
        onSaved(res, true);
        onClose();
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await createTask({
        title: nextTitle,
        task_date: taskDate,
        status,
        node_id: nextNodeId,
        planned_minutes: planned,
        note: nextNote,
      });
      onSaved(res, false);
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 !m-0 flex items-center justify-center p-3 sm:p-5">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? '编辑任务' : '新建每日任务'}
        className="relative z-10 w-full max-w-2xl max-h-full overflow-y-auto winter-scroll rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            {isEdit ? '编辑任务' : '新建每日任务'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭任务弹窗"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-4 text-sm">
          {error && <ErrorBanner error={error} />}

          <div>
            <label
              htmlFor="task-title"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              任务标题 *
            </label>
            <input
              id="task-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：看完 FFT 直觉视频并写下 3 句话总结"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-date"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                日期 *
              </label>
              <input
                id="task-date"
                type="date"
                required
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="task-status"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                状态
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {TASK_STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="task-node-id"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              关联知识节点（可选）
            </label>
            <select
              id="task-node-id"
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">不关联节点（自由任务）</option>
              {nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.title}
                </option>
              ))}
            </select>
            {selectedNode && selectedNode.unmet_prerequisites.length > 0 && (
              <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  该节点有 {selectedNode.unmet_prerequisites.length} 个未掌握前置（
                  {selectedNode.unmet_prerequisites.map((p) => p.title).join('、')}
                  ）。仍可直接创建任务，遇到卡壳时可回看。
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-planned-minutes"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                计划时长（分钟）
              </label>
              <input
                id="task-planned-minutes"
                type="number"
                min={0}
                value={plannedMinutes}
                onChange={(e) => setPlannedMinutes(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            {isEdit && (
              <div>
                <label
                  htmlFor="task-actual-minutes"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  实际时长（分钟）
                </label>
                <input
                  id="task-actual-minutes"
                  type="number"
                  min={0}
                  value={actualMinutes}
                  onChange={(e) => setActualMinutes(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="task-note"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              备注
            </label>
            <textarea
              id="task-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="可记录资料链接、问题或今日重点"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
            >
              {submitting ? '保存中…' : isEdit ? '保存任务' : '创建任务'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
