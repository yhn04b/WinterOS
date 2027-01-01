// @ts-expect-error Node types are absent from the browser project.
import { readFileSync } from "node:fs";
// @ts-expect-error Node types are absent from the browser project.
import { fileURLToPath, URL as NodeURL } from "node:url";
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../components/Layout';
import { KnowledgeTreePage } from '../pages/KnowledgeTreePage';
import {
  jsonResponse,
  mockNodeFft,
  mockNodeFftDetail,
  mockNodeNumpy,
  mockTreeResponse,
} from './fixtures';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('KnowledgeTreePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to roadmap view, switches between roadmap and list view, and shows all 10 teaching fields with non-blocking unmet prerequisites', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/nodes/dsp_fft' && (!init?.method || init.method === 'GET')) {
        return jsonResponse(mockNodeFftDetail);
      }
      if (url === '/api/v1/nodes/dsp_fft' && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body));
        return jsonResponse({
          ...mockNodeFftDetail,
          mastery_status: body.mastery_status,
          mastery_source: 'manual',
          mastery_updated_at: '2026-12-31T15:30:00Z',
          warning: '当前节点存在未掌握的前置知识，建议留意补全（不限制继续学习）',
        });
      }
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse(mockTreeResponse);
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'not found' } }, 404);
    });

    const user = userEvent.setup();
    render(<KnowledgeTreePage />);

    expect(await screen.findByText('傅里叶变换与频谱直觉')).toBeInTheDocument();
    expect(screen.getByText('NumPy 数组与向量化')).toBeInTheDocument();

    const roadmapToggle = screen.getByRole('button', { name: /路线图/ });
    const listToggle = screen.getByRole('button', { name: /列表视图/ });
    expect(roadmapToggle).toHaveAttribute('aria-pressed', 'true');
    expect(listToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('region', { name: '阶段 1 打好工具与数学直觉' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '阶段 2 看懂脑电波与信号' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /放大图谱/ })).not.toBeInTheDocument();

    await user.click(listToggle);
    expect(listToggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('region', { name: '阶段 1 打好工具与数学直觉' })).not.toBeInTheDocument();

    await user.click(roadmapToggle);
    expect(roadmapToggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: '阶段 2 看懂脑电波与信号' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /傅里叶变换与频谱直觉/ }));

    const dialog = await screen.findByRole('dialog', { name: '知识节点详情' });
    expect(within(dialog).getByText('傅里叶变换与频谱直觉')).toBeInTheDocument();
    expect(within(dialog).getByText(/把起伏的时间波形拆解成不同快慢频率成分的配方/)).toBeInTheDocument();
    expect(within(dialog).getByText(/EEG 原始波形肉眼难辨/)).toBeInTheDocument();
    expect(within(dialog).getByText(/用来观察 alpha\(8-13Hz\)/)).toBeInTheDocument();
    expect(within(dialog).getAllByText(/向量、矩阵与点积直觉/).length).toBeGreaterThanOrEqual(1);
    expect(within(dialog).getByText('功率谱密度 PSD')).toBeInTheDocument();
    expect(within(dialog).getByText('3Blue1Brown：形象理解傅里叶变换')).toBeInTheDocument();
    expect(within(dialog).getByText(/能解释采样率 Fs 为什么决定了可见的最高频率/)).toBeInTheDocument();
    expect(within(dialog).getByText(/合成 10Hz\+30Hz 正弦波并画出 FFT 幅值谱/)).toBeInTheDocument();
    expect(within(dialog).getByText(/预计 2 小时/)).toBeInTheDocument();

    expect(within(dialog).getByText(/温和提醒：有 1 个前置知识尚未掌握/)).toBeInTheDocument();
    const masteryBtn = within(dialog).getByRole('button', { name: '学习中' });
    const createTaskBtn = within(dialog).getByRole('button', { name: /创建今日任务/ });
    const logStudyBtn = within(dialog).getByRole('button', { name: /记录学习时长/ });
    expect(masteryBtn).not.toBeDisabled();
    expect(createTaskBtn).not.toBeDisabled();
    expect(logStudyBtn).not.toBeDisabled();

    await user.click(masteryBtn);
    expect(
      await within(dialog).findByText(/当前节点存在未掌握的前置知识，建议留意补全/),
    ).toBeInTheDocument();

    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls.every((u) => u.startsWith('/api/v1/'))).toBe(true);
  });

  it('M1-P2-004: ignores stale filtered and full-catalog out-of-order responses and errors', async () => {
    const dspReq = createDeferred<Response>();
    const pythonReq = createDeferred<Response>();
    const staleCatalogReq = createDeferred<Response>();
    const latestCatalogReq = createDeferred<Response>();

    let catalogCallCount = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/tree?domain=dsp') return dspReq.promise;
      if (url === '/api/v1/tree?domain=python_sci') return pythonReq.promise;
      if (url.includes('priority=core')) {
        return jsonResponse({
          ...mockTreeResponse,
          nodes: [{ ...mockNodeNumpy, title: '最新筛选节点' }],
          edges: [],
        });
      }
      if (url === '/api/v1/tree') {
        catalogCallCount += 1;
        if (catalogCallCount === 1) return jsonResponse(mockTreeResponse);
        if (catalogCallCount === 2) return staleCatalogReq.promise;
        return latestCatalogReq.promise;
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    render(<KnowledgeTreePage />);
    expect(await screen.findByText('傅里叶变换与频谱直觉')).toBeInTheDocument();

    const domainSelect = screen.getByLabelText('按领域筛选');

    // Step 1: dsp resolves and starts stale full-catalog request (#2)
    await user.selectOptions(domainSelect, 'dsp');
    dspReq.resolve(
      jsonResponse({
        ...mockTreeResponse,
        nodes: [{ ...mockNodeFft, title: '旧 DSP 节点' }],
        edges: [],
      }),
    );
    expect(await screen.findByText('旧 DSP 节点')).toBeInTheDocument();

    // Step 2: switch to python_sci (will resolve AFTER newer request & fail late)
    await user.selectOptions(domainSelect, 'python_sci');
    // Step 3: switch to dsp again with a fresh request — use priority filter so we keep domain distinct
    await user.selectOptions(screen.getByLabelText('按优先级筛选'), 'core');

    // Newest filtered request finishes first
    const latestFiltered = await waitFor(() => {
      const calls = vi.mocked(globalThis.fetch).mock.calls.filter(([u]) =>
        String(u).includes('priority=core'),
      );
      expect(calls.length).toBeGreaterThan(0);
      return calls.length;
    });
    expect(latestFiltered).toBeGreaterThan(0);

    // Wait until latest catalog call (#3) is issued, then resolve it
    await waitFor(() => expect(catalogCallCount).toBeGreaterThanOrEqual(3));
    latestCatalogReq.resolve(
      jsonResponse({
        ...mockTreeResponse,
        nodes: [{ ...mockNodeNumpy, id: 'latest_cat', title: '最新目录节点' }],
        edges: [],
      }),
    );

    // Stale filtered request fails late and stale catalog (#2) resolves late
    pythonReq.reject(new Error('旧领域请求失败'));
    staleCatalogReq.resolve(
      jsonResponse({
        ...mockTreeResponse,
        nodes: [{ ...mockNodeFft, id: 'stale_cat', title: '过期目录节点' }],
        edges: [],
      }),
    );

    await waitFor(() => {
      expect(screen.queryByText(/旧领域请求失败/)).not.toBeInTheDocument();
    });

    // Open New Node modal to confirm prerequisite selector uses latest catalog, not stale catalog
    await user.click(screen.getByRole('button', { name: /新增节点/ }));
    const formDialog = await screen.findByRole('dialog', { name: '新增知识节点' });
    expect(await within(formDialog).findByText('最新目录节点')).toBeInTheDocument();
    expect(within(formDialog).queryByText('过期目录节点')).not.toBeInTheDocument();
  });

  it('shows empty state when filtered tree has no matching nodes and allows clearing filters', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('priority=advanced')) {
        return jsonResponse({
          ...mockTreeResponse,
          nodes: [],
          edges: [],
        });
      }
      return jsonResponse(mockTreeResponse);
    });

    const user = userEvent.setup();
    render(<KnowledgeTreePage />);
    expect(await screen.findByText('傅里叶变换与频谱直觉')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('按优先级筛选'), 'advanced');
    expect(await screen.findByText('没有匹配的知识节点')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: '清除筛选' })[0]);
    await waitFor(() => {
      expect(screen.getByText('傅里叶变换与频谱直觉')).toBeInTheDocument();
    });
  });

  it('M2-FE-UX1: groups built-in 8 BCI domains into 4 phased roadmap stages with progress and duration', async () => {
    const builtinDomains = [
      { id: 'python_sci', name: 'Python 科学计算', description: '', sort_order: 10, node_count: 1, mastered_count: 1 },
      { id: 'math_foundations', name: '数学直觉', description: '', sort_order: 20, node_count: 1, mastered_count: 0 },
      { id: 'dsp', name: '数字信号处理', description: '', sort_order: 30, node_count: 1, mastered_count: 0 },
      { id: 'eeg_bci', name: 'EEG 与 BCI', description: '', sort_order: 40, node_count: 1, mastered_count: 1 },
      { id: 'ml_dl', name: '机器学习与深度学习', description: '', sort_order: 50, node_count: 1, mastered_count: 0 },
      { id: 'pytorch', name: 'PyTorch 实战', description: '', sort_order: 60, node_count: 1, mastered_count: 0 },
      { id: 'transformer_pretrain', name: 'Transformer 预训练', description: '', sort_order: 70, node_count: 1, mastered_count: 0 },
      { id: 'labram_repro', name: 'LaBraM 复现', description: '', sort_order: 80, node_count: 1, mastered_count: 0 },
    ];
    const builtinNodes = builtinDomains.map((d, idx) => ({
      ...mockNodeNumpy,
      id: `node_${d.id}`,
      domain_id: d.id,
      title: `节点_${d.id}`,
      estimated_minutes: 60 + idx * 10,
      mastery_status: idx === 0 || idx === 3 ? ('mastered' as const) : ('not_started' as const),
      prerequisite_ids: [],
      unmet_prerequisites: [],
      sort_order: idx * 10,
    }));

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).startsWith('/api/v1/tree')) {
        return jsonResponse({
          ...mockTreeResponse,
          domains: builtinDomains,
          nodes: builtinNodes,
          edges: [],
        });
      }
      return jsonResponse({});
    });

    render(<KnowledgeTreePage />);

    const s1 = await screen.findByRole('region', { name: '阶段 1 打好工具与数学直觉' });
    const s2 = screen.getByRole('region', { name: '阶段 2 看懂脑电波与信号' });
    const s3 = screen.getByRole('region', { name: '阶段 3 机器学习与 PyTorch 动手练' });
    const s4 = screen.getByRole('region', { name: '阶段 4 读懂 Transformer 与 LaBraM 复现' });

    expect(within(s1).getByText('已掌握 1 / 2')).toBeInTheDocument();
    expect(within(s1).getByText(/预计总时长 2 小时 10 分钟/)).toBeInTheDocument();
    expect(within(s1).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    expect(within(s1).getByText('节点_python_sci')).toBeInTheDocument();
    expect(within(s1).getByText('节点_math_foundations')).toBeInTheDocument();

    expect(within(s2).getByText('已掌握 1 / 2')).toBeInTheDocument();
    expect(within(s2).getByText('节点_dsp')).toBeInTheDocument();
    expect(within(s2).getByText('节点_eeg_bci')).toBeInTheDocument();

    expect(within(s3).getByText('已掌握 0 / 2')).toBeInTheDocument();
    expect(within(s3).getByText('节点_ml_dl')).toBeInTheDocument();
    expect(within(s3).getByText('节点_pytorch')).toBeInTheDocument();

    expect(within(s4).getByText('已掌握 0 / 2')).toBeInTheDocument();
    expect(within(s4).getByText('节点_transformer_pretrain')).toBeInTheDocument();
    expect(within(s4).getByText('节点_labram_repro')).toBeInTheDocument();
  });

  it('M2-FE-UX1: gracefully groups custom imported domains by sort_order and keeps orphan nodes', async () => {
    const customDomains = [
      { id: 'custom_b', name: '自定义领域 B', description: '', sort_order: 20, node_count: 1, mastered_count: 0 },
      { id: 'custom_a', name: '自定义领域 A', description: '', sort_order: 10, node_count: 1, mastered_count: 0 },
      { id: 'custom_c', name: '自定义领域 C', description: '', sort_order: 30, node_count: 1, mastered_count: 0 },
    ];
    const customNodes = [
      { ...mockNodeNumpy, id: 'n_a', domain_id: 'custom_a', title: '自定义节点 A', mastery_status: 'not_started' as const },
      { ...mockNodeNumpy, id: 'n_b', domain_id: 'custom_b', title: '自定义节点 B', mastery_status: 'not_started' as const },
      { ...mockNodeNumpy, id: 'n_c', domain_id: 'custom_c', title: '自定义节点 C', mastery_status: 'not_started' as const },
      { ...mockNodeNumpy, id: 'n_orphan', domain_id: 'missing_domain', title: '孤立自定义节点', mastery_status: 'not_started' as const },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).startsWith('/api/v1/tree')) {
        return jsonResponse({
          ...mockTreeResponse,
          domains: customDomains,
          nodes: customNodes,
          edges: [],
        });
      }
      return jsonResponse({});
    });

    render(<KnowledgeTreePage />);

    const stage1 = await screen.findByRole('region', { name: '阶段 1 自定义领域 A · 自定义领域 B' });
    const stage2 = screen.getByRole('region', { name: '阶段 2 自定义领域 C' });
    const stage3 = screen.getByRole('region', { name: '阶段 3 其他领域' });

    expect(within(stage1).getByText('自定义节点 A')).toBeInTheDocument();
    expect(within(stage1).getByText('自定义节点 B')).toBeInTheDocument();
    expect(within(stage2).getByText('自定义节点 C')).toBeInTheDocument();
    expect(within(stage3).getByText('孤立自定义节点')).toBeInTheDocument();
  });

  it('M2-FE-UX1: shows ready-to-start badge only on unmastered nodes with zero unmet prerequisites and gentle warning otherwise', async () => {
    const nodes = [
      { ...mockNodeNumpy, id: 'n_mastered', title: '已掌握节点', mastery_status: 'mastered' as const, unmet_prerequisites: [] },
      { ...mockNodeNumpy, id: 'n_in_progress', title: '学习中节点', mastery_status: 'in_progress' as const, unmet_prerequisites: [] },
      { ...mockNodeNumpy, id: 'n_ready_new', title: '可直接开始新节点', mastery_status: 'not_started' as const, unmet_prerequisites: [] },
      { ...mockNodeNumpy, id: 'n_ready_review', title: '可直接开始复习节点', mastery_status: 'review_needed' as const, unmet_prerequisites: [] },
      {
        ...mockNodeFft,
        id: 'n_has_unmet',
        title: '有未掌握前置节点',
        mastery_status: 'not_started' as const,
        unmet_prerequisites: [
          { id: 'n_ready_new', title: '可直接开始新节点', mastery_status: 'not_started' as const },
          { id: 'n_in_progress', title: '学习中节点', mastery_status: 'in_progress' as const },
        ],
      },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).startsWith('/api/v1/tree')) {
        return jsonResponse({ ...mockTreeResponse, nodes, edges: [] });
      }
      return jsonResponse({});
    });

    render(<KnowledgeTreePage />);
    await screen.findByText('可直接开始新节点');

    const masteredCard = screen.getByRole('button', { name: /已掌握节点/ });
    const inProgressCard = screen.getByRole('button', { name: /学习中节点/ });
    const readyNewCard = screen.getByRole('button', { name: /可直接开始新节点/ });
    const readyReviewCard = screen.getByRole('button', { name: /可直接开始复习节点/ });
    const unmetCard = screen.getByRole('button', { name: /有未掌握前置节点/ });

    expect(within(masteredCard).queryByText('可开始')).not.toBeInTheDocument();
    expect(within(inProgressCard).queryByText('可开始')).not.toBeInTheDocument();
    expect(within(readyNewCard).getByText('可开始')).toBeInTheDocument();
    expect(within(readyReviewCard).getByText('可开始')).toBeInTheDocument();
    expect(within(unmetCard).queryByText('可开始')).not.toBeInTheDocument();
    expect(within(unmetCard).getByText('建议先看 2 项')).toBeInTheDocument();
    expect(unmetCard).not.toBeDisabled();
  });

  it('M2-FE-UX1: toggles core winter mainline shortcut in sync with priority filter', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('priority=core')) {
        return jsonResponse({
          ...mockTreeResponse,
          nodes: [mockNodeNumpy],
          edges: [],
        });
      }
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse({
          ...mockTreeResponse,
          nodes: [
            mockNodeNumpy,
            { ...mockNodeFft, id: 'adv_node', title: '进阶拓展节点', priority: 'advanced' as const },
          ],
          edges: [],
        });
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    render(<KnowledgeTreePage />);
    expect(await screen.findByText('进阶拓展节点')).toBeInTheDocument();

    const coreToggle = screen.getByRole('button', { name: /只看寒假主线（核心必学）/ });
    expect(coreToggle).toHaveAttribute('aria-pressed', 'false');

    await user.click(coreToggle);
    expect(coreToggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('按优先级筛选')).toHaveValue('core');
    await waitFor(() => {
      expect(screen.queryByText('进阶拓展节点')).not.toBeInTheDocument();
    });
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('priority=core'))).toBe(true);

    await user.click(coreToggle);
    expect(coreToggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('按优先级筛选')).toHaveValue('');
    expect(await screen.findByText('进阶拓展节点')).toBeInTheDocument();
  });

  it('M2-FE-UX1: focuses upstream/downstream relations on demand, jumps via sticky bar, opens detail drawer, and clears focus', async () => {
    const nodeA = {
      ...mockNodeNumpy,
      id: 'node_a',
      title: '前置已掌握节点',
      mastery_status: 'mastered' as const,
      prerequisite_ids: [],
      unmet_prerequisites: [],
    };
    const nodeB = {
      ...mockNodeNumpy,
      id: 'node_b',
      title: '前置未掌握节点',
      mastery_status: 'in_progress' as const,
      prerequisite_ids: [],
      unmet_prerequisites: [],
    };
    const nodeCenter = {
      ...mockNodeFft,
      id: 'dsp_fft',
      title: '傅里叶变换与频谱直觉',
      mastery_status: 'not_started' as const,
      prerequisite_ids: ['node_a', 'node_b'],
      unmet_prerequisites: [{ id: 'node_b', title: '前置未掌握节点', mastery_status: 'in_progress' as const }],
    };
    const nodeNext = {
      ...mockNodeFft,
      id: 'node_next',
      title: 'EEG 频段分析',
      mastery_status: 'not_started' as const,
      prerequisite_ids: ['dsp_fft'],
      unmet_prerequisites: [{ id: 'dsp_fft', title: '傅里叶变换与频谱直觉', mastery_status: 'not_started' as const }],
    };
    const nodeUnrelated = {
      ...mockNodeNumpy,
      id: 'node_other',
      title: '无关节点',
      mastery_status: 'not_started' as const,
      prerequisite_ids: [],
      unmet_prerequisites: [],
    };

    const nodes = [nodeA, nodeB, nodeCenter, nodeNext, nodeUnrelated];
    const edges = [
      { source_id: 'node_a', target_id: 'dsp_fft' },
      { source_id: 'node_b', target_id: 'dsp_fft' },
      { source_id: 'dsp_fft', target_id: 'node_next' },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/v1/nodes/dsp_fft') {
        return jsonResponse(mockNodeFftDetail);
      }
      if (url === '/api/v1/nodes/node_next') {
        return jsonResponse({ ...mockNodeFftDetail, ...nodeNext });
      }
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse({ ...mockTreeResponse, nodes, edges });
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    render(<KnowledgeTreePage />);
    await screen.findByText('傅里叶变换与频谱直觉');

    const getCard = (id: string) =>
      document.querySelector(`[data-node-card="true"][data-node-id="${id}"]`) as HTMLElement;

    // Click 查关系 on center node
    const centerCard = getCard('dsp_fft');
    await user.click(within(centerCard).getByRole('button', { name: '查关系' }));

    const relationBar = screen.getByRole('region', { name: '当前节点上下游关系' });
    expect(within(relationBar).getByText('正在查看关系：傅里叶变换与频谱直觉')).toBeInTheDocument();

    // Verify highlights & roles
    expect(centerCard).toHaveAttribute('data-relation-role', 'focused');
    expect(within(centerCard).getByText('当前聚焦')).toBeInTheDocument();

    const cardA = getCard('node_a');
    expect(cardA).toHaveAttribute('data-relation-role', 'prereq');
    expect(cardA.className).toContain('border-emerald-500');
    expect(within(cardA).getByText('↑ 前置')).toBeInTheDocument();

    const cardB = getCard('node_b');
    expect(cardB).toHaveAttribute('data-relation-role', 'prereq');
    expect(cardB.className).toContain('border-dashed');
    expect(cardB.className).toContain('border-amber-500');
    expect(within(cardB).getByText('↑ 前置')).toBeInTheDocument();

    const cardNext = getCard('node_next');
    expect(cardNext).toHaveAttribute('data-relation-role', 'dependent');
    expect(cardNext.className).toContain('border-sky-500');
    expect(within(cardNext).getByText('↓ 解锁')).toBeInTheDocument();

    const cardOther = getCard('node_other');
    expect(cardOther).not.toHaveAttribute('data-relation-role');
    expect(cardOther.className).toContain('opacity-40');

    // Open detail drawer from sticky bar
    await user.click(within(relationBar).getByRole('button', { name: '打开详情' }));
    const dialog = await screen.findByRole('dialog', { name: '知识节点详情' });
    expect(within(dialog).getByText('傅里叶变换与频谱直觉')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '关闭节点详情' }));

    // Jump focus to dependent node via sticky bar pill
    await user.click(within(relationBar).getByRole('button', { name: /EEG 频段分析/ }));
    expect(within(relationBar).getByText('正在查看关系：EEG 频段分析')).toBeInTheDocument();
    expect(getCard('node_next')).toHaveAttribute('data-relation-role', 'focused');
    expect(getCard('dsp_fft')).toHaveAttribute('data-relation-role', 'prereq');

    // Clear focus from sticky bar
    await user.click(within(relationBar).getByRole('button', { name: '取消聚焦' }));
    expect(screen.queryByRole('region', { name: '当前节点上下游关系' })).not.toBeInTheDocument();
    expect(getCard('node_other').className).not.toContain('opacity-40');
  });

  it('M2-FE-UX1-R1 / M2-UX1-P2-1: clears focused node when filtered out so relation bar does not resurrect and clicking 查关系 does not open detail drawer', async () => {
    const coreNode = {
      ...mockNodeNumpy,
      id: 'core_node',
      title: '核心主线节点',
      priority: 'core' as const,
      prerequisite_ids: [],
      unmet_prerequisites: [],
    };
    const advNode = {
      ...mockNodeFft,
      id: 'adv_node',
      title: '进阶非核心节点',
      priority: 'advanced' as const,
      prerequisite_ids: ['core_node'],
      unmet_prerequisites: [],
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('priority=core')) {
        return jsonResponse({
          ...mockTreeResponse,
          nodes: [coreNode],
          edges: [],
        });
      }
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse({
          ...mockTreeResponse,
          nodes: [coreNode, advNode],
          edges: [{ source_id: 'core_node', target_id: 'adv_node' }],
        });
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    render(<KnowledgeTreePage />);
    expect(await screen.findByText('进阶非核心节点')).toBeInTheDocument();

    const getCard = (id: string) =>
      document.querySelector(`[data-node-card="true"][data-node-id="${id}"]`) as HTMLElement;

    const advCard = getCard('adv_node');
    await user.click(within(advCard).getByRole('button', { name: '查关系' }));

    expect(screen.queryByRole('dialog', { name: '知识节点详情' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).startsWith('/api/v1/nodes/'))).toBe(false);

    const relationBar = screen.getByRole('region', { name: '当前节点上下游关系' });
    expect(within(relationBar).getByText('正在查看关系：进阶非核心节点')).toBeInTheDocument();
    expect(advCard).toHaveAttribute('data-relation-role', 'focused');

    const coreToggle = screen.getByRole('button', { name: /只看寒假主线（核心必学）/ });
    await user.click(coreToggle);
    expect(coreToggle).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => {
      expect(screen.queryByText('进阶非核心节点')).not.toBeInTheDocument();
    });
    expect(screen.queryByRole('region', { name: '当前节点上下游关系' })).not.toBeInTheDocument();

    await user.click(coreToggle);
    expect(coreToggle).toHaveAttribute('aria-pressed', 'false');
    expect(await screen.findByText('进阶非核心节点')).toBeInTheDocument();

    expect(screen.queryByRole('region', { name: '当前节点上下游关系' })).not.toBeInTheDocument();
    expect(getCard('adv_node')).not.toHaveAttribute('data-relation-role');
    expect(getCard('core_node')).not.toHaveAttribute('data-relation-role');
    expect(getCard('adv_node').className).not.toContain('opacity-40');
    expect(getCard('core_node').className).not.toContain('opacity-40');
  });

  it('M2-UX1-R1-P2-1: clips horizontal overflow on html and body for sticky bars', () => {
    const globalCss: string = readFileSync(fileURLToPath(new NodeURL("../index.css", import.meta.url)), "utf8");
    const rule = globalCss.match(/\bhtml\s*,\s*body\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toMatch(/overflow-x\s*:\s*clip\b/);
    expect(rule).not.toMatch(/overflow-x\s*:\s*hidden\b/);
  });

  it('M2-FE-UX1-R1 / M2-UX1-P2-2 & M2-UX1-P2-3: uses overflow-x-clip in Layout, desktop-only lg:sticky relation bar, min-w-0 grid columns, and min-w-[44px] jump buttons', async () => {
    const prereqNode = {
      ...mockNodeNumpy,
      id: 'n_pre',
      title: 'A',
      priority: 'core' as const,
      prerequisite_ids: [],
      unmet_prerequisites: [],
    };
    const centerNode = {
      ...mockNodeFft,
      id: 'n_mid',
      title: '核心中间节点',
      priority: 'core' as const,
      prerequisite_ids: ['n_pre'],
      unmet_prerequisites: [],
    };
    const depNode = {
      ...mockNodeFft,
      id: 'n_dep',
      title: 'B',
      priority: 'core' as const,
      prerequisite_ids: ['n_mid'],
      unmet_prerequisites: [],
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).startsWith('/api/v1/tree')) {
        return jsonResponse({
          ...mockTreeResponse,
          nodes: [prereqNode, centerNode, depNode],
          edges: [
            { source_id: 'n_pre', target_id: 'n_mid' },
            { source_id: 'n_mid', target_id: 'n_dep' },
          ],
        });
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    const { container } = render(
      <Layout currentRoute="tree" onNavigate={vi.fn()} health={null} healthError={false}>
        <KnowledgeTreePage />
      </Layout>,
    );

    expect(container.firstElementChild).toHaveClass('overflow-x-clip');
    expect(container.firstElementChild).not.toHaveClass('overflow-x-hidden');

    expect(await screen.findByText('核心中间节点')).toBeInTheDocument();
    const centerCard = document.querySelector(
      '[data-node-card="true"][data-node-id="n_mid"]',
    ) as HTMLElement;
    await user.click(within(centerCard).getByRole('button', { name: '查关系' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const relationBar = screen.getByRole('region', { name: '当前节点上下游关系' });
    expect(relationBar).toHaveClass('lg:sticky', 'lg:top-2', 'z-20');
    expect(relationBar.classList.contains('sticky')).toBe(false);
    expect(relationBar.classList.contains('top-2')).toBe(false);

    const grid = relationBar.querySelector('.grid');
    expect(grid).not.toBeNull();
    expect(grid!.children[0]).toHaveClass('min-w-0');
    expect(grid!.children[1]).toHaveClass('min-w-0');

    const prereqBtn = within(relationBar).getByRole('button', { name: /↑\s*A/ });
    const depBtn = within(relationBar).getByRole('button', { name: /↓\s*B/ });
    expect(prereqBtn).toHaveClass('min-w-[44px]', 'min-h-[44px]');
    expect(depBtn).toHaveClass('min-w-[44px]', 'min-h-[44px]');
  });
});

describe('M1-P2-005: drawer session isolation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ['PATCH', true],
    ['PATCH', false],
    ['DELETE', true],
    ['DELETE', false],
    ['retry', true],
    ['retry', false],
  ] as const)('ignores late %s (success=%s) after switching nodes', async (operation, success) => {
    const pending = createDeferred<Response>();
    const failure = () => jsonResponse({ error: { code: 'CONFLICT', message: '旧节点请求失败' } }, 409);
    let reads = 0;
    let treeReads = 0;
    let started = false;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) {
        treeReads++;
        return jsonResponse(mockTreeResponse);
      }
      if (url === '/api/v1/nodes/' + mockNodeNumpy.id) {
        return jsonResponse({ ...mockNodeFftDetail, ...mockNodeNumpy });
      }
      if (url === '/api/v1/nodes/dsp_fft') {
        if (operation === 'retry' && reads++ === 0) return failure();
        if (operation !== 'retry' && init?.method !== operation) return jsonResponse(mockNodeFftDetail);
        started = true;
        return pending.promise;
      }
      throw new Error(url);
    });

    const user = userEvent.setup();
    render(<KnowledgeTreePage />);
    await user.click(await screen.findByText(mockNodeFft.title));
    const drawer = () => within(screen.getByRole('dialog'));
    const button = (name: string) => drawer().getByRole('button', { name });
    if (operation === 'retry') {
      await user.click(await drawer().findByText('重试'));
    } else {
      await drawer().findByText(mockNodeFft.title);
      if (operation === 'DELETE') await user.click(button('删除节点'));
      await user.click(button(operation === 'DELETE' ? '确认删除' : '学习中'));
    }
    expect(started).toBe(true);
    await user.click(button('关闭节点详情'));
    await user.click(screen.getByText(mockNodeNumpy.title));
    await drawer().findByText(mockNodeNumpy.title);
    if (operation === 'DELETE') {
      await user.click(button('删除节点'));
      expect.soft(drawer().queryByText('删除中…')).toBeNull();
    }
    expect.soft(button('学习中').hasAttribute('disabled')).toBe(false);
    const before = treeReads;
    await act(async () => {
      pending.resolve(success
        ? jsonResponse({ ...mockNodeFftDetail, warning: '旧节点警告' })
        : failure());
    });
    if (success && operation !== 'retry') expect(treeReads).toBeGreaterThan(before);
    if (success && operation === 'DELETE') expect(screen.getByText(/已删除节点 dsp_fft/)).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeInTheDocument();
    expect(drawer().queryByText(/旧节点请求失败|旧节点警告/)).toBeNull();
    expect(drawer().getByText(mockNodeNumpy.title)).toBeVisible();
  });

  it.each([
    ['PATCH', true],
    ['PATCH', false],
    ['DELETE', false],
  ] as const)(
    'ignores late %s (success=%s) after closing and reopening the same node',
    async (operation, success) => {
      const pending = createDeferred<Response>();
      const failure = () =>
        jsonResponse({ error: { code: 'CONFLICT', message: '旧会话请求失败' } }, 409);
      let treeReads = 0;
      let started = false;

      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.startsWith('/api/v1/tree')) {
          treeReads++;
          return jsonResponse(mockTreeResponse);
        }
        if (url === '/api/v1/nodes/dsp_fft') {
          if (init?.method === operation) {
            started = true;
            return pending.promise;
          }
          return jsonResponse(mockNodeFftDetail);
        }
        throw new Error(`Unexpected URL: ${url}`);
      });

      const user = userEvent.setup();
      render(<KnowledgeTreePage />);
      await user.click(await screen.findByText(mockNodeFft.title));
      const drawer = () => within(screen.getByRole('dialog', { name: '知识节点详情' }));
      const button = (name: string) => drawer().getByRole('button', { name });

      await drawer().findByText(mockNodeFft.title);
      if (operation === 'DELETE') await user.click(button('删除节点'));
      await user.click(button(operation === 'DELETE' ? '确认删除' : '学习中'));
      expect(started).toBe(true);

      // Close and reopen the SAME node before old request resolves
      await user.click(button('关闭节点详情'));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await user.click(screen.getByText(mockNodeFft.title));
      await drawer().findByText(mockNodeFft.title);

      if (operation === 'DELETE') {
        await user.click(button('删除节点'));
        expect(drawer().queryByText('删除中…')).toBeNull();
        expect(button('确认删除')).not.toBeDisabled();
      }
      expect(button('学习中')).not.toBeDisabled();

      const beforeTreeReads = treeReads;
      await act(async () => {
        pending.resolve(
          success
            ? jsonResponse({
                ...mockNodeFftDetail,
                mastery_status: 'in_progress',
                warning: '旧会话警告残留',
              })
            : failure(),
        );
      });

      if (success && operation === 'PATCH') {
        await waitFor(() => expect(treeReads).toBeGreaterThan(beforeTreeReads));
      }
      expect(screen.getByRole('dialog', { name: '知识节点详情' })).toBeInTheDocument();
      expect(drawer().queryByText(/旧会话请求失败|旧会话警告残留/)).toBeNull();
      expect(drawer().getByRole('button', { name: '学习中' })).not.toBeDisabled();
      if (operation === 'DELETE') {
        expect(drawer().getByRole('button', { name: '确认删除' })).not.toBeDisabled();
      }
    },
  );

  it.each([
    ['PATCH', true],
    ['PATCH', false],
    ['DELETE', false],
  ] as const)(
    'does not clear pending disabled state on new node when stale %s (success=%s) from previous node settles',
    async (operation, success) => {
      const oldPending = createDeferred<Response>();
      const newPending = createDeferred<Response>();
      const failure = () =>
        jsonResponse({ error: { code: 'CONFLICT', message: '旧节点错误' } }, 409);

      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.startsWith('/api/v1/tree')) {
          return jsonResponse(mockTreeResponse);
        }
        if (url === '/api/v1/nodes/dsp_fft') {
          if (init?.method === operation) return oldPending.promise;
          return jsonResponse(mockNodeFftDetail);
        }
        if (url === '/api/v1/nodes/' + mockNodeNumpy.id) {
          if (init?.method === operation) return newPending.promise;
          return jsonResponse({ ...mockNodeFftDetail, ...mockNodeNumpy });
        }
        throw new Error(`Unexpected URL: ${url}`);
      });

      const user = userEvent.setup();
      render(<KnowledgeTreePage />);
      await user.click(await screen.findByText(mockNodeFft.title));
      const drawer = () => within(screen.getByRole('dialog', { name: '知识节点详情' }));
      const button = (name: string) => drawer().getByRole('button', { name });

      // Start write on node A
      await drawer().findByText(mockNodeFft.title);
      if (operation === 'DELETE') await user.click(button('删除节点'));
      await user.click(button(operation === 'DELETE' ? '确认删除' : '学习中'));

      // Switch to node B and start a pending write on node B
      await user.click(button('关闭节点详情'));
      await user.click(screen.getByText(mockNodeNumpy.title));
      await drawer().findByText(mockNodeNumpy.title);
      if (operation === 'DELETE') await user.click(button('删除节点'));
      await user.click(button(operation === 'DELETE' ? '确认删除' : '学习中'));

      const pendingBtnLabel = operation === 'DELETE' ? '删除中…' : '学习中';
      expect(button(pendingBtnLabel)).toBeDisabled();

      // Now old node A write settles — node B MUST stay disabled!
      await act(async () => {
        oldPending.resolve(
          success
            ? jsonResponse({ ...mockNodeFftDetail, warning: '旧节点警告' })
            : failure(),
        );
      });

      expect(button(pendingBtnLabel)).toBeDisabled();
      expect(drawer().queryByText(/旧节点错误|旧节点警告/)).toBeNull();

      // Now settle node B's own write — disabled state should release
      await act(async () => {
        newPending.resolve(
          success
            ? jsonResponse({ ...mockNodeFftDetail, ...mockNodeNumpy, warning: null })
            : jsonResponse({ error: { code: 'CONFLICT', message: '新节点错误' } }, 409),
        );
      });

      await waitFor(() => {
        expect(
          button(operation === 'DELETE' ? '确认删除' : '学习中'),
        ).not.toBeDisabled();
      });
    },
  );
});
