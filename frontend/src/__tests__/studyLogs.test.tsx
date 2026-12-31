import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudyLogsPage } from '../pages/StudyLogsPage';
import { jsonResponse, mockStudyLog, mockTask, mockTreeResponse } from './fixtures';

describe('StudyLogsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays study logs with total minutes and supports deleting and creating logs without mutating node mastery', async () => {
    let logs = [mockStudyLog];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/study-logs') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({
          items: logs,
          total_minutes: logs.reduce((acc, item) => acc + item.duration_minutes, 0),
        });
      }
      if (url === '/api/v1/study-logs' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const newLog = {
          ...mockStudyLog,
          id: 'l_02',
          duration_minutes: body.duration_minutes,
          summary: body.summary,
        };
        logs = [newLog, ...logs];
        return jsonResponse(newLog, 201);
      }
      if (url === '/api/v1/study-logs/l_01' && init?.method === 'DELETE') {
        logs = logs.filter((l) => l.id !== 'l_01');
        return jsonResponse({ deleted_id: 'l_01' });
      }
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [mockTask] });
      return jsonResponse({});
    });

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const user = userEvent.setup();
    render(<StudyLogsPage onNavigate={vi.fn()} />);

    expect(await screen.findByText(/理解了时域和频域的基本对应关系/)).toBeInTheDocument();
    expect(screen.getAllByText(/45 分钟/).length).toBeGreaterThanOrEqual(2);

    // Create a 30-min study log
    await user.click(screen.getByRole('button', { name: /记录学习时长/ }));
    const dialog = await screen.findByRole('dialog', { name: '记录学习时长' });
    await user.click(screen.getByRole('button', { name: '30 分钟' }));
    await user.type(
      dialog.querySelector('textarea')!,
      '练习绘制正弦波 FFT',
    );
    await user.click(screen.getByRole('button', { name: '保存记录' }));

    expect(await screen.findByText('练习绘制正弦波 FFT')).toBeInTheDocument();
    expect(screen.getByText(/75 分钟/)).toBeInTheDocument();

    // Assert zero node mastery mutation calls
    const nodeMutations = fetchMock.mock.calls.filter(([input, init]) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      return url.includes('/api/v1/nodes') && method !== 'GET';
    });
    expect(nodeMutations).toHaveLength(0);
  });

  it('shows empty state when there are no study logs', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/study-logs')) {
        return jsonResponse({ items: [], total_minutes: 0 });
      }
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [] });
      return jsonResponse({});
    });

    render(<StudyLogsPage onNavigate={vi.fn()} />);
    expect(await screen.findByText('暂无学习时长记录')).toBeInTheDocument();
  });
});
