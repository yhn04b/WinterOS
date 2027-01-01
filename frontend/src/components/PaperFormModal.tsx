import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Eye, Pencil, X } from 'lucide-react';
import { createPaper, formatApiError, updatePaper } from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  KnowledgeNode,
  Paper,
  ReadingStatus,
  UpdatePaperPayload,
} from '../api/types';
import {
  MASTERY_META,
  READING_STATUS_META,
  READING_STATUS_ORDER,
} from '../constants/labels';
import { isSafeHttpUrl } from '../utils/format';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ErrorBanner } from './StatusBadges';

interface PaperFormModalProps {
  open: boolean;
  nodes: KnowledgeNode[];
  editingPaper?: Paper | null;
  defaultNodeId?: string | null;
  onClose: () => void;
  onSaved: (paper: Paper, isEdit: boolean) => void;
}

interface InitialPaperSnapshot {
  title: string;
  authors: string;
  yearText: string;
  venue: string;
  sourceUrl: string;
  readingStatus: ReadingStatus;
  nodeId: string;
  tagsText: string;
  summaryMd: string;
}

function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  raw
    .split(/[,，\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .forEach((tag) => {
      if (!seen.has(tag)) {
        seen.add(tag);
        result.push(tag);
      }
    });
  return result;
}

export function PaperFormModal({
  open,
  nodes,
  editingPaper = null,
  defaultNodeId = null,
  onClose,
  onSaved,
}: PaperFormModalProps) {
  const isEdit = Boolean(editingPaper);

  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [yearText, setYearText] = useState('');
  const [venue, setVenue] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [readingStatus, setReadingStatus] = useState<ReadingStatus>('unread');
  const [nodeId, setNodeId] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [summaryMd, setSummaryMd] = useState('');
  const [summaryMode, setSummaryMode] = useState<'edit' | 'preview'>('edit');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormattedApiError | null>(null);

  const initialRef = useRef<InitialPaperSnapshot>({
    title: '',
    authors: '',
    yearText: '',
    venue: '',
    sourceUrl: '',
    readingStatus: 'unread',
    nodeId: '',
    tagsText: '',
    summaryMd: '',
  });
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSummaryMode('edit');
    if (editingPaper) {
      const snap: InitialPaperSnapshot = {
        title: editingPaper.title,
        authors: editingPaper.authors ?? '',
        yearText:
          editingPaper.year !== null && editingPaper.year !== undefined
            ? String(editingPaper.year)
            : '',
        venue: editingPaper.venue ?? '',
        sourceUrl: editingPaper.source_url ?? '',
        readingStatus: editingPaper.reading_status,
        nodeId: editingPaper.node_id ?? '',
        tagsText: (editingPaper.tags ?? []).join(', '),
        summaryMd: editingPaper.summary_md ?? '',
      };
      initialRef.current = snap;
      setTitle(snap.title);
      setAuthors(snap.authors);
      setYearText(snap.yearText);
      setVenue(snap.venue);
      setSourceUrl(snap.sourceUrl);
      setReadingStatus(snap.readingStatus);
      setNodeId(snap.nodeId);
      setTagsText(snap.tagsText);
      setSummaryMd(snap.summaryMd);
    } else {
      const snap: InitialPaperSnapshot = {
        title: '',
        authors: '',
        yearText: '',
        venue: '',
        sourceUrl: '',
        readingStatus: 'unread',
        nodeId: defaultNodeId ?? '',
        tagsText: '',
        summaryMd: '',
      };
      initialRef.current = snap;
      setTitle(snap.title);
      setAuthors(snap.authors);
      setYearText(snap.yearText);
      setVenue(snap.venue);
      setSourceUrl(snap.sourceUrl);
      setReadingStatus(snap.readingStatus);
      setNodeId(snap.nodeId);
      setTagsText(snap.tagsText);
      setSummaryMd(snap.summaryMd);
    }
  }, [open, editingPaper, defaultNodeId]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === nodeId) ?? null,
    [nodes, nodeId],
  );

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);

    const nextTitle = title.trim();
    if (!nextTitle) {
      setError({ message: '请填写文献标题' });
      return;
    }

    const trimmedYear = yearText.trim();
    let nextYear: number | null = null;
    if (trimmedYear !== '') {
      const parsedYear = Number(trimmedYear);
      if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2100) {
        setError({ message: '发表年份须为 1900 至 2100 之间的整数，或留空' });
        return;
      }
      nextYear = parsedYear;
    }

    const nextSourceUrl = sourceUrl.trim();
    if (nextSourceUrl && !isSafeHttpUrl(nextSourceUrl)) {
      setError({ message: '来源链接仅支持合法的 HTTP 或 HTTPS 地址，或留空' });
      return;
    }

    const nextAuthors = authors.trim();
    const nextVenue = venue.trim();
    const nextNodeId = nodeId || null;
    const nextTags = parseTags(tagsText);

    if (isEdit && editingPaper) {
      const init = initialRef.current;
      const patch: UpdatePaperPayload = {};

      if (nextTitle !== init.title) patch.title = nextTitle;
      if (nextAuthors !== init.authors) patch.authors = nextAuthors;
      if (trimmedYear !== init.yearText) patch.year = nextYear;
      if (nextVenue !== init.venue) patch.venue = nextVenue;
      if (nextSourceUrl !== init.sourceUrl) patch.source_url = nextSourceUrl;
      if (readingStatus !== init.readingStatus) patch.reading_status = readingStatus;
      if (nextNodeId !== (init.nodeId || null)) patch.node_id = nextNodeId;
      if (tagsText !== init.tagsText) {
        const initTags = parseTags(init.tagsText);
        const sameTags =
          nextTags.length === initTags.length &&
          nextTags.every((t, i) => t === initTags[i]);
        if (!sameTags) patch.tags = nextTags;
      }
      if (summaryMd !== init.summaryMd) patch.summary_md = summaryMd;

      if (Object.keys(patch).length === 0) {
        onClose();
        return;
      }

      submittingRef.current = true;
      setSubmitting(true);
      try {
        const saved = await updatePaper(editingPaper.id, patch);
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
      const saved = await createPaper({
        title: nextTitle,
        authors: nextAuthors,
        year: nextYear,
        venue: nextVenue,
        source_url: nextSourceUrl,
        reading_status: readingStatus,
        node_id: nextNodeId,
        summary_md: summaryMd,
        tags: nextTags,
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
        aria-label={isEdit ? '编辑文献' : '新增科研文献'}
        className="relative z-10 flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            {isEdit ? '编辑文献信息' : '新增科研文献'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭文献弹窗"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="winter-scroll flex-1 space-y-3 overflow-y-auto p-4 text-sm"
        >
          {error && <ErrorBanner error={error} />}

          <div>
            <label
              htmlFor="paper-title"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              文献标题 *
            </label>
            <input
              id="paper-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：Large Brain Model for Learning Generic Representations"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="paper-authors"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                作者
              </label>
              <input
                id="paper-authors"
                type="text"
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
                placeholder="例如：Wei-Bang Jiang et al."
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="paper-year"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  发表年份
                </label>
                <input
                  id="paper-year"
                  type="number"
                  min={1900}
                  max={2100}
                  step={1}
                  value={yearText}
                  onChange={(e) => setYearText(e.target.value)}
                  placeholder="2024"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="paper-status"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  阅读状态
                </label>
                <select
                  id="paper-status"
                  value={readingStatus}
                  onChange={(e) => setReadingStatus(e.target.value as ReadingStatus)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  {READING_STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {READING_STATUS_META[s].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="paper-venue"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                会议 / 期刊
              </label>
              <input
                id="paper-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="例如：ICLR 2024 / arXiv"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="paper-tags"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                标签（逗号分隔）
              </label>
              <input
                id="paper-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="例如：LaBraM, EEG, Foundation Model"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="paper-source-url"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                来源链接（可选）
              </label>
              <input
                id="paper-source-url"
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="粘贴论文网页地址（仅支持 HTTP 或 HTTPS 协议）"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
          </div>
          </div>

            <div>
              <label
                htmlFor="paper-node-id"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                关联知识节点（可选）
              </label>
              <select
                id="paper-node-id"
                value={nodeId}
                onChange={(e) => setNodeId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">不关联具体知识节点</option>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}（{MASTERY_META[n.mastery_status]?.label ?? n.mastery_status}）
                  </option>
                ))}
              </select>

              {selectedNode && selectedNode.unmet_prerequisites.length > 0 && (
                <div
                  role="note"
                  className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-semibold">
                        温和提示：所选节点存在 {selectedNode.unmet_prerequisites.length}{' '}
                        个未掌握前置知识
                      </p>
                      <p className="mt-0.5 text-amber-800">
                        仍可正常关联并阅读文献，不会阻断保存。建议留意：
                        {selectedNode.unmet_prerequisites.map((u) => u.title).join('、')}
                      </p>
                    </div>
                  </div>
                </div>
              )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="paper-summary-md"
                className="text-xs font-semibold text-slate-700"
              >
                摘要笔记（Markdown + LaTeX）
              </label>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setSummaryMode('edit')}
                  aria-pressed={summaryMode === 'edit'}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 text-xs font-medium ${
                    summaryMode === 'edit'
                      ? 'bg-white text-sky-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Pencil className="h-3 w-3" />
                  编辑
                </button>
                <button
                  type="button"
                  onClick={() => setSummaryMode('preview')}
                  aria-pressed={summaryMode === 'preview'}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 text-xs font-medium ${
                    summaryMode === 'preview'
                      ? 'bg-white text-sky-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  预览
                </button>
              </div>
            </div>

            {summaryMode === 'edit' ? (
              <textarea
                id="paper-summary-md"
                rows={5}
                value={summaryMd}
                onChange={(e) => setSummaryMd(e.target.value)}
                placeholder="记录核心动机、方法亮点、公式与复现启发（支持 Markdown 与 LaTeX）"
                className="w-full resize-y rounded-xl border border-slate-300 p-3 font-mono text-xs leading-relaxed"
              />
            ) : (
              <div className="min-h-[120px] rounded-xl border border-slate-200 bg-slate-50 p-3">
                <MarkdownRenderer
                  content={summaryMd}
                  emptyText="暂无摘要内容"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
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
              {submitting ? '保存中…' : isEdit ? '保存文献' : '添加文献'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
