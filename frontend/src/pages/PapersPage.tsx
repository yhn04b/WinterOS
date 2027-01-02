import { useRecordBusy } from '../utils/useRecordBusy';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  ExternalLink,
  Eye,
  FileText,
  Network,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deletePaper,
  deletePaperPdf,
  formatApiError,
  getPaperPdfUrl,
  getPapers,
  getTree,
  isAbortError,
  updatePaper,
  uploadPaperPdf,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type { KnowledgeNode, Paper, ReadingStatus } from '../api/types';
import type { AppRoute } from '../components/Layout';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { PaperFormModal } from '../components/PaperFormModal';
import { Component, lazy, Suspense } from "react";

export class PreviewBoundary extends Component<{onClose: () => void, children: React.ReactNode}, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() {
    return this.state.failed ? <div role="alert">阅读器加载失败。网络恢复后刷新页面，再打开 PDF。
      <button onClick={this.props.onClose}>关闭提示</button>
      <button onClick={() => {
        if (window.confirm("刷新会丢失本页未保存的输入。确认已保存并刷新？")) window.location.reload();
      }}>刷新页面重试</button></div> : this.props.children;
  }
}

function Preview({paper,onClose}: {paper:Paper,onClose:()=>void}) {
  const [Reader] = useState(() => lazy(async () => ({default:(await import("../components/PdfPreviewModal")).PdfPreviewModal})));
  return <PreviewBoundary onClose={onClose}>
    <Suspense fallback={<div role="status">加载 PDF 阅读器…<button onClick={onClose}>取消</button></div>}>
      <Reader paper={paper} onClose={onClose}/>
    </Suspense>
  </PreviewBoundary>;
}
import {
  EmptyState,
  ErrorBanner,
  LoadingCard,
  ReadingStatusBadge,
} from '../components/StatusBadges';
import {
  MASTERY_META,
  READING_STATUS_META,
  READING_STATUS_ORDER,
} from '../constants/labels';
import {
  MAX_PDF_SIZE_BYTES,
  formatFileSize,
  formatIsoDateTime,
  isSafeHttpUrl,
} from '../utils/format';

interface PapersPageProps {
  initialNodeId?: string;
  initialPaperId?: string;
  onNavigate: (route: AppRoute, params?: Record<string, string | undefined>) => void;
}

