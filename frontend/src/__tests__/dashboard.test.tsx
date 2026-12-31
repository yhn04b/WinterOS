import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '../pages/DashboardPage';
import {
  jsonResponse,
  mockFocusSessionRunning,
  mockLearningAnalytics,
  mockOverview,
  mockTask,
  mockTreeResponse,
} from './fixtures';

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

  it('renders SVG analytics chart, range switcher (7/14/30d), papers summary, and active focus banner', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/progress/overview')) return jsonResponse(mockOverview);
      if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [mockTask] });
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/focus-sessions')) {
        return jsonResponse({
          items: [mockFocusSessionRunning],
          active_session: mockFocusSessionRunning,
        });
      }
      if (url.startsWith('/api/v1/analytics/learning')) {
        const parsed = new URL(url, 'http://test.local');
        const days = Number(parsed.searchParams.get('days') || '14');
        return jsonResponse({
          ...mockLearningAnalytics,
          days,
          total_minutes_in_range: days === 30 ? 0 : mockLearningAnalytics.total_minutes_in_range,
          daily_minutes: days === 30 ? [] : mockLearningAnalytics.daily_minutes,
        });
      }
      return jsonResponse({});
    });

    const onNavigate = vi.fn();
    const user = userEvent.setup();
    render(<DashboardPage onNavigate={onNavigate} />);

    expect(await screen.findByText(/有正在进行的番茄钟会话/)).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: '每日学习分钟柱状图' })).toBeInTheDocument();
    expect(screen.getByText(/连续学习 3 天/)).toBeInTheDocument();
    expect(screen.getByText(/科研文献阅读状态（5）/)).toBeInTheDocument();

    // Active focus banner shortcut
    await user.click(screen.getByRole('button', { name: /回到专注计时/ }));
    expect(onNavigate).toHaveBeenCalledWith('focus');

    // Switch to 7天
    await user.click(screen.getByRole('button', { name: '7天' }));
    expect(
      fetchMock.mock.calls.some(([u]) => String(u).includes('/analytics/learning?days=7')),
    ).toBe(true);

    // Switch to 30天 -> 0 minutes empty state
    await user.click(screen.getByRole('button', { name: '30天' }));
    expect(await screen.findByText('最近 30 天暂无学习时长记录')).toBeInTheDocument();
  });
});
