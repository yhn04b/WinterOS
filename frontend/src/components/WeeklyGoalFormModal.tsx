import { getWeekStartDateString, LAST_GOAL_WEEK } from '../utils/format';
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { createWeeklyGoal, formatApiError, updateWeeklyGoal } from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  GoalStatus,
  KnowledgeNode,
  UpdateWeeklyGoalPayload,
  WeeklyGoal,
} from '../api/types';
import { GOAL_STATUS_META, GOAL_STATUS_ORDER } from '../constants/labels';
import { ErrorBanner } from './StatusBadges';

interface WeeklyGoalFormModalProps {
  open: boolean;
  nodes: KnowledgeNode[];
  defaultWeekStart: string;
  editingGoal?: WeeklyGoal | null;
  onClose: () => void;
  onSaved: (goal: WeeklyGoal, isEdit: boolean) => void;
}

interface InitialGoalSnapshot {
  weekStart: string;
  title: string;
  targetMinutes: number;
  nodeId: string;
  status: GoalStatus;
  note: string;
}

export function WeeklyGoalFormModal({
  open,
  nodes,
  defaultWeekStart,
  editingGoal = null,
  onClose,
  onSaved,
}: WeeklyGoalFormModalProps) {
  const isEdit = Boolean(editingGoal);

  const [weekStart, setWeekStart] = useState(defaultWeekStart);
  const [title, setTitle] = useState('');
  const [targetMinutes, setTargetMinutes] = useState('180');
  const [nodeId, setNodeId] = useState('');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormattedApiError | null>(null);

  const initialRef = useRef<InitialGoalSnapshot>({
    weekStart: defaultWeekStart,
    title: '',
    targetMinutes: 180,
    nodeId: '',
    status: 'active',
    note: '',
  });
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingGoal) {
      const snap: InitialGoalSnapshot = {
        weekStart: editingGoal.week_start,
        title: editingGoal.title,
        targetMinutes: editingGoal.target_minutes,
        nodeId: editingGoal.node_id ?? '',
        status: editingGoal.status,
        note: editingGoal.note ?? '',
      };
      initialRef.current = snap;
      setWeekStart(snap.weekStart);
      setTitle(snap.title);
      setTargetMinutes(String(snap.targetMinutes));
      setNodeId(snap.nodeId);
      setStatus(snap.status);
      setNote(snap.note);
    } else {
      const snap: InitialGoalSnapshot = {
        weekStart: defaultWeekStart,
        title: '',
        targetMinutes: 180,
        nodeId: '',
        status: 'active',
        note: '',
      };
      initialRef.current = snap;
      setWeekStart(snap.weekStart);
      setTitle('');
      setTargetMinutes('180');
      setNodeId('');
      setStatus('active');
      setNote('');
    }
  }, [open, editingGoal, defaultWeekStart]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);

    if (!weekStart || weekStart > LAST_GOAL_WEEK) {
      setError({ message: '请选择起始周一不晚于 9999-12-20 的完整周' });
      return;
    }

    const nextTitle = title.trim();
    if (!nextTitle) {
      setError({ message: '请填写每周目标标题' });
      return;
    }

    const trimmedMinutes = targetMinutes.trim();
    const parsedMinutes = trimmedMinutes === '' ? 0 : Number(trimmedMinutes);
    if (!Number.isInteger(parsedMinutes) || parsedMinutes < 0) {
      setError({ message: '目标时长须为不小于 0 的整数（分钟）' });
      return;
    }

    const nextNodeId = nodeId || null;
    const nextNote = note.trim();

    if (isEdit && editingGoal) {
      const init = initialRef.current;
      const patch: UpdateWeeklyGoalPayload = {};

      if (weekStart !== init.weekStart) patch.week_start = weekStart;
      if (nextTitle !== init.title) patch.title = nextTitle;
      if (parsedMinutes !== init.targetMinutes) patch.target_minutes = parsedMinutes;
      if (nextNodeId !== (init.nodeId || null)) patch.node_id = nextNodeId;
      if (status !== init.status) patch.status = status;
      if (nextNote !== init.note.trim()) patch.note = nextNote;

      if (Object.keys(patch).length === 0) {
        onClose();
        return;
      }

      submittingRef.current = true;
      setSubmitting(true);
      try {
        const saved = await updateWeeklyGoal(editingGoal.id, patch);
        onSaved(saved, true);
        onClose();
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const saved = await createWeeklyGoal({
        week_start: weekStart,
        title: nextTitle,
        target_minutes: parsedMinutes,
        node_id: nextNodeId,
        status,
        note: nextNote,
      });
      onSaved(saved, false);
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
        aria-label={isEdit ? '编辑每周目标' : '新增每周目标'}
        className="relative z-10 w-full max-w-2xl max-h-full overflow-y-auto winter-scroll rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            {isEdit ? '编辑每周目标' : '新增每周目标'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭目标弹窗"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-4 text-sm">
          {error && <ErrorBanner error={error} />}

          <div>
            <label
              htmlFor="goal-title"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              目标标题 *
            </label>
            <input
              id="goal-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：看懂时域与频域并画出一次 FFT 幅值谱"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="goal-week-start"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                所在周起始日期（周一）*
              </label>
              <input
                id="goal-week-start"
                type="date"
                required
                value={weekStart}
                max={LAST_GOAL_WEEK}
                onChange={(e) => {
                  const date = e.target.value;
                  setWeekStart(date ? getWeekStartDateString(date) : '');
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="goal-target-minutes"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                目标时长（分钟）
              </label>
              <input
                id="goal-target-minutes"
                type="number"
                min={0}
                step={1}
                value={targetMinutes}
                onChange={(e) => setTargetMinutes(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="goal-node-id"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                关联知识节点（可选）
              </label>
              <select
                id="goal-node-id"
                value={nodeId}
                onChange={(e) => setNodeId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">不绑定（统计本周全站时长）</option>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="goal-status"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                状态
              </label>
              <select
                id="goal-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as GoalStatus)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {GOAL_STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {GOAL_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-note"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              补充说明（可选）
            </label>
            <textarea
              id="goal-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="拆解验收标准或预计安排在周几推进…"
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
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
              {submitting ? '保存中…' : isEdit ? '保存目标' : '创建目标'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
