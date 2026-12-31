import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_PDF_SIZE_BYTES } from '../utils/format';
import {
  jsonResponse,
  mockNodeFft,
  mockNodeNumpy,
  mockPaperLabram,
  mockPaperNoPdf,
  mockTreeResponse,
} from './fixtures';

const mockLoadPdfJs = vi.fn();

vi.mock('../utils/pdfjs', () => ({
  loadPdfJs: () => mockLoadPdfJs(),
}));

import { PapersPage } from '../pages/PapersPage';

describe('PapersPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockLoadPdfJs.mockReset();
    delete (window as unknown as Record<string, unknown>).__paperXss;
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: () => ({}),
    });
  });

  it('filters papers, supports empty states, and creates/edits/deletes with minimal PATCH and explicit nulls', async () => {
    let items = [mockPaperLabram, mockPaperNoPdf];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse(mockTreeResponse);
      }
      if (url.startsWith('/api/v1/papers') && (!init?.method || init.method === 'GET')) {
        const parsed = new URL(url, 'http://test.local');
        const status = parsed.searchParams.get('reading_status');
        const q = parsed.searchParams.get('q');
        const tag = parsed.searchParams.get('tag');
        const nodeId = parsed.searchParams.get('node_id');
        let result = items;
        if (status) result = result.filter((p) => p.reading_status === status);
        if (nodeId) result = result.filter((p) => p.node_id === nodeId);
        if (tag) result = result.filter((p) => p.tags.includes(tag));
        if (q) result = result.filter((p) => p.title.toLowerCase().includes(q.toLowerCase()));
        return jsonResponse({ items: result });
      }
      if (url === '/api/v1/papers' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const created = {
          ...mockPaperNoPdf,
          ...body,
          id: 'p_new',
          node_title: body.node_id === 'dsp_fft' ? mockNodeFft.title : null,
          unmet_prerequisites:
            body.node_id === 'dsp_fft' ? mockNodeFft.unmet_prerequisites : [],
        };
        items = [created, ...items];
        return jsonResponse(created, 201);
      }
      if (url === '/api/v1/papers/p_01' && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body));
        const updated = {
          ...mockPaperLabram,
          ...body,
          node_title: body.node_id === null ? null : mockPaperLabram.node_title,
          unmet_prerequisites:
            body.node_id === null ? [] : mockPaperLabram.unmet_prerequisites,
        };
        items = items.map((p) => (p.id === 'p_01' ? updated : p));
        return jsonResponse(updated);
      }
      if (url === '/api/v1/papers/p_02' && init?.method === 'DELETE') {
        items = items.filter((p) => p.id !== 'p_02');
        return jsonResponse({ deleted_id: 'p_02' });
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<PapersPage onNavigate={vi.fn()} />);

    expect(await screen.findByText(mockPaperLabram.title)).toBeInTheDocument();
    expect(screen.getByText(mockPaperNoPdf.title)).toBeInTheDocument();
    // Non-blocking unmet prerequisite reminder shown
    expect(screen.getByText(/温和提醒：关联节点有 1 个前置知识尚未掌握/)).toBeInTheDocument();

    // Filter by reading_status -> read (empty match state)
    await user.selectOptions(screen.getByLabelText('按阅读状态筛选'), 'read');
    expect(await screen.findByText('没有匹配的科研文献')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: '清除筛选' })[0]);
    expect(await screen.findByText(mockPaperLabram.title)).toBeInTheDocument();

    // Filter by node_id
    await user.selectOptions(screen.getByLabelText('按关联节点筛选'), mockNodeNumpy.id);
    await waitFor(() =>
      expect(screen.queryByText(mockPaperLabram.title)).not.toBeInTheDocument(),
    );
    expect(screen.getByText(mockPaperNoPdf.title)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: '清除筛选' })[0]);
    expect(await screen.findByText(mockPaperLabram.title)).toBeInTheDocument();

    // Filter by tag click
    await user.click(screen.getByRole('button', { name: '#LaBraM' }));
    await waitFor(() =>
      expect(screen.queryByText(mockPaperNoPdf.title)).not.toBeInTheDocument(),
    );
    expect(screen.getByText(mockPaperLabram.title)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: '清除筛选' })[0]);
    expect(await screen.findByText(mockPaperNoPdf.title)).toBeInTheDocument();

    // Filter by search query q
    await user.type(screen.getByLabelText('搜索文献'), 'EEGNet');
    await waitFor(() =>
      expect(screen.queryByText(mockPaperLabram.title)).not.toBeInTheDocument(),
    );
    expect(screen.getByText(mockPaperNoPdf.title)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: '清除筛选' })[0]);
    expect(await screen.findByText(mockPaperLabram.title)).toBeInTheDocument();

    // Quick reading status change MUST NOT call node PATCH
    const labramCard = screen.getByTestId('paper-card-p_01');
    await user.click(within(labramCard).getByRole('button', { name: '已读' }));
    await waitFor(() =>
      expect(screen.getByText(/未修改节点掌握状态/)).toBeInTheDocument(),
    );
    const nodePatchCalls = fetchMock.mock.calls.filter(
      ([u, i]) => String(u).startsWith('/api/v1/nodes/') && i?.method === 'PATCH',
    );
    expect(nodePatchCalls).toHaveLength(0);

    // Edit with minimal PATCH and explicit node_id: null & year: null
    await user.click(screen.getByRole('button', { name: `编辑 ${mockPaperLabram.title}` }));
    const editDialog = await screen.findByRole('dialog', { name: '编辑文献' });
    await user.clear(within(editDialog).getByLabelText('发表年份'));
    await user.selectOptions(within(editDialog).getByLabelText('关联知识节点（可选）'), '');
    await user.click(within(editDialog).getByRole('button', { name: '保存文献' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '编辑文献' })).toBeNull(),
    );
    const patchCalls = fetchMock.mock.calls.filter(
      ([u, i]) => String(u) === '/api/v1/papers/p_01' && i?.method === 'PATCH',
    );
    const lastPatchBody = JSON.parse(String(patchCalls[patchCalls.length - 1][1]?.body));
    expect(lastPatchBody).toEqual({
      year: null,
      node_id: null,
    });

    // Create paper linked to unmet prereq node (gentle warning, non-blocking)
    await user.click(screen.getByRole('button', { name: '新增文献' }));
    const createDialog = await screen.findByRole('dialog', { name: '新增科研文献' });
    await user.type(within(createDialog).getByLabelText('文献标题 *'), 'New BCI Paper');
    await user.selectOptions(
      within(createDialog).getByLabelText('关联知识节点（可选）'),
      'dsp_fft',
    );
    expect(within(createDialog).getByText(/温和提示：所选节点存在 1 个未掌握前置知识/)).toBeInTheDocument();
    await user.click(within(createDialog).getByRole('button', { name: '添加文献' }));
    expect(await screen.findByText('New BCI Paper')).toBeInTheDocument();

    // Delete paper
    await user.click(screen.getByRole('button', { name: `删除 ${mockPaperNoPdf.title}` }));
    await waitFor(() =>
      expect(screen.queryByText(mockPaperNoPdf.title)).not.toBeInTheDocument(),
    );
  });

  it('blocks XSS in paper summary markdown rendering', async () => {
    const xssPaper = {
      ...mockPaperLabram,
      summary_md:
        '摘要文本 <script>window.__paperXss=1</script> <img src="x" onerror="window.__paperXss=2" />',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (String(input).startsWith('/api/v1/papers')) return jsonResponse({ items: [xssPaper] });
      return jsonResponse({}, 404);
    });

    render(<PapersPage onNavigate={vi.fn()} />);
    const card = await screen.findByTestId('paper-card-p_01');
    expect(card.textContent).toContain('摘要文本');
    expect(card.querySelector('script')).toBeNull();
    expect(card.querySelector('img[onerror]')).toBeNull();
    expect((window as unknown as Record<string, unknown>).__paperXss).toBeUndefined();
  });

  it('handles PDF upload 413/422 errors, oversized client warning, preview controls, and fallback link', async () => {
    const mockRender = vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));
    const mockGetPage = vi.fn(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
      render: mockRender,
    }));
    mockLoadPdfJs.mockResolvedValue({
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 3,
          getPage: mockGetPage,
          destroy: vi.fn(),
        }),
        destroy: vi.fn(),
      }),
    });

    let uploadMode: '413' | '422' | 'ok' = '422';
    let papersList = [mockPaperLabram, mockPaperNoPdf];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/papers') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ items: papersList });
      }
      if (url === '/api/v1/papers/p_02/pdf' && init?.method === 'POST') {
        if (uploadMode === '422') {
          return jsonResponse(
            {
              error: {
                code: 'VALIDATION_ERROR',
                message: '文件头不是有效的 PDF 魔数（%PDF-）',
              },
            },
            422,
          );
        }
        if (uploadMode === '413') {
          return jsonResponse(
            {
              error: {
                code: 'PAYLOAD_TOO_LARGE',
                message: 'PDF 文件超过 50 MiB 上限，已拒绝并清理临时文件',
              },
            },
            413,
          );
        }
        const updated = {
          ...mockPaperNoPdf,
          has_pdf: true,
          pdf_filename: 'eegnet.pdf',
          pdf_size_bytes: 1024,
          pdf_uploaded_at: '2026-12-31T19:00:00Z',
          pdf_url: '/api/v1/papers/p_02/pdf',
        };
        papersList = papersList.map((p) => (p.id === 'p_02' ? updated : p));
        return jsonResponse(updated);
      }
      if (url === '/api/v1/papers/p_01/pdf' && init?.method === 'POST') {
        const updated = {
          ...mockPaperLabram,
          pdf_filename: 'labram-v2.pdf',
          pdf_size_bytes: 2048,
        };
        papersList = papersList.map((p) => (p.id === 'p_01' ? updated : p));
        return jsonResponse(updated);
      }
      if (url === '/api/v1/papers/p_01/pdf' && init?.method === 'DELETE') {
        const updated = {
          ...mockPaperLabram,
          has_pdf: false,
          pdf_filename: null,
          pdf_size_bytes: null,
          pdf_uploaded_at: null,
          pdf_url: null,
        };
        papersList = papersList.map((p) => (p.id === 'p_01' ? updated : p));
        return jsonResponse(updated);
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<PapersPage onNavigate={vi.fn()} />);
    await screen.findByText(mockPaperNoPdf.title);

    const fileInput = screen.getByLabelText(`选择 ${mockPaperNoPdf.title} 的 PDF 文件`);

    // 422 error display
    uploadMode = '422';
    fireEvent.change(fileInput, {
      target: { files: [new File(['not a pdf'], 'fake.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByText(/文件头不是有效的 PDF 魔数/)).toBeInTheDocument();
    expect(screen.getByText('VALIDATION_ERROR')).toBeInTheDocument();

    // 413 backend error display
    uploadMode = '413';
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.4'], 'big.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByText(/PDF 文件超过 50 MiB 上限，已拒绝并清理临时文件/)).toBeInTheDocument();
    expect(screen.getByText('PAYLOAD_TOO_LARGE')).toBeInTheDocument();

    // Oversized client-side check (> 50 MiB)
    const oversized = new File(['x'], 'huge.pdf', { type: 'application/pdf' });
    Object.defineProperty(oversized, 'size', { value: MAX_PDF_SIZE_BYTES + 10 });
    fireEvent.change(fileInput, { target: { files: [oversized] } });
    expect(await screen.findByText(/超过单文件 50 MiB 上限/)).toBeInTheDocument();

    // Open PDF preview modal on mockPaperLabram
    await user.click(screen.getByRole('button', { name: '在线预览 PDF' }));
    const previewDialog = await screen.findByRole('dialog', { name: 'PDF 在线预览' });
    expect(await within(previewDialog).findByTestId('pdf-preview-canvas')).toBeInTheDocument();
    expect(within(previewDialog).getByText('1 / 3')).toBeInTheDocument();

    // Pagination & zoom buttons have >= 44x44 touch target classes
    const nextBtn = within(previewDialog).getByRole('button', { name: '下一页' });
    const zoomInBtn = within(previewDialog).getByRole('button', { name: '放大 PDF' });
    expect(nextBtn.className).toContain('min-h-[44px]');
    expect(nextBtn.className).toContain('min-w-[44px]');
    expect(zoomInBtn.className).toContain('min-h-[44px]');
    expect(zoomInBtn.className).toContain('min-w-[44px]');

    await user.click(nextBtn);
    expect(await within(previewDialog).findByText('2 / 3')).toBeInTheDocument();
    await user.click(zoomInBtn);
    expect(within(previewDialog).getByText('125%')).toBeInTheDocument();

    // Fallback relative-path link always present
    const fallbackLink = within(previewDialog).getByRole('link', { name: '新标签页打开原始 PDF' });
    expect(fallbackLink).toHaveAttribute('href', '/api/v1/papers/p_01/pdf');
    expect(fallbackLink).toHaveAttribute('target', '_blank');

    // Close preview and test load failure fallback UI
    await user.click(within(previewDialog).getByRole('button', { name: '关闭 PDF 预览' }));
    mockLoadPdfJs.mockRejectedValueOnce(new Error('worker load failed'));
    await user.click(screen.getByRole('button', { name: '在线预览 PDF' }));
    const errDialog = await screen.findByRole('dialog', { name: 'PDF 在线预览' });
    expect(await within(errDialog).findByText(/PDF 在线预览加载失败/)).toBeInTheDocument();
    expect(
      within(errDialog).getAllByRole('link', { name: '新标签页打开原始 PDF' }).length,
    ).toBeGreaterThanOrEqual(1);
    await user.click(within(errDialog).getByRole('button', { name: '关闭 PDF 预览' }));

    // Upload success on paper without PDF
    uploadMode = 'ok';
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-1.7'], 'eegnet.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByText('eegnet.pdf')).toBeInTheDocument();

    // Replace PDF on labram paper
    const labramFileInput = screen.getByLabelText(`选择 ${mockPaperLabram.title} 的 PDF 文件`);
    fireEvent.change(labramFileInput, {
      target: { files: [new File(['%PDF-1.7'], 'labram-v2.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByText('labram-v2.pdf')).toBeInTheDocument();

    // Delete PDF on labram paper
    const labramCard = screen.getByTestId('paper-card-p_01');
    await user.click(within(labramCard).getByRole('button', { name: '删除 PDF' }));
    await waitFor(() =>
      expect(within(labramCard).getByRole('button', { name: /上传 PDF/ })).toBeInTheDocument(),
    );
  });

  it('shows empty library state when no papers exist', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      return jsonResponse({ items: [] });
    });

    render(<PapersPage onNavigate={vi.fn()} />);
    expect(await screen.findByText('文献库暂无文献')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新增第一篇文献' })).toBeInTheDocument();
  });
});
