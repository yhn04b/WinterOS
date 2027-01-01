import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Columns2,
  Compass,
  Cpu,
  ExternalLink,
  Eye,
  FileText,
  HelpCircle,
  Layers,
  NotebookPen,
  Pencil,
  Save,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  deleteNode,
  formatApiError,
  getNodeDetail,
  updateNode,
  updateNodeNote,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  Domain,
  KnowledgeNode,
  KnowledgeNodeDetail,
  MasteryStatus,
} from '../api/types';
import {
  MASTERY_META,
  MASTERY_ORDER,
  MASTERY_SOURCE_LABELS,
  RESOURCE_TYPE_LABELS,
} from '../constants/labels';
import { formatIsoDateTime, formatMinutes } from '../utils/format';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  ErrorBanner,
  LoadingCard,
  MasteryBadge,
  PriorityBadge,
  ReadingStatusBadge,
  TaskStatusBadge,
} from './StatusBadges';

interface NodeDetailDrawerProps {
  nodeId: string | null;
  domains: Domain[];
  allNodes: KnowledgeNode[];
  refreshKey?: number;
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
  onNodeUpdated: () => void;
  onNodeDeleted: (deletedId: string) => void;
  onEditNode: (node: KnowledgeNodeDetail) => void;
  onCreateTaskForNode: (node: KnowledgeNodeDetail) => void;
  onLogStudyForNode: (node: KnowledgeNodeDetail) => void;
  onOpenPaper?: (paperId: string) => void;
  onNavigateToPapers?: () => void;
}

type NoteViewMode = 'edit' | 'preview' | 'split';

type NoteSaveStatus = 'idle' | 'saved' | 'error';

