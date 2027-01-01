import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { createNode, formatApiError, updateNode } from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  Domain,
  KnowledgeNode,
  KnowledgeNodeDetail,
  MasteryStatus,
  Priority,
  ResourceItem,
  ResourceType,
  UpdateNodePayload,
} from '../api/types';
import {
  MASTERY_META,
  MASTERY_ORDER,
  PRIORITY_META,
  PRIORITY_ORDER,
  RESOURCE_TYPE_LABELS,
  RESOURCE_TYPE_OPTIONS,
} from '../constants/labels';
import { ErrorBanner } from './StatusBadges';

interface NodeFormModalProps {
  open: boolean;
  domains: Domain[];
  allNodes: KnowledgeNode[];
  editingNode: KnowledgeNodeDetail | null;
  onClose: () => void;
  onSaved: (node: KnowledgeNode) => void;
}

function linesToArray(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function stringArraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

function sameIdSet(a: string[], b: string[]): boolean {
  const sa = Array.from(new Set(a)).sort();
  const sb = Array.from(new Set(b)).sort();
  return stringArraysEqual(sa, sb);
}

function normalizeResources(items: ResourceItem[]): ResourceItem[] {
  return items
    .filter((r) => r.title.trim())
    .map((r) => ({
      type: r.type,
      title: r.title.trim(),
      url: r.url.trim(),
      note: (r.note ?? '').trim(),
    }));
}

function resourcesEqual(a: ResourceItem[], b: ResourceItem[]): boolean {
  const na = normalizeResources(a);
  const nb = normalizeResources(b);
  if (na.length !== nb.length) return false;
  return na.every(
    (item, idx) =>
      item.type === nb[idx].type &&
      item.title === nb[idx].title &&
      item.url === nb[idx].url &&
      (item.note ?? '') === (nb[idx].note ?? ''),
  );
}

export function NodeFormModal({
  open,
  domains,
  allNodes,
  editingNode,
  onClose,
  onSaved,
}: NodeFormModalProps) {
  const isEdit = Boolean(editingNode);

  const [id, setId] = useState('');
  const [domainId, setDomainId] = useState('');
  const [title, setTitle] = useState('');
  const [plainIntro, setPlainIntro] = useState('');
  const [whyLearn, setWhyLearn] = useState('');
  const [bciConnection, setBciConnection] = useState('');
  const [priority, setPriority] = useState<Priority>('core');
  const [masteryStatus, setMasteryStatus] = useState<MasteryStatus>('not_started');
  const [estimatedMinutes, setEstimatedMinutes] = useState('60');
  const [sortOrder, setSortOrder] = useState('0');
  const initialText = useRef({ topics: '', criteria: '', practice: '' });
  const [topicsText, setTopicsText] = useState('');
  const [criteriaText, setCriteriaText] = useState('');
  const [practiceText, setPracticeText] = useState('');
  const [resources, setResources] = useState<ResourceItem[]>([
    { type: 'doc', title: '', url: '', note: '' },
  ]);
  const [prerequisiteIds, setPrerequisiteIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormattedApiError | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingNode) {
      setId(editingNode.id);
      setDomainId(editingNode.domain_id);
      setTitle(editingNode.title);
      setPlainIntro(editingNode.plain_intro);
      setWhyLearn(editingNode.why_learn);
      setBciConnection(editingNode.bci_connection);
      setPriority(editingNode.priority);
      setMasteryStatus(editingNode.mastery_status);
      setEstimatedMinutes(String(editingNode.estimated_minutes));
      setSortOrder(String(editingNode.sort_order));
      // Joining loses entry boundaries, so compare the displayed text before parsing.
      initialText.current = {
        topics: editingNode.learning_topics.join('\n'),
        criteria: editingNode.mastery_criteria.join('\n'),
        practice: editingNode.practice_tasks.join('\n'),
      };
      setTopicsText(initialText.current.topics);
      setCriteriaText(initialText.current.criteria);
      setPracticeText(initialText.current.practice);
      setResources(
        editingNode.recommended_resources.length > 0
          ? editingNode.recommended_resources.map((r) => ({
              type: r.type,
              title: r.title,
              url: r.url,
              note: r.note ?? '',
            }))
          : [{ type: 'doc', title: '', url: '', note: '' }],
      );
      setPrerequisiteIds(editingNode.prerequisite_ids);
    } else {
      setId('');
      setDomainId(domains[0]?.id ?? '');
      setTitle('');
      setPlainIntro('');
      setWhyLearn('');
      setBciConnection('');
      setPriority('core');
      setMasteryStatus('not_started');
      setEstimatedMinutes('60');
      setSortOrder('0');
      setTopicsText('');
      setCriteriaText('');
      setPracticeText('');
      setResources([{ type: 'doc', title: '', url: '', note: '' }]);
      setPrerequisiteIds([]);
    }
  }, [open, editingNode, domains]);

  if (!open) return null;

  const candidatePrerequisites = allNodes.filter(
    (n) => !editingNode || n.id !== editingNode.id,
  );

  const togglePrerequisite = (pid: string) => {
    setPrerequisiteIds((prev) =>
      prev.includes(pid) ? prev.filter((item) => item !== pid) : [...prev, pid],
    );
  };

  const updateResource = (
    index: number,
    patch: Partial<ResourceItem>,
  ) => {
    setResources((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const addResource = () => {
    setResources((prev) => [...prev, { type: 'article', title: '', url: '', note: '' }]);
  };

  const removeResource = (index: number) => {
    setResources((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const est = Number(estimatedMinutes);
    if (!domainId) {
      setError({ message: '请选择所属知识领域' });
      return;
    }
    if (!title.trim() || !plainIntro.trim() || !whyLearn.trim() || !bciConnection.trim()) {
      setError({ message: '请填写完整的名称、通俗介绍、学习原因与 BCI 科研联系' });
      return;
    }
    if (!Number.isInteger(est) || est <= 0) {
      setError({ message: '预计学习时间必须为大于 0 的整数（分钟）' });
      return;
    }

    const trimmedSort = sortOrder.trim();
    const parsedSort = trimmedSort === '' ? 0 : Number(trimmedSort);
    if (!Number.isInteger(parsedSort)) {
      setError({ message: '排序权重必须为整数' });
      return;
    }

    const cleanedResources = normalizeResources(resources);
    const nextTitle = title.trim();
    const nextPlainIntro = plainIntro.trim();
    const nextWhyLearn = whyLearn.trim();
    const nextBciConnection = bciConnection.trim();

    if (isEdit && editingNode) {
      const patch: UpdateNodePayload = {};

      if (domainId !== editingNode.domain_id) patch.domain_id = domainId;
      if (nextTitle !== editingNode.title) patch.title = nextTitle;
      if (nextPlainIntro !== editingNode.plain_intro) patch.plain_intro = nextPlainIntro;
      if (nextWhyLearn !== editingNode.why_learn) patch.why_learn = nextWhyLearn;
      if (nextBciConnection !== editingNode.bci_connection) {
        patch.bci_connection = nextBciConnection;
      }
      if (priority !== editingNode.priority) patch.priority = priority;
      if (masteryStatus !== editingNode.mastery_status) {
        patch.mastery_status = masteryStatus;
      }
      if (est !== editingNode.estimated_minutes) patch.estimated_minutes = est;
      if (parsedSort !== editingNode.sort_order) patch.sort_order = parsedSort;
      if (topicsText !== initialText.current.topics) {
        const entries = linesToArray(topicsText);
        if (!stringArraysEqual(entries, editingNode.learning_topics)) patch.learning_topics = entries;
      }
      if (!resourcesEqual(cleanedResources, editingNode.recommended_resources)) {
        patch.recommended_resources = cleanedResources;
      }
      if (criteriaText !== initialText.current.criteria) {
        const entries = linesToArray(criteriaText);
        if (!stringArraysEqual(entries, editingNode.mastery_criteria)) patch.mastery_criteria = entries;
      }
      if (practiceText !== initialText.current.practice) {
        const entries = linesToArray(practiceText);
        if (!stringArraysEqual(entries, editingNode.practice_tasks)) patch.practice_tasks = entries;
      }
      if (!sameIdSet(prerequisiteIds, editingNode.prerequisite_ids)) {
        patch.prerequisite_ids = prerequisiteIds;
      }

      if (Object.keys(patch).length === 0) {
        onClose();
        return;
      }

      setSubmitting(true);
      try {
        const updated = await updateNode(editingNode.id, patch);
        onSaved(updated);
        onClose();
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const createPayload = {
      domain_id: domainId,
      title: nextTitle,
      plain_intro: nextPlainIntro,
      why_learn: nextWhyLearn,
      bci_connection: nextBciConnection,
      priority,
      mastery_status: masteryStatus,
      estimated_minutes: est,
      sort_order: parsedSort,
      learning_topics: linesToArray(topicsText),
      recommended_resources: cleanedResources,
      mastery_criteria: linesToArray(criteriaText),
      practice_tasks: linesToArray(practiceText),
      prerequisite_ids: prerequisiteIds,
      ...(id.trim() ? { id: id.trim() } : {}),
    };

    setSubmitting(true);
    try {
      const created = await createNode(createPayload);
      onSaved(created);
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
        aria-label={isEdit ? '编辑知识节点' : '新增知识节点'}
        className="relative z-10 flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            {isEdit ? `编辑知识节点：${editingNode?.title}` : '新增知识节点'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭表单"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="node-domain-id"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                所属领域 *
              </label>
              <select
                id="node-domain-id"
                value={domainId}
                onChange={(e) => setDomainId(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {!isEdit && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  节点 ID（可选，留空自动生成）
                </label>
                <input
                  type="text"
                  value={id}
                  onChange={(e) => setId(e.target.value)}
                  placeholder="例如 dsp_windowing"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="node-title"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              1. 知识名称 *
            </label>
            <input
              id="node-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="例如：傅里叶变换与频谱直觉"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="node-priority"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                优先级 *
              </label>
              <select
                id="node-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {PRIORITY_ORDER.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="node-mastery-status"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                掌握状态
              </label>
              <select
                id="node-mastery-status"
                value={masteryStatus}
                onChange={(e) => setMasteryStatus(e.target.value as MasteryStatus)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {MASTERY_ORDER.map((m) => (
                  <option key={m} value={m}>
                    {MASTERY_META[m].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="node-estimated-minutes"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                10. 预计时间（分钟）*
              </label>
              <input
                id="node-estimated-minutes"
                type="number"
                min={1}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="node-plain-intro"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              2. 通俗易懂的概念介绍 *
            </label>
            <textarea
              id="node-plain-intro"
              rows={2}
              value={plainIntro}
              onChange={(e) => setPlainIntro(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="node-why-learn"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                3. 为什么需要学习 *
              </label>
              <textarea
                id="node-why-learn"
                rows={2}
                value={whyLearn}
                onChange={(e) => setWhyLearn(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="node-bci-connection"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                4. 与 BCI/EEG 科研的具体联系 *
              </label>
              <textarea
                id="node-bci-connection"
                rows={2}
                value={bciConnection}
                onChange={(e) => setBciConnection(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              5. 前置知识（已选 {prerequisiteIds.length} 个，后端会自动检测是否成环）
            </label>
            <div className="winter-scroll max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              {candidatePrerequisites.length === 0 ? (
                <p className="text-xs text-slate-500">暂无其他可选节点</p>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {candidatePrerequisites.map((node) => {
                    const checked = prerequisiteIds.includes(node.id);
                    return (
                      <label
                        key={node.id}
                        className={`flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs ${
                          checked
                            ? 'bg-sky-100 text-sky-900'
                            : 'hover:bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePrerequisite(node.id)}
                          className="h-4 w-4 rounded border-slate-300 text-sky-600"
                        />
                        <span className="truncate">{node.title}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              6. 建议学习内容（每行一条）
            </label>
            <textarea
              rows={3}
              value={topicsText}
              onChange={(e) => setTopicsText(e.target.value)}
              placeholder="每行输入一个学习要点"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                7. 推荐学习资源
              </label>
              <button
                type="button"
                onClick={addResource}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-sky-700 hover:bg-sky-50"
              >
                <Plus className="h-3.5 w-3.5" />
                添加资源
              </button>
            </div>
            <div className="space-y-2">
              {resources.map((res, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12"
                >
                  <select
                    value={res.type}
                    onChange={(e) =>
                      updateResource(idx, { type: e.target.value as ResourceType })
                    }
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2 text-xs sm:col-span-3"
                  >
                    {RESOURCE_TYPE_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {RESOURCE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="资源标题"
                    value={res.title}
                    onChange={(e) => updateResource(idx, { title: e.target.value })}
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs sm:col-span-8"
                  />
                  <button
                    type="button"
                    onClick={() => removeResource(idx)}
                    aria-label="移除资源"
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 sm:col-span-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <input
                    type="url"
                    placeholder="URL（可选，线下书籍可留空）"
                    value={res.url}
                    onChange={(e) => updateResource(idx, { url: e.target.value })}
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs sm:col-span-6"
                  />
                  <input
                    type="text"
                    placeholder="推荐理由（可选）"
                    value={res.note ?? ''}
                    onChange={(e) => updateResource(idx, { note: e.target.value })}
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs sm:col-span-6"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                8. 掌握标准（每行一条可执行自测标准）
              </label>
              <textarea
                rows={3}
                value={criteriaText}
                onChange={(e) => setCriteriaText(e.target.value)}
                placeholder="每行输入一条掌握标准"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                9. 建议实践任务（每行一条）
              </label>
              <textarea
                rows={2}
                value={practiceText}
                onChange={(e) => setPracticeText(e.target.value)}
                placeholder="每行输入一个动手小练习"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="max-w-[180px]">
            <label
              htmlFor="node-sort-order"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              排序权重（sort_order）
            </label>
            <input
              id="node-sort-order"
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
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
              {submitting ? '保存中…' : isEdit ? '保存修改' : '创建节点'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
