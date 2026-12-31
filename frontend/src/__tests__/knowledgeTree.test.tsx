import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KnowledgeTreePage } from '../pages/KnowledgeTreePage';
import { jsonResponse, mockNodeFftDetail, mockTreeResponse } from './fixtures';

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

    // Wait for list view nodes
    expect(await screen.findByText('傅里叶变换与频谱直觉')).toBeInTheDocument();
    expect(screen.getByText('NumPy 数组与向量化')).toBeInTheDocument();

    // Switch to Graph view and verify node button exists
    await user.click(screen.getByRole('button', { name: /图谱视图/ }));
    expect(screen.getByRole('button', { name: /放大图谱/ })).toBeInTheDocument();

    // Click node to open detail drawer
    await user.click(screen.getByRole('button', { name: /傅里叶变换与频谱直觉/ }));

    const dialog = await screen.findByRole('dialog', { name: '知识节点详情' });
    // Verify all 10 teaching fields are rendered inside drawer
    expect(within(dialog).getByText('傅里叶变换与频谱直觉')).toBeInTheDocument(); // 1 title
    expect(within(dialog).getByText(/把起伏的时间波形拆解成不同快慢频率成分的配方/)).toBeInTheDocument(); // 2 plain_intro
    expect(within(dialog).getByText(/EEG 原始波形肉眼难辨/)).toBeInTheDocument(); // 3 why_learn
    expect(within(dialog).getByText(/用来观察 alpha\(8-13Hz\)/)).toBeInTheDocument(); // 4 bci_connection
    expect(within(dialog).getAllByText(/向量、矩阵与点积直觉/).length).toBeGreaterThanOrEqual(1); // 5 prerequisite_ids
    expect(within(dialog).getByText('功率谱密度 PSD')).toBeInTheDocument(); // 6 learning_topics
    expect(within(dialog).getByText('3Blue1Brown：形象理解傅里叶变换')).toBeInTheDocument(); // 7 recommended_resources
    expect(within(dialog).getByText(/能解释采样率 Fs 为什么决定了可见的最高频率/)).toBeInTheDocument(); // 8 mastery_criteria
    expect(within(dialog).getByText(/合成 10Hz\+30Hz 正弦波并画出 FFT 幅值谱/)).toBeInTheDocument(); // 9 practice_tasks
    expect(within(dialog).getByText(/预计 2 小时/)).toBeInTheDocument(); // 10 estimated_minutes

    // Unmet prerequisite reminder is shown AND action buttons remain enabled
    expect(within(dialog).getByText(/温和提醒：有 1 个前置知识尚未掌握/)).toBeInTheDocument();
    const masteryBtn = within(dialog).getByRole('button', { name: '学习中' });
    const createTaskBtn = within(dialog).getByRole('button', { name: /创建今日任务/ });
    const logStudyBtn = within(dialog).getByRole('button', { name: /记录学习时长/ });
    expect(masteryBtn).not.toBeDisabled();
    expect(createTaskBtn).not.toBeDisabled();
    expect(logStudyBtn).not.toBeDisabled();

    // Changing mastery status succeeds despite unmet prerequisite and shows backend warning
    await user.click(masteryBtn);
    expect(
      await within(dialog).findByText(/当前节点存在未掌握的前置知识，建议留意补全/),
    ).toBeInTheDocument();

    // Ensure all requests used relative /api/v1 URLs
    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls.every((u) => u.startsWith('/api/v1/'))).toBe(true);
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