export function PapersPage({
  initialNodeId = '',
  initialPaperId = '',
  onNavigate,
}: PapersPageProps) {
  const [statusFilter, setStatusFilter] = useState<ReadingStatus | ''>('');
  const [nodeFilter, setNodeFilter] = useState(initialNodeId);
  const [tagInput, setTagInput] = useState('');
  const [debouncedTag, setDebouncedTag] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [highlightedPaperId, setHighlightedPaperId] = useState(initialPaperId);

  const [papers, setPapers] = useState<Paper[]>([]);
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<FormattedApiError | null>(null);
  const [actionError, setActionError] = useState<{
    context: string;
    error: FormattedApiError;
  } | null>(null);
  const { isBusy, beginWrite, endWrite } = useRecordBusy();
  const [toast, setToast] = useState<string | null>(null);

  const [paperModalOpen, setPaperModalOpen] = useState(false);
  const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
  const [previewPaper, setPreviewPaper] = useState<Paper | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const filtersRef = useRef({
    statusFilter,
    nodeFilter,
    debouncedTag,
    debouncedQuery,
  });
  filtersRef.current = {
    statusFilter,
    nodeFilter,
    debouncedTag,
    debouncedQuery,
  };

  useEffect(() => {
    setNodeFilter(initialNodeId || '');
  }, [initialNodeId]);

  useEffect(() => {
    setHighlightedPaperId(initialPaperId || '');
  }, [initialPaperId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTag(tagInput);
    }, 200);
    return () => clearTimeout(timer);
  }, [tagInput]);

  const [refreshKey, refreshAfterWrite] = useReducer((key: number) => key + 1, 0);

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestSeqRef.current;

    setLoading(true);
    setLoadError(null);
    try {
      const [paperRes, treeRes] = await Promise.all([
        getPapers(
          {
            reading_status: statusFilter || undefined,
            node_id: nodeFilter || undefined,
            tag: debouncedTag.trim() || undefined,
            q: debouncedQuery.trim() || undefined,
          },
          { signal: controller.signal },
        ),
        getTree({}, { signal: controller.signal }),
      ]);
      if (reqId !== requestSeqRef.current || controller.signal.aborted) return;
      setPapers(paperRes.items);
      setNodes(treeRes.nodes);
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
  }, [statusFilter, nodeFilter, debouncedTag, debouncedQuery]);

  useEffect(() => {
    loadData();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadData, refreshKey]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const clearFilters = () => {
    setStatusFilter('');
    setNodeFilter('');
    setTagInput('');
    setDebouncedTag('');
    setSearchInput('');
    setDebouncedQuery('');
  };

  const hasFilters = Boolean(
    statusFilter || nodeFilter || tagInput.trim() || searchInput.trim(),
  );

  // IMPORTANT: Never call updateNode when changing paper reading_status!
  const handleStatusChange = async (paper: Paper, nextStatus: ReadingStatus) => {
    if (isBusy(paper.id) || paper.reading_status === nextStatus) return;
    beginWrite(paper.id);
    setActionError(null);
    try {
      const updated = await updatePaper(paper.id, { reading_status: nextStatus });
      const activeFilters = filtersRef.current;
      setPapers((prev) =>
        prev
          .map((p) => (p.id === paper.id ? updated : p))
          .filter((p) => {
            if (
              activeFilters.statusFilter &&
              p.reading_status !== activeFilters.statusFilter
            ) {
              return false;
            }
            if (activeFilters.nodeFilter && p.node_id !== activeFilters.nodeFilter) {
              return false;
            }
            return true;
          }),
      );
      showToast(
        `已将「${paper.title}」设为${READING_STATUS_META[nextStatus].label}（未修改节点掌握状态）`,
      );
      refreshAfterWrite();
    } catch (err) {
      setActionError({
        context: `更新文献「${paper.title}」阅读状态失败`,
        error: formatApiError(err),
      });
    } finally {
      endWrite(paper.id);
    }
  };

  const handleDeletePaper = async (paper: Paper) => {
    const confirmed = window.confirm(
      `确认删除文献「${paper.title}」？${
        paper.has_pdf ? '其关联的 PDF 附件文件也会一并清理。' : ''
      }`,
    );
    if (!confirmed) return;
    beginWrite(paper.id);
    setActionError(null);
    try {
      await deletePaper(paper.id);
      setPapers((prev) => prev.filter((p) => p.id !== paper.id));
      if (previewPaper?.id === paper.id) setPreviewPaper(null);
      if (highlightedPaperId === paper.id) setHighlightedPaperId('');
      showToast(`已删除文献「${paper.title}」`);
      refreshAfterWrite();
    } catch (err) {
      setActionError({
        context: `删除文献「${paper.title}」失败`,
        error: formatApiError(err),
      });
    } finally {
      endWrite(paper.id);
    }
  };

  const handlePdfFileSelected = async (paper: Paper, file: File | undefined) => {
    if (!file) return;
    setActionError(null);

    if (file.size > MAX_PDF_SIZE_BYTES) {
      setActionError({
        context: `上传「${file.name}」失败`,
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: `文件体积为 ${formatFileSize(file.size)}，超过单文件 50 MiB 上限，请压缩或拆分后再上传。`,
        },
      });
      return;
    }

    beginWrite(paper.id);
    try {
      const updated = await uploadPaperPdf(paper.id, file);
      setPapers((prev) => prev.map((p) => (p.id === paper.id ? updated : p)));
      if (previewPaper?.id === paper.id) setPreviewPaper(updated);
      showToast(
        paper.has_pdf
          ? `已替换「${paper.title}」的 PDF 附件`
          : `已上传 PDF 附件至「${paper.title}」`,
      );
      refreshAfterWrite();
    } catch (err) {
      setActionError({
        context: `上传「${paper.title}」PDF 失败`,
        error: formatApiError(err),
      });
    } finally {
      endWrite(paper.id);
    }
  };

  const handleDeletePdf = async (paper: Paper) => {
    const confirmed = window.confirm(
      `确认删除文献「${paper.title}」的 PDF 附件（文献记录会保留）？`,
    );
    if (!confirmed) return;
    beginWrite(paper.id);
    setActionError(null);
    try {
      const updated = await deletePaperPdf(paper.id);
      setPapers((prev) => prev.map((p) => (p.id === paper.id ? updated : p)));
      if (previewPaper?.id === paper.id) setPreviewPaper(null);
      showToast(`已移除「${paper.title}」的 PDF 附件`);
      refreshAfterWrite();
    } catch (err) {
      setActionError({
        context: `删除「${paper.title}」PDF 附件失败`,
        error: formatApiError(err),
      });
    } finally {
      endWrite(paper.id);
    }
  };

  const counts = {
    total: papers.length,
    unread: papers.filter((p) => p.reading_status === 'unread').length,
    reading: papers.filter((p) => p.reading_status === 'reading').length,
    read: papers.filter((p) => p.reading_status === 'read').length,
    withPdf: papers.filter((p) => p.has_pdf).length,
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            科研文献库
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            管理 BCI/EEG 论文元信息、Markdown 摘要与本地 PDF 附件（仅支持 .pdf，单文件上限 50 MiB）。阅读状态与节点掌握状态完全独立。
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingPaper(null);
            setPaperModalOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
        >
          <Plus className="h-4 w-4" />
          新增文献
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {/* Highlighted Paper Notice */}
      {highlightedPaperId && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900"
        >
          <span>
            当前定位文献 ID：<code className="font-mono font-semibold">{highlightedPaperId}</code>
          </span>
          <button
            type="button"
            onClick={() => setHighlightedPaperId('')}
            className="min-h-[36px] rounded-lg px-2.5 font-medium text-sky-700 hover:bg-sky-100"
          >
            清除高亮
          </button>
        </div>
      )}

      {/* Current Filter Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">当前列表文献</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
            {counts.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">在读 / 未读</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-sky-700">
            {counts.reading} / <span className="text-slate-600">{counts.unread}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">已读文献</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
            {counts.read}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">附带 PDF</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-indigo-700">
            {counts.withPdf}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
          <div className="relative xl:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="搜索文献"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="搜索标题、作者、会议或摘要…"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm"
            />
          </div>

          <div className="xl:col-span-2">
            <select
              aria-label="按阅读状态筛选"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ReadingStatus | '')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部阅读状态</option>
              {READING_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {READING_STATUS_META[s].label}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-3">
            <select
              aria-label="按关联节点筛选"
              value={nodeFilter}
              onChange={(e) => setNodeFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">全部关联知识节点</option>
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </div>

          <div className="relative xl:col-span-3">
            <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="按标签筛选"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="按标签筛选（如 LaBraM）"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            当前显示 <strong className="text-slate-800">{papers.length}</strong> 篇文献 ·
            PDF 上传仅接收 <code className="font-mono">.pdf</code> 文件（上限 50 MiB）
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 font-medium text-sky-700 hover:bg-sky-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              清除筛选
            </button>
          )}
        </div>
      </div>

      {/* Independent Action & Load Error Banners */}
      {actionError && (
        <ErrorBanner
          context={actionError.context}
          error={actionError.error}
          onDismiss={() => setActionError(null)}
        />
      )}
      {loadError && <ErrorBanner error={loadError} onRetry={loadData} />}

      {/* Papers List */}
      {loading && papers.length === 0 ? (
        <LoadingCard text="正在加载科研文献…" />
      ) : papers.length === 0 ? (
        <EmptyState
          icon={<BookMarked className="h-6 w-6" />}
          title={hasFilters ? '没有匹配的科研文献' : '文献库暂无文献'}
          description={
            hasFilters
              ? '当前筛选条件下没有找到文献，可以尝试放宽条件或清除筛选。'
              : '点击「新增文献」记录你想精读的 BCI/EEG 论文，并可绑定知识节点与上传本地 PDF。'
          }
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[44px] rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
              >
                清除筛选
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingPaper(null);
                  setPaperModalOpen(true);
                }}
                className="min-h-[44px] rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
              >
                新增第一篇文献
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {papers.map((paper) => {
            const busy = isBusy(paper.id);
            const highlighted = highlightedPaperId === paper.id;
            const pdfUrl = paper.pdf_url || getPaperPdfUrl(paper.id);
            const hasSafeSourceUrl = isSafeHttpUrl(paper.source_url);

            return (
              <article
                key={paper.id}
                data-testid={`paper-card-${paper.id}`}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition-shadow ${
                  highlighted
                    ? 'border-sky-400 ring-2 ring-sky-200'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ReadingStatusBadge status={paper.reading_status} />
                      {paper.year && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {paper.year}
                        </span>
                      )}
                      {paper.venue && (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                          {paper.venue}
                        </span>
                      )}
                      {paper.has_pdf && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200">
                          <FileText className="h-3.5 w-3.5" />
                          PDF 附件
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-bold leading-snug text-slate-900">
                      {paper.title}
                    </h2>

                    {paper.authors && (
                      <p className="text-xs text-slate-600">{paper.authors}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {paper.node_id && (
                        <button
                          type="button"
                          onClick={() => onNavigate('tree', { node: paper.node_id! })}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                        >
                          <Network className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                          <span>{paper.node_title ?? paper.node_id}</span>
                        </button>
                      )}

                      {hasSafeSourceUrl && (
                        <a
                          href={paper.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-sky-700 hover:bg-sky-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          <span>来源链接</span>
                        </a>
                      )}

                      {paper.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            setTagInput(tag);
                            setDebouncedTag(tag);
                          }}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-slate-100 px-2.5 text-xs font-medium text-slate-600 hover:bg-sky-100 hover:text-sky-800"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`编辑 ${paper.title}`}
                      onClick={() => {
                        setEditingPaper(paper);
                        setPaperModalOpen(true);
                      }}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`删除 ${paper.title}`}
                      onClick={() => handleDeletePaper(paper)}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-200 bg-white px-3 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Non-blocking Unmet Prerequisites Reminder */}
                {paper.unmet_prerequisites.length > 0 && (
                  <div
                    role="note"
                    className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          温和提醒：关联节点有 {paper.unmet_prerequisites.length}{' '}
                          个前置知识尚未掌握（不阻断阅读与管理）
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {paper.unmet_prerequisites.map((prereq) => (
                            <button
                              key={prereq.id}
                              type="button"
                              onClick={() => onNavigate('tree', { node: prereq.id })}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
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

                {/* Safe Markdown Summary */}
                {paper.summary_md && (
                  <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <MarkdownRenderer content={paper.summary_md} />
                  </div>
                )}

                {/* Bottom Bar: Quick Reading Status + PDF Controls */}
                <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Reading Status Switcher (never modifies node mastery) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs font-medium text-slate-500">
                      阅读进度：
                    </span>
                    {READING_STATUS_ORDER.map((status) => {
                      const active = paper.reading_status === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          disabled={busy}
                          aria-pressed={active}
                          onClick={() => handleStatusChange(paper, status)}
                          className={`min-h-[44px] min-w-[56px] rounded-xl border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                            active
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50'
                          }`}
                        >
                          {READING_STATUS_META[status].label}
                        </button>
                      );
                    })}
                  </div>

                  {/* PDF Attachment Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={(el) => {
                        fileInputRefs.current[paper.id] = el;
                      }}
                      type="file"
                      accept=".pdf,application/pdf"
                      aria-label={`选择 ${paper.title} 的 PDF 文件`}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handlePdfFileSelected(paper, file);
                      }}
                    />

                    {paper.has_pdf ? (
                      <>
                        <div className="mr-1 text-xs text-slate-600">
                          <span className="font-medium text-slate-800">
                            {paper.pdf_filename ?? `${paper.id}.pdf`}
                          </span>
                          <span className="ml-1.5 text-slate-400">
                            {formatFileSize(paper.pdf_size_bytes)}
                            {paper.pdf_uploaded_at
                              ? ` · ${formatIsoDateTime(paper.pdf_uploaded_at)}`
                              : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setPreviewPaper(paper)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          <Eye className="h-4 w-4" />
                          在线预览 PDF
                        </button>
                        <a
                          href={pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-4 w-4" />
                          新标签页打开原始 PDF
                        </a>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => fileInputRefs.current[paper.id]?.click()}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Upload className="h-4 w-4" />
                          替换 PDF
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeletePdf(paper)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          删除 PDF
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => fileInputRefs.current[paper.id]?.click()}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                      >
                        <Upload className="h-4 w-4" />
                        上传 PDF（≤ 50 MiB）
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Paper Modal */}
      <PaperFormModal
        open={paperModalOpen}
        nodes={nodes}
        editingPaper={editingPaper}
        defaultNodeId={nodeFilter || null}
        onClose={() => setPaperModalOpen(false)}
        onSaved={(saved, isEdit) => {
          showToast(
            isEdit ? `已更新文献「${saved.title}」` : `已添加文献「${saved.title}」`,
          );
          if (!isEdit) {
            setHighlightedPaperId(saved.id);
          }
          refreshAfterWrite();
        }}
      />

      {/* PDF.js Canvas Preview Modal */}
      {previewPaper && <Preview paper={previewPaper} onClose={() => setPreviewPaper(null)} />}
    </div>
  );
}
