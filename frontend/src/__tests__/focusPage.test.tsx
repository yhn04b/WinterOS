import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusPage } from '../pages/FocusPage';
import {
  jsonResponse,
  mockFocusSessionDone,
  mockFocusSessionRunning,
  mockStudyLog,
  mockTask,
  mockTreeResponse,
} from './fixtures';

describe('FocusPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('starts pomodoro session, finishes with explicit no-mastery-change notice, and never PATCHes node', async () => {
    let activeSession = null as typeof mockFocusSessionRunning | null;
    let items = [mockFocusSessionDone];

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [mockTask] });
      if (url.startsWith('/api/v1/focus-sessions') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ items, active_session: activeSession });
      }
      if (url === '/api/v1/focus-sessions/start' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        activeSession = {
          ...mockFocusSessionRunning,
          mode: body.mode,
          planned_minutes: body.planned_minutes,
          note: body.note ?? '',
        };
        items = [activeSession, ...items];
        return jsonResponse(activeSession, 201);
      }
      if (url === '/api/v1/focus-sessions/fs_01/finish' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const completed = {
          ...mockFocusSessionRunning,
          status: 'completed' as const,
          duration_minutes: body.duration_minutes,
          ended_at: '2026-12-31T20:30:00Z',
        };
        activeSession = null;
        items = [completed, mockFocusSessionDone];
        return jsonResponse({
          session: completed,
          study_log: {
            ...mockStudyLog,
            duration_minutes: body.duration_minutes,
            summary: body.summary ?? '',
          },
        });
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<FocusPage initialTask={mockTask.id} onNavigate={vi.fn()} />);
    expect(await screen.findByLabelText("关联每日任务（可选）")).toHaveValue(mockTask.id);

    expect(await screen.findByText('开始新的专注会话')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '45 分钟' }));
    await user.type(screen.getByLabelText('本次专注目标备注（可选）'), '精读 LaBraM 第 3 节');
    await user.click(screen.getByRole('button', { name: '开始专注' }));

    expect(await screen.findByTestId('focus-timer-display')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '番茄钟进度' })).toBeInTheDocument();

    // Finish modal
    await user.click(screen.getByRole('button', { name: '结束并记录学习时长' }));
    const dialog = await screen.findByRole('dialog', { name: '结束专注会话' });
    const minsInput = within(dialog).getByLabelText('实际分钟数（1–1440）*');
    await user.clear(minsInput);
    await user.type(minsInput, '30');
    await user.click(within(dialog).getByRole('button', { name: '确认完成并保存' }));

    expect(
      await screen.findByText(/已写入学习记录，未自动修改知识掌握状态/),
    ).toBeInTheDocument();

    const nodePatchCalls = fetchMock.mock.calls.filter(
      ([u, i]) => String(u).startsWith('/api/v1/nodes/') && i?.method === 'PATCH',
    );
    expect(nodePatchCalls).toHaveLength(0);
  });

  it('restores active_session on load and supports cancel without creating study log', async () => {
    let activeSession: typeof mockFocusSessionRunning | null = mockFocusSessionRunning;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [mockTask] });
      if (url.startsWith('/api/v1/focus-sessions') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ items: [mockFocusSessionRunning], active_session: activeSession });
      }
      if (url === '/api/v1/focus-sessions/fs_01/cancel' && init?.method === 'POST') {
        activeSession = null;
        return jsonResponse({ ...mockFocusSessionRunning, status: 'cancelled' });
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<FocusPage onNavigate={vi.fn()} />);

    expect(await screen.findByTestId('focus-timer-display')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '取消本次专注' }));
    expect(await screen.findByText(/已取消当前专注会话（未写入学习记录）/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText('开始新的专注会话')).toBeInTheDocument(),
    );
  });

  it('surfaces 409 CONFLICT error and keeps loadError separate from actionError', async () => {
    let fetchCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [] });
      if (url.startsWith('/api/v1/focus-sessions') && (!init?.method || init.method === 'GET')) {
        fetchCount++;
        if (fetchCount === 1) {
          return jsonResponse({ items: [], active_session: null });
        }
        return jsonResponse({
          items: [mockFocusSessionRunning],
          active_session: mockFocusSessionRunning,
        });
      }
      if (url === '/api/v1/focus-sessions/start' && init?.method === 'POST') {
        return jsonResponse(
          {
            error: {
              code: 'CONFLICT',
              message: '已有进行中的专注会话，请先结束或取消',
            },
          },
          409,
        );
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<FocusPage onNavigate={vi.fn()} />);
    expect(await screen.findByText('暂无专注记录')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '正计时（自由时长）' }));
    await user.click(screen.getByRole('button', { name: '开始专注' }));

    expect(await screen.findByText('CONFLICT')).toBeInTheDocument();
    expect(screen.getByText(/已有进行中的专注会话/)).toBeInTheDocument();
    // Auto-refreshes and restores active session
    expect(await screen.findByTestId('focus-timer-display')).toBeInTheDocument();
  });
});
