import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NodeDetailDrawer } from '../components/NodeDetailDrawer';
import {
  jsonResponse,
  mockDomains,
  mockNodeFft,
  mockNodeFftDetail,
  mockNodeNumpy,
  mockPaperLabram,
} from './fixtures';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('NodeDetailDrawer Markdown+KaTeX Notes & Linked Papers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete (window as unknown as Record<string, unknown>).__noteXss;
  });

  it('edits, saves note via PUT, renders KaTeX math, and never PATCHes node mastery_status', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/nodes/dsp_fft' && (!init?.method || init.method === 'GET')) {
        return jsonResponse({
          ...mockNodeFftDetail,
          note_md: '',
          note_updated_at: null,
          linked_papers: [mockPaperLabram],
        });
      }
      if (url === '/api/v1/nodes/dsp_fft/note' && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body));
        return jsonResponse({
          node_id: 'dsp_fft',
          content_md: body.content_md,
          updated_at: '2026-12-31T18:00:00Z',
        });
      }
      return jsonResponse({}, 404);
    });

    const onOpenPaper = vi.fn();
    const user = userEvent.setup();

    render(
      <NodeDetailDrawer
        nodeId="dsp_fft"
        domains={mockDomains}
        allNodes={[mockNodeNumpy, mockNodeFft]}
        onClose={vi.fn()}
        onSelectNode={vi.fn()}
        onNodeUpdated={vi.fn()}
        onNodeDeleted={vi.fn()}
        onEditNode={vi.fn()}
        onCreateTaskForNode={vi.fn()}
        onLogStudyForNode={vi.fn()}
        onOpenPaper={onOpenPaper}
      />,
    );

    const dialog = await screen.findByRole('dialog', { name: '知识节点详情' });
    const textarea = await within(dialog).findByLabelText('节点学习笔记 Markdown 内容');
    const saveBtn = within(dialog).getByRole('button', { name: '保存笔记' });
    expect(saveBtn).toBeDisabled();

    await user.type(textarea, '# 傅里叶笔记\n公式 $E = mc^2$');
    expect(within(dialog).getByText('有未保存修改')).toBeInTheDocument();
    expect(saveBtn).not.toBeDisabled();

    await user.click(saveBtn);
    await waitFor(() =>
      expect(within(dialog).getByText(/笔记已保存/)).toBeInTheDocument(),
    );

    const putCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/v1/nodes/dsp_fft/note' && init?.method === 'PUT',
    );
    expect(putCall).toBeTruthy();
    expect(JSON.parse(String(putCall![1]?.body))).toEqual({
      content_md: '# 傅里叶笔记\n公式 $E = mc^2$',
    });

    // Must NEVER call PATCH on node
    const patchCalls = fetchMock.mock.calls.filter(
      ([url, init]) =>
        String(url) === '/api/v1/nodes/dsp_fft' && init?.method === 'PATCH',
    );
    expect(patchCalls).toHaveLength(0);

    // Switch to preview and confirm Markdown + KaTeX rendering
    await user.click(within(dialog).getByRole('button', { name: '预览' }));
    const preview = within(dialog).getByTestId('node-note-preview');
    expect(within(preview).getByRole('heading', { name: '傅里叶笔记' })).toBeInTheDocument();
    expect(preview.querySelector('.katex')).not.toBeNull();

    // Linked paper navigation works
    await user.click(
      within(dialog).getByRole('button', { name: new RegExp(mockPaperLabram.title.slice(0, 20)) }),
    );
    expect(onOpenPaper).toHaveBeenCalledWith('p_01');
  });

  it('blocks XSS payloads (<script>, <img onerror>, and protocol-relative // links) in note preview', async () => {
    const xssPayload =
      '安全文本 <script>window.__noteXss = 1;</script> <img src="x" onerror="window.__noteXss = 2" /> [危险链接](//evil.example/payload) [安全锚点](#section)';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input) === '/api/v1/nodes/dsp_fft') {
        return jsonResponse({
          ...mockNodeFftDetail,
          note_md: xssPayload,
          note_updated_at: '2026-12-31T18:00:00Z',
        });
      }
      return jsonResponse({}, 404);
    });

    render(
      <NodeDetailDrawer
        nodeId="dsp_fft"
        domains={mockDomains}
        allNodes={[mockNodeNumpy, mockNodeFft]}
        onClose={vi.fn()}
        onSelectNode={vi.fn()}
        onNodeUpdated={vi.fn()}
        onNodeDeleted={vi.fn()}
        onEditNode={vi.fn()}
        onCreateTaskForNode={vi.fn()}
        onLogStudyForNode={vi.fn()}
      />,
    );

    const preview = await screen.findByTestId('node-note-preview');
    expect(preview.textContent).toContain('安全文本');
    expect(preview.querySelector('script')).toBeNull();
    expect(preview.querySelector('img[onerror]')).toBeNull();
    expect(within(preview).queryByRole('link', { name: '危险链接' })).toBeNull();
    expect(preview.textContent).toContain('危险链接');
    expect(within(preview).getByRole('link', { name: '安全锚点' })).toHaveAttribute(
      'href',
      '#section',
    );
    expect((window as unknown as Record<string, unknown>).__noteXss).toBeUndefined();
  });

  it('prompts on unsaved changes when leaving and isolates late note PUT across node switches', async () => {
    const oldPut = createDeferred<Response>();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/nodes/dsp_fft' && (!init?.method || init.method === 'GET')) {
        return jsonResponse({
          ...mockNodeFftDetail,
          note_md: '节点A原笔记',
          note_updated_at: '2026-12-31T10:00:00Z',
        });
      }
      if (url === '/api/v1/nodes/dsp_fft/note' && init?.method === 'PUT') {
        return oldPut.promise;
      }
      if (url === '/api/v1/nodes/python_numpy') {
        return jsonResponse({
          ...mockNodeFftDetail,
          ...mockNodeNumpy,
          note_md: '节点B独立笔记',
          note_updated_at: '2026-12-31T11:00:00Z',
        });
      }
      return jsonResponse({}, 404);
    });

    const onClose = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <NodeDetailDrawer
        nodeId="dsp_fft"
        domains={mockDomains}
        allNodes={[mockNodeNumpy, mockNodeFft]}
        onClose={onClose}
        onSelectNode={vi.fn()}
        onNodeUpdated={vi.fn()}
        onNodeDeleted={vi.fn()}
        onEditNode={vi.fn()}
        onCreateTaskForNode={vi.fn()}
        onLogStudyForNode={vi.fn()}
      />,
    );

    const dialog = await screen.findByRole('dialog', { name: '知识节点详情' });
    await within(dialog).findByText('节点A原笔记');
    await user.click(within(dialog).getByRole('button', { name: '编辑' }));
    const textarea = within(dialog).getByLabelText('节点学习笔记 Markdown 内容');
    await user.type(textarea, ' 新增未保存');

    // Attempt to close -> unsaved guard triggers
    await user.click(within(dialog).getByRole('button', { name: '关闭节点详情' }));
    expect(await within(dialog).findByRole('alertdialog', { name: '未保存笔记提醒' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Keep editing -> stays open
    await user.click(within(dialog).getByRole('button', { name: '继续编辑' }));
    expect(within(dialog).queryByRole('alertdialog')).toBeNull();

    // Start saving node A note (remains pending)
    await user.click(within(dialog).getByRole('button', { name: '保存笔记' }));
    expect(within(dialog).getByRole('button', { name: '保存中…' })).toBeDisabled();

    // Switch directly to node B while node A PUT is still in flight
    rerender(
      <NodeDetailDrawer
        nodeId="python_numpy"
        domains={mockDomains}
        allNodes={[mockNodeNumpy, mockNodeFft]}
        onClose={onClose}
        onSelectNode={vi.fn()}
        onNodeUpdated={vi.fn()}
        onNodeDeleted={vi.fn()}
        onEditNode={vi.fn()}
        onCreateTaskForNode={vi.fn()}
        onLogStudyForNode={vi.fn()}
      />,
    );

    expect(await within(dialog).findByText('节点B独立笔记')).toBeInTheDocument();

    // Old node A PUT resolves with stale content — must NOT pollute node B!
    await act(async () => {
      oldPut.resolve(
        jsonResponse({
          node_id: 'dsp_fft',
          content_md: '节点A过期保存内容',
          updated_at: '2026-12-31T19:00:00Z',
        }),
      );
    });

    expect(within(dialog).getByText('节点B独立笔记')).toBeInTheDocument();
    expect(within(dialog).queryByText('节点A过期保存内容')).toBeNull();
    expect(within(dialog).queryByText(/笔记已保存/)).toBeNull();
  });
});
