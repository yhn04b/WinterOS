import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '../pages/DashboardPage';
import { jsonResponse, mockOverview, mockTask, mockTreeResponse } from './fixtures';

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders KPI stats, separate core vs total progress bars, and domain navigation cards', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/progress/overview')) {
        return jsonResponse(mockOverview);
      }
      if (url.startsWith('/api/v1/tasks')) {
        return jsonResponse({ items: [mockTask] });
      }
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse(mockTreeResponse);
      }
      return jsonResponse({});
    });

    const onNavigate = vi.fn();
    const user = userEvent.setup();
    render(<DashboardPage onNavigate={onNavigate} />);

    expect(await screen.findByText('今日学习总览')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '核心必学进度' })).toHaveAttribute(
      'aria-valuenow',
      '31',
    );
    expect(screen.getByRole('progressbar', { name: '全部知识树进度' })).toHaveAttribute(
      'aria-valuenow',
      '20',
    );

    // Click domain card to jump to filtered tree
    await user.click(screen.getByRole('button', { name: /数字信号处理/ }));
    expect(onNavigate).toHaveBeenCalledWith('tree', { domain: 'dsp' });
  });

  it('renders backend error banner when overview request fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      jsonResponse(
        { error: { code: 'INTERNAL_ERROR', message: '统计服务暂不可用' } },
        500,
      ),
    );

    render(<DashboardPage onNavigate={vi.fn()} />);
    expect(await screen.findByText('统计服务暂不可用')).toBeInTheDocument();
    expect(screen.getByText('INTERNAL_ERROR')).toBeInTheDocument();
  });
});
