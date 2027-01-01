import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { createStudyLog, formatApiError } from '../api/client';
import type { FormattedApiError } from '../api/client';
import type { DailyTask, KnowledgeNode, StudyLog } from '../api/types';
import { getTodayDateString } from '../utils/format';
import { ErrorBanner } from './StatusBadges';

interface StudyLogFormModalProps {
  open: boolean;
  nodes: KnowledgeNode[];
  tasks: DailyTask[];
  defaultDate?: string;
  defaultNodeId?: string | null;
  defaultTaskId?: string | null;
  onClose: () => void;
  onSaved: (log: StudyLog) => void;
}

const PRESET_MINUTES = [15, 30, 45, 60, 90];

export function StudyLogFormModal({
  open,
  nodes,
  tasks,
  defaultDate,
  defaultNodeId = null,
  defaultTaskId = null,
  onClose,
  onSaved,
}: StudyLogFormModalProps) {
  const [studyDate, setStudyDate] = useState(defaultDate || getTodayDateString());
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [nodeId, setNodeId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<FormattedApiError | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    submittingRef.current = false;
    setSubmitting(false);
    setStudyDate(defaultDate || getTodayDateString());
    setDurationMinutes('45');
    setNodeId(defaultNodeId ?? '');
    setTaskId(defaultTaskId ?? '');
    setSummary('');
  }, [open, defaultDate, defaultNodeId, defaultTaskId]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);

    const duration = Number(durationMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      setError({ message: '学习时长必须为 1–1440 之间的整数（分钟）' });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const log = await createStudyLog({
        study_date: studyDate,
        duration_minutes: duration,
        node_id: nodeId || null,
        task_id: taskId || null,
        summary: summary.trim(),
      });
      onSaved(log);
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      submittingRef.current = false;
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
        aria-label="记录学习时长"
        className="relative z-10 w-full max-w-2xl max-h-full overflow-y-auto winter-scroll rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">记录学习时长</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭学习记录弹窗"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-4 text-sm">
          {error && <ErrorBanner error={error} />}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                学习日期 *
              </label>
              <input
                type="date"
                required
                value={studyDate}
                onChange={(e) => setStudyDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                时长（1–1440 分钟）*
              </label>
              <input
                type="number"
                required
                min={1}
                max={1440}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESET_MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDurationMinutes(String(m))}
                className={`min-h-[38px] rounded-xl border px-3 text-xs font-medium ${
                  Number(durationMinutes) === m
                    ? 'border-sky-600 bg-sky-50 text-sky-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {m} 分钟
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                关联知识节点（可选）
              </label>
              <select
                value={nodeId}
                onChange={(e) => setNodeId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">不关联节点</option>
                {nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                关联任务（可选，保存后自动累加任务实际时长）
              </label>
              <select
                value={taskId}
                onChange={(e) => {
                  const nextTaskId = e.target.value;
                  setTaskId(nextTaskId);
                  if (nextTaskId && !nodeId) {
                    const found = tasks.find((t) => t.id === nextTaskId);
                    if (found?.node_id) {
                      setNodeId(found.node_id);
                    }
                  }
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">不关联任务</option>
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.task_date} · {task.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              学习摘要（可选）
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="简短记录理解了什么、卡在哪里"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <p className="text-[11px] text-slate-500">
            提示：记录学习时长不会自动将关联节点标为「已掌握」。
          </p>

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
              {submitting ? '保存中…' : '保存记录'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