export function NodeDetailDrawer({
  nodeId,
  domains,
  allNodes,
  refreshKey = 0,
  onClose,
  onSelectNode,
  onNodeUpdated,
  onNodeDeleted,
  onEditNode,
  onCreateTaskForNode,
  onLogStudyForNode,
  onOpenPaper,
  onNavigateToPapers,
}: NodeDetailDrawerProps) {
  const [detail, setDetail] = useState<KnowledgeNodeDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<FormattedApiError | null>(null);
  const [updatingMastery, setUpdatingMastery] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Markdown + LaTeX note state (isolated per drawer session)
  const [noteDraft, setNoteDraft] = useState('');
  const [savedNoteMd, setSavedNoteMd] = useState('');
  const [noteUpdatedAt, setNoteUpdatedAt] = useState<string | null>(null);
  const [noteViewMode, setNoteViewMode] = useState<NoteViewMode>('edit');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSaveStatus, setNoteSaveStatus] = useState<NoteSaveStatus>('idle');
  const [noteError, setNoteError] = useState<FormattedApiError | null>(null);
  const [pendingLeaveAction, setPendingLeaveAction] = useState<(() => void) | null>(
    null,
  );

  const [retryTick, setRetryTick] = useState(0);
  const activeNodeIdRef = useRef<string | null>(null);
  const sessionRef = useRef(0);
  const noteInitializedSessionRef = useRef(-1);
  const noteDraftRef = useRef('');
  const savedNoteMdRef = useRef('');
  noteDraftRef.current = noteDraft;
  savedNoteMdRef.current = savedNoteMd;

  // Reopening the same node starts a new session, even if a write is still pending.
  useLayoutEffect(() => {
    activeNodeIdRef.current = nodeId;
    sessionRef.current++;
    setDetail(null);
    setUpdatingMastery(false);
    setDeleting(false);
    setError(null);
    setWarning(null);
    setConfirmDelete(false);
    setNoteDraft('');
    setSavedNoteMd('');
    setNoteUpdatedAt(null);
    setNoteViewMode('edit');
    setNoteSaving(false);
    setNoteSaveStatus('idle');
    setNoteError(null);
    setPendingLeaveAction(null);
    return () => {
      activeNodeIdRef.current = null;
    };
  }, [nodeId]);

  useEffect(() => {
    if (!nodeId) return;
    let cancelled = false;
    const session = sessionRef.current;
    const current = () => !cancelled && activeNodeIdRef.current === nodeId && sessionRef.current === session;
    setLoading(true);
    setError(null);
    setWarning(null);
    setConfirmDelete(false);

    getNodeDetail(nodeId)
      .then((res) => {
        if (current()) {
          const incomingNote = res.note_md ?? '';
          const incomingUpdatedAt = res.note_updated_at ?? null;
          setDetail(res);
          const isInitialForSession = noteInitializedSessionRef.current !== session;
          if (isInitialForSession) {
            noteInitializedSessionRef.current = session;
            setNoteDraft(incomingNote);
            setSavedNoteMd(incomingNote);
            setNoteUpdatedAt(incomingUpdatedAt);
            setNoteViewMode(incomingNote.trim() ? 'preview' : 'edit');
          } else {
            const hasLocalUnsaved = noteDraftRef.current !== savedNoteMdRef.current;
            if (!hasLocalUnsaved) {
              setNoteDraft(incomingNote);
              setSavedNoteMd(incomingNote);
              setNoteUpdatedAt(incomingUpdatedAt);
            }
          }
        }
      })
      .catch((err) => {
        if (current()) {
          setError(formatApiError(err));
        }
      })
      .finally(() => {
        if (current()) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [nodeId, refreshKey, retryTick]);

  const isNoteDirty = Boolean(detail && noteDraft !== savedNoteMd);

  useEffect(() => {
    if (!nodeId || !isNoteDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [nodeId, isNoteDirty]);

  if (!nodeId) return null;

  const domainName =
    domains.find((d) => d.id === detail?.domain_id)?.name ?? detail?.domain_id ?? '';
  const nodeLookup = new Map(allNodes.map((n) => [n.id, n]));
  const linkedPapers = detail?.linked_papers ?? [];

  const captureSession = (targetId: string) => {
    const session = sessionRef.current;
    return () => activeNodeIdRef.current === targetId && sessionRef.current === session;
  };

  const requestLeave = (action: () => void) => {
    if (isNoteDirty) {
      setPendingLeaveAction(() => action);
      return;
    }
    action();
  };

  const handleSaveNote = async () => {
    if (!detail || noteSaving) return;
    const targetId = detail.id;
    const current = captureSession(targetId);
    const submittedContent = noteDraft;
    setNoteSaving(true);
    setNoteError(null);
    setNoteSaveStatus('idle');
    try {
      const updated = await updateNodeNote(targetId, submittedContent);
      if (current()) {
        setSavedNoteMd(updated.content_md);
        setNoteUpdatedAt(updated.updated_at);
        setDetail((prev) =>
          prev?.id === targetId
            ? {
                ...prev,
                note_md: updated.content_md,
                note_updated_at: updated.updated_at,
              }
            : prev,
        );
        if (noteDraftRef.current === submittedContent) {
          setNoteDraft(updated.content_md);
          setNoteSaveStatus('saved');
          setPendingLeaveAction(null);
        }
      }
    } catch (err) {
      if (current()) {
        setNoteError(formatApiError(err));
        setNoteSaveStatus('error');
      }
    } finally {
      if (current()) setNoteSaving(false);
    }
  };

  const handleMasteryChange = async (status: MasteryStatus) => {
    if (!detail || updatingMastery) return;
    const targetId = detail.id;
    const current = captureSession(targetId);
    setUpdatingMastery(true);
    setError(null);
    try {
      const updated = await updateNode(targetId, { mastery_status: status });
      if (current()) {
        setDetail((prev) => (prev?.id === targetId ? { ...prev, ...updated } : prev));
        setWarning(updated.warning ?? null);
      }
      onNodeUpdated();
    } catch (err) {
      if (current()) setError(formatApiError(err));
    } finally {
      if (current()) setUpdatingMastery(false);
    }
  };

  const handleDelete = async () => {
    if (!detail || deleting) return;
    const targetId = detail.id;
    const current = captureSession(targetId);
    setDeleting(true);
    setError(null);
    try {
      await deleteNode(targetId);
      onNodeDeleted(targetId);
    } catch (err) {
      if (current()) setError(formatApiError(err));
    } finally {
      if (current()) setDeleting(false);
    }
  };

  const retryLoad = () => setRetryTick((tick) => tick + 1);

  return (
    <div className="fixed inset-0 z-40 !m-0 flex items-center justify-center p-2 sm:p-5">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={() => requestLeave(onClose)}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="知识节点详情"
        className="relative z-10 flex h-full w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl md:h-[88dvh] md:w-[92vw] lg:h-[72dvh] lg:w-[68vw]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 flex-1">
            {detail ? (
              <>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    {domainName}
                  </span>
                  <PriorityBadge priority={detail.priority} />
                  <MasteryBadge status={detail.mastery_status} />
                </div>
                <h2 className="text-lg font-bold leading-snug text-slate-900">
                  {detail.title}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span>ID: <code className="font-mono">{detail.id}</code></span>
                  <span className="inline-flex items-center gap-1">
                    <Clock3 className="h-3.5 w-3.5" />
                    预计 {formatMinutes(detail.estimated_minutes)}
                  </span>
                  <span>已累计学习 {formatMinutes(detail.logged_minutes)}</span>
                </div>
              </>
            ) : (
              <h2 className="text-base font-bold text-slate-900">知识节点详情</h2>
            )}
          </div>
          <button
            type="button"
            onClick={() => requestLeave(onClose)}
            aria-label="关闭节点详情"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Unsaved Note Leave Confirmation */}
        {pendingLeaveAction && (
          <div
            role="alertdialog"
            aria-label="未保存笔记提醒"
            className="border-b border-amber-300 bg-amber-50 px-5 py-3 text-xs text-amber-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>当前笔记有未保存修改，确定离开吗？</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingLeaveAction(null)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-medium text-slate-700 hover:bg-slate-50"
                >
                  继续编辑
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingLeaveAction;
                    setPendingLeaveAction(null);
                    action();
                  }}
                  className="min-h-[44px] rounded-xl bg-amber-600 px-3 font-semibold text-white hover:bg-amber-700"
                >
                  放弃修改并离开
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="winter-scroll flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {error && <ErrorBanner error={error} onRetry={!detail ? retryLoad : undefined} />}

          {loading && !detail && <LoadingCard text="正在读取节点详情…" />}

          {detail && (
            <>
              {/* Non-blocking Unmet Prerequisites Reminder */}
              {detail.unmet_prerequisites.length > 0 && (
                <div
                  role="note"
                  className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-amber-900">
                        温和提醒：有 {detail.unmet_prerequisites.length} 个前置知识尚未掌握
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-amber-800">
                        不限制继续学习、创建任务或更新掌握状态；若学习时感到卡壳，可点击下方节点快速回看前置知识。
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {detail.unmet_prerequisites.map((prereq) => (
                          <button
                            key={prereq.id}
                            type="button"
                            onClick={() => requestLeave(() => onSelectNode(prereq.id))}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 shadow-sm hover:bg-amber-100"
                          >
                            <span>{prereq.title}</span>
                            <span className="text-amber-600">
                              （{MASTERY_META[prereq.mastery_status]?.label ?? prereq.mastery_status}）
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-amber-500" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Warning returned by backend PATCH */}
              {warning && (
                <div
                  role="status"
                  className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900"
                >
                  <span className="font-semibold">提示：</span>
                  {warning}
                </div>
              )}

              {/* Quick Action Buttons (NEVER disabled by unmet prerequisites) */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => onCreateTaskForNode(detail)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  <CalendarPlus className="h-4 w-4 shrink-0" />
                  <span>创建今日任务</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLogStudyForNode(detail)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Clock3 className="h-4 w-4 shrink-0 text-sky-600" />
                  <span>记录学习时长</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEditNode(detail)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-4 w-4 shrink-0 text-slate-500" />
                  <span>编辑节点</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete((v) => !v)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4 shrink-0" />
                  <span>删除节点</span>
                </button>
              </div>

              {confirmDelete && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
                  <p className="font-semibold">确认删除节点「{detail.title}」？</p>
                  <p className="mt-1 text-rose-800">
                    删除后仅移除节点与依赖边；历史每日任务与学习记录会保留（其关联节点将置为空）。
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting}
                      className="min-h-[40px] rounded-lg bg-rose-600 px-3.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                    >
                      {deleting ? '删除中…' : '确认删除'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3.5 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      取消
                    </button>
                  </div>
                </div>
              )}

              {/* Manual Mastery Status Switcher */}
              <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">掌握状态（手动维护）</h3>
                  <span className="text-xs text-slate-500">
                    来源：{MASTERY_SOURCE_LABELS[detail.mastery_source] ?? detail.mastery_source}
                    {detail.mastery_updated_at
                      ? ` · ${formatIsoDateTime(detail.mastery_updated_at)}`
                      : ''}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MASTERY_ORDER.map((status) => {
                    const meta = MASTERY_META[status];
                    const active = detail.mastery_status === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        disabled={updatingMastery}
                        onClick={() => handleMasteryChange(status)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition-all disabled:opacity-60 ${
                          active
                            ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  完成任务与累计学习时长不会自动改为「已掌握」，请对照下方掌握标准自行评估。
                </p>
              </section>

              {/* Teaching Fields 1-10 */}
              <section className="grid grid-cols-1 gap-3 [overflow-wrap:anywhere] md:grid-cols-2 [&>div]:min-w-0">
                <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <BookOpen className="h-4 w-4 text-sky-600" />
                    通俗概念介绍
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {detail.plain_intro}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <HelpCircle className="h-4 w-4 text-indigo-600" />
                    为什么需要学习
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {detail.why_learn}
                  </p>
                </div>

                <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-sky-900">
                    <Cpu className="h-4 w-4 text-sky-600" />
                    与 BCI/EEG 科研的具体联系
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-sky-950">
                    {detail.bci_connection}
                  </p>
                </div>

                <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Compass className="h-4 w-4 text-amber-600" />
                    前置知识与后续依赖
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-slate-500">
                        前置知识（{detail.prerequisite_ids.length}）
                      </p>
                      {detail.prerequisite_ids.length === 0 ? (
                        <p className="text-xs text-slate-500">无前置依赖，可直接入门学习。</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {detail.prerequisite_ids.map((pid) => {
                            const found = nodeLookup.get(pid);
                            const isUnmet = detail.unmet_prerequisites.some(
                              (u) => u.id === pid,
                            );
                            return (
                              <button
                                key={pid}
                                type="button"
                                onClick={() => requestLeave(() => onSelectNode(pid))}
                                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-medium ${
                                  isUnmet
                                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                }`}
                              >
                                <span>{found?.title ?? pid}</span>
                                <span className="opacity-75">
                                  · {isUnmet ? '未掌握' : '已掌握'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {detail.dependents && detail.dependents.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-slate-500">
                          后续解锁节点（{detail.dependents.length}）
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {detail.dependents.map((dep) => (
                            <button
                              key={dep.id}
                              type="button"
                              onClick={() => requestLeave(() => onSelectNode(dep.id))}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50"
                            >
                              <span>{dep.title}</span>
                              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Layers className="h-4 w-4 text-teal-600" />
                    建议学习内容
                  </h3>
                  {detail.learning_topics.length === 0 ? (
                    <p className="text-xs text-slate-500">暂未填写建议学习内容</p>
                  ) : (
                    <ul className="space-y-1.5 text-sm text-slate-700">
                      {detail.learning_topics.map((topic, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
                          <span>{topic}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ExternalLink className="h-4 w-4 text-sky-600" />
                    推荐学习资源
                  </h3>
                  {detail.recommended_resources.length === 0 ? (
                    <p className="text-xs text-slate-500">暂未填写推荐资源</p>
                  ) : (
                    <div className="space-y-2.5">
                      {detail.recommended_resources.map((res, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                              {RESOURCE_TYPE_LABELS[res.type] ?? res.type}
                            </span>
                            {res.url ? (
                              <a
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline"
                              >
                                {res.title}
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                              </a>
                            ) : (
                              <span className="font-medium text-slate-800">{res.title}</span>
                            )}
                          </div>
                          {res.note && (
                            <p className="mt-1 text-xs text-slate-600">{res.note}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    掌握标准（自测清单）
                  </h3>
                  {detail.mastery_criteria.length === 0 ? (
                    <p className="text-xs text-slate-500">暂未填写掌握标准</p>
                  ) : (
                    <ul className="space-y-2 text-sm text-emerald-950">
                      {detail.mastery_criteria.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Wrench className="h-4 w-4 text-orange-600" />
                    建议实践任务
                  </h3>
                  {detail.practice_tasks.length === 0 ? (
                    <p className="text-xs text-slate-500">暂未填写实践任务</p>
                  ) : (
                    <ol className="space-y-2 text-sm text-slate-700">
                      {detail.practice_tasks.map((task, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[11px] font-bold text-orange-700">
                            {i + 1}
                          </span>
                          <span>{task}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </section>

              {/* Markdown + LaTeX Node Note Section */}
              <section
                aria-label="学习笔记"
                className="rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <NotebookPen className="h-4 w-4 text-sky-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      学习笔记（Markdown + LaTeX）
                    </h3>
                  </div>

                  <div
                    role="group"
                    aria-label="笔记显示模式"
                    className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setNoteViewMode('edit')}
                      aria-pressed={noteViewMode === 'edit'}
                      className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        noteViewMode === 'edit'
                          ? 'bg-white text-sky-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => setNoteViewMode('preview')}
                      aria-pressed={noteViewMode === 'preview'}
                      className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        noteViewMode === 'preview'
                          ? 'bg-white text-sky-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      预览
                    </button>
                    <button
                      type="button"
                      onClick={() => setNoteViewMode('split')}
                      aria-pressed={noteViewMode === 'split'}
                      className={`hidden min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors sm:inline-flex ${
                        noteViewMode === 'split'
                          ? 'bg-white text-sky-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                      分栏
                    </button>
                  </div>
                </div>

                {noteError && (
                  <ErrorBanner
                    context="保存笔记失败"
                    error={noteError}
                    onDismiss={() => setNoteError(null)}
                    className="mb-3"
                  />
                )}

                <div
                  className={
                    noteViewMode === 'split'
                      ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
                      : 'space-y-3'
                  }
                >
                  {(noteViewMode === 'edit' || noteViewMode === 'split') && (
                    <div>
                      <label htmlFor="node-note-editor" className="sr-only">
                        节点学习笔记 Markdown 内容
                      </label>
                      <textarea
                        id="node-note-editor"
                        rows={noteViewMode === 'split' ? 10 : 7}
                        value={noteDraft}
                        onChange={(e) => {
                          setNoteDraft(e.target.value);
                          if (noteSaveStatus === 'saved') {
                            setNoteSaveStatus('idle');
                          }
                        }}
                        placeholder={'支持 Markdown 与 LaTeX 公式（例如行内 $E=mc^2$ 或块级 $$\\sum_{i=1}^n x_i$$）'}
                        className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50/50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:bg-white"
                      />
                    </div>
                  )}

                  {(noteViewMode === 'preview' || noteViewMode === 'split') && (
                    <div
                      data-testid="node-note-preview"
                      className="min-h-[140px] rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                    >
                      <MarkdownRenderer
                        content={noteDraft}
                        emptyText="暂无笔记内容，切换到「编辑」开始记录心得与公式。"
                      />
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500">
                    {noteSaving ? (
                      <span className="font-medium text-sky-700">正在保存笔记…</span>
                    ) : isNoteDirty ? (
                      <span className="font-medium text-amber-700">有未保存修改</span>
                    ) : noteSaveStatus === 'saved' ? (
                      <span className="font-medium text-emerald-700">
                        笔记已保存
                        {noteUpdatedAt ? ` · ${formatIsoDateTime(noteUpdatedAt)}` : ''}
                      </span>
                    ) : noteUpdatedAt ? (
                      <span>最近更新：{formatIsoDateTime(noteUpdatedAt)}</span>
                    ) : (
                      <span>保存笔记不会自动修改节点掌握状态</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveNote}
                    disabled={!isNoteDirty || noteSaving}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {noteSaving ? '保存中…' : '保存笔记'}
                  </button>
                </div>
              </section>

              {/* Linked Papers, Tasks & Recent Study Logs */}
              <section className="grid gap-3 md:grid-cols-2 [&>div:first-child]:col-span-full border-t border-slate-100 pt-4">
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <BookMarked className="h-4 w-4 text-indigo-600" />
                      关联科研文献（{linkedPapers.length}）
                    </h3>
                    {onNavigateToPapers && (
                      <button
                        type="button"
                        onClick={() => requestLeave(onNavigateToPapers)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-sky-700 hover:bg-sky-50"
                      >
                        前往文献库
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {linkedPapers.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      暂无关联科研文献，可在「科研文献」页面新增并绑定本节点。
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {linkedPapers.map((paper) => (
                        <button
                          key={paper.id}
                          type="button"
                          onClick={() =>
                            requestLeave(() =>
                              onOpenPaper
                                ? onOpenPaper(paper.id)
                                : onNavigateToPapers?.(),
                            )
                          }
                          className="flex min-h-[44px] w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs transition-colors hover:border-sky-300 hover:bg-sky-50"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-slate-800">{paper.title}</p>
                            <p className="mt-0.5 truncate text-slate-500">
                              {[paper.authors, paper.year, paper.venue]
                                .filter(Boolean)
                                .join(' · ') || '未填写作者/年份'}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {paper.has_pdf && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200">
                                <FileText className="h-3 w-3" />
                                PDF
                              </span>
                            )}
                            <ReadingStatusBadge status={paper.reading_status} />
                            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-bold text-slate-900">
                    关联任务（{detail.linked_tasks.length}）
                  </h3>
                  {detail.linked_tasks.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      尚未关联任何任务，可点击上方「创建今日任务」开始推进。
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.linked_tasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800">{task.title}</p>
                            <p className="mt-0.5 text-slate-500">
                              {task.task_date} · 计划 {task.planned_minutes}m / 实际{' '}
                              {task.actual_minutes}m
                            </p>
                          </div>
                          <TaskStatusBadge status={task.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-bold text-slate-900">
                    最近学习记录（{detail.recent_study_logs.length}）
                  </h3>
                  {detail.recent_study_logs.length === 0 ? (
                    <p className="text-xs text-slate-500">暂无关联学习记录。</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.recent_study_logs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-700">
                              {log.study_date}
                            </span>
                            <span className="font-semibold text-sky-700">
                              {log.duration_minutes} 分钟
                            </span>
                          </div>
                          {log.summary && (
                            <p className="mt-1 text-slate-600">{log.summary}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
