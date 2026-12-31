import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('renders filters, switches between list and graph view, and shows all 10 teaching fields with non-blocking unmet prerequisites', async () => {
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

    await user.click(screen.getByRole('button', { name: /图谱视图/ }));
    expect(screen.getByRole('button', { name: /放大图谱/ })).toBeInTheDocument();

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
