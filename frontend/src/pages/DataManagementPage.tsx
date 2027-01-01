import { Backup } from "../components/Backup";
import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileJson2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  exportFullData,
  exportTree,
  formatApiError,
  importTree,
  resetSeedTree,
} from '../api/client';
import type { FormattedApiError } from '../api/client';
import type {
  ExportDomainItem,
  ExportNodeItem,
  ImportMode,
  TreeImportResponse,
} from '../api/types';
import { ErrorBanner } from '../components/StatusBadges';
import { getTodayDateString, triggerJsonDownload } from '../utils/format';

interface DataManagementPageProps {
  onRefreshHealth?: () => void;
}

export function DataManagementPage({ onRefreshHealth }: DataManagementPageProps) {
  // Tree Export state
  const [includeProgress, setIncludeProgress] = useState(true);
  const [exportingTree, setExportingTree] = useState(false);
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [exportError, setExportError] = useState<FormattedApiError | null>(null);

  // Tree Import state
  const [importText, setImportText] = useState('');
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [preserveProgress, setPreserveProgress] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<FormattedApiError | null>(null);
  const [importResult, setImportResult] = useState<TreeImportResponse | null>(null);

  // Seed reset state
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<FormattedApiError | null>(null);
  const [resetResult, setResetResult] = useState<TreeImportResponse | null>(null);

  // Full export state
  const [exportingFull, setExportingFull] = useState(false);
  const [fullExportError, setFullExportError] = useState<FormattedApiError | null>(null);
  const [fullExportDone, setFullExportDone] = useState<string | null>(null);

  const handleExportTree = async (previewOnly = false) => {
    setExportError(null);
    setExportingTree(true);
    try {
      const data = await exportTree(includeProgress);
      const formatted = JSON.stringify(data, null, 2);
      setExportPreview(formatted);
      if (!previewOnly) {
        triggerJsonDownload(
          data,
          `winter-os-tree-${getTodayDateString()}${
            includeProgress ? '-with-progress' : ''
          }.json`,
        );
      }
    } catch (err) {
      setExportError(formatApiError(err));
    } finally {
      setExportingTree(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportResult(null);
    try {
      const text = await file.text();
      setImportText(text);
    } catch {
      setImportError({ message: '无法读取所选 JSON 文件，请重试' });
    }
    e.target.value = '';
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setImportResult(null);

    if (!importText.trim()) {
      setImportError({ message: '请先上传 JSON 文件或粘贴知识树 JSON 内容' });
      return;
    }

    let parsed: {
      schema_version?: string;
      domains?: ExportDomainItem[];
      nodes?: ExportNodeItem[];
      tree?: {
        schema_version?: string;
        domains?: ExportDomainItem[];
        nodes?: ExportNodeItem[];
      };
    };

    try {
      parsed = JSON.parse(importText);
    } catch (err) {
      setImportError({
        code: 'JSON_PARSE_ERROR',
        message: `JSON 格式错误：${err instanceof Error ? err.message : '无法解析'}`,
      });
      return;
    }

    // Accept either raw exported tree object or wrapped { tree: {...} }
    const treeObj =
      parsed && typeof parsed === 'object' && parsed.tree ? parsed.tree : parsed;

    if (!treeObj || typeof treeObj !== 'object') {
      setImportError({
        code: 'VALIDATION_ERROR',
        message: '导入内容必须是有效的 JSON 对象',
      });
      return;
    }

    if (importMode === 'replace') {
      const ok = window.confirm(
        '替换导入（replace）将用导入包覆盖当前知识树结构（历史每日任务与学习记录会保留，失效的关联节点将置为空）。确认继续？',
      );
      if (!ok) return;
    }

    setImporting(true);
    try {
      const res = await importTree({
        mode: importMode,
        preserve_progress: preserveProgress,
        tree: {
          schema_version: treeObj.schema_version ?? '1.0',
          domains: Array.isArray(treeObj.domains) ? treeObj.domains : [],
          nodes: Array.isArray(treeObj.nodes) ? treeObj.nodes : [],
        },
      });
      setImportResult(res);
      onRefreshHealth?.();
    } catch (err) {
      setImportError(formatApiError(err));
    } finally {
      setImporting(false);
    }
  };

  const handleSeedReset = async (mode: ImportMode) => {
    const promptText =
      mode === 'replace'
        ? '确认将知识树结构重置为默认 BCI/EEG 模板？（历史任务与学习记录不会删除）'
        : '确认以 merge 模式补全/更新默认 BCI/EEG 模板？（现有掌握进度和自定义节点将保留）';
    if (!window.confirm(promptText)) return;

    setResetError(null);
    setResetResult(null);
    setResetting(true);
    try {
      const res = await resetSeedTree(mode);
      setResetResult(res);
      onRefreshHealth?.();
    } catch (err) {
      setResetError(formatApiError(err));
    } finally {
      setResetting(false);
    }
  };

  const handleFullExport = async () => {
    setFullExportError(null);
    setFullExportDone(null);
    setExportingFull(true);
    try {
      const { data, filename } = await exportFullData();
      triggerJsonDownload(data, filename);
      setFullExportDone(`已生成并开始下载：${filename}`);
    } catch (err) {
      setFullExportError(formatApiError(err));
    } finally {
      setExportingFull(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          数据管理
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          支持标准知识树 JSON 导出/导入（方便外部 AI 辅助迭代教学内容）、默认模板恢复与全量基础数据快照（export_version: 1.1）下载。
        </p>
      </div>

      <Backup />
      {/* 1. Tree JSON Export */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <FileJson2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">知识树 JSON 导出</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                导出包含 `schema_version`、`domains`、`nodes` 的标准 JSON，可交给其他 AI 工具润色教学字段或补充新节点后再导回。
              </p>
            </div>

            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={includeProgress}
                onChange={(e) => setIncludeProgress(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-600"
              />
              包含当前掌握进度（mastery_status / mastery_source）
            </label>

            {exportError && <ErrorBanner error={exportError} />}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={exportingTree}
                onClick={() => handleExportTree(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {exportingTree ? '导出中…' : '下载知识树 JSON'}
              </button>
              <button
                type="button"
                disabled={exportingTree}
                onClick={() => handleExportTree(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                预览 JSON
              </button>
            </div>

            {exportPreview && (
              <div className="rounded-xl border border-slate-200 bg-slate-900 p-3">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
                  <span>导出内容预览</span>
                  <button
                    type="button"
                    onClick={() => setExportPreview(null)}
                    className="rounded px-2 py-0.5 hover:bg-slate-700"
                  >
                    收起
                  </button>
                </div>
                <pre className="winter-scroll max-h-64 overflow-auto text-xs text-emerald-300">
                  {exportPreview}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Tree JSON Import */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Upload className="h-5 w-5" />
          </div>
          <form onSubmit={handleImportSubmit} className="min-w-0 flex-1 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">知识树 JSON 导入</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                导入前后端将校验 10 个教学字段完整性、枚举合法性、前置引用与 DAG 无环性；任何校验失败整体回滚，不会损坏现有数据。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 text-sm font-medium text-slate-700 hover:bg-slate-100">
                <Upload className="h-4 w-4" />
                选择本地 .json 文件
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={preserveProgress}
                  onChange={(e) => setPreserveProgress(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                保留已有掌握进度（preserve_progress）
              </label>
            </div>

            <fieldset className="flex flex-wrap gap-3">
              <legend className="sr-only">导入模式</legend>
              <label
                className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-sm ${
                  importMode === 'merge'
                    ? 'border-sky-600 bg-sky-50 font-medium text-sky-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="importMode"
                  value="merge"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                合并导入（merge · 推荐）
              </label>
              <label
                className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-sm ${
                  importMode === 'replace'
                    ? 'border-amber-500 bg-amber-50 font-medium text-amber-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="importMode"
                  value="replace"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                替换导入（replace · 保留历史任务/记录）
              </label>
            </fieldset>

            <div>
              <label
                htmlFor="tree-import-textarea"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                或直接粘贴知识树 JSON
              </label>
              <textarea
                id="tree-import-textarea"
                rows={8}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{"schema_version": "1.0", "domains": [...], "nodes": [...]}'
                className="winter-scroll w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs"
              />
            </div>

            {importError && <ErrorBanner error={importError} />}

            {importResult && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  知识树导入成功（模式：{importResult.mode}）
                </div>
                <p className="mt-1 text-xs text-emerald-800">
                  更新领域 {importResult.domains_upserted} 个 · 新增节点{' '}
                  {importResult.nodes_created} 个 · 更新节点 {importResult.nodes_updated}{' '}
                  个 · 移除节点 {importResult.nodes_removed} 个 · 当前依赖边{' '}
                  {importResult.edge_count} 条
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={importing}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              {importing ? '校验并导入中…' : '执行导入'}
            </button>
          </form>
        </div>
      </section>

      {/* 3. Seed Reset & 4. Full Export */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  恢复 / 补全默认 BCI 模板
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  使用内置 8 领域 BCI/EEG 初始知识树模板补全缺失内容或重置结构，历史任务和学习记录不会被删除。
                </p>
              </div>

              {resetError && <ErrorBanner error={resetError} />}

              {resetResult && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
                >
                  操作成功（{resetResult.mode}）：新增 {resetResult.nodes_created} · 更新{' '}
                  {resetResult.nodes_updated} · 移除 {resetResult.nodes_removed}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => handleSeedReset('merge')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  <RotateCcw className="h-4 w-4" />
                  补全默认模板（merge）
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => handleSeedReset('replace')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  重置结构（replace）
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Database className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  全量基础数据导出（export_version: &quot;1.1&quot;）
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  下载包含领域、节点、依赖边、节点学习笔记、科研文献元信息、每日任务、学习时长记录、每周目标、专注记录与每日/每周复盘的 JSON 快照；<strong>不含 PDF 二进制本体</strong>（完整备份与恢复将在 M3 提供）。
                </p>
              </div>

              {fullExportError && <ErrorBanner error={fullExportError} />}

              {fullExportDone && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
                >
                  {fullExportDone}
                </div>
              )}

              <button
                type="button"
                disabled={exportingFull}
                onClick={handleFullExport}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {exportingFull ? '打包中…' : '下载全量数据快照 JSON'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
