import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TasksPage } from '../pages/TasksPage';
import { jsonResponse, mockTask, mockTreeResponse } from './fixtures';

describe('TasksPage and Mastery Decoupling', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows unmet prerequisite hint, completes task with mastery_reminder banner, and NEVER calls node mutation endpoints', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tasks') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ items: [mockTask] });
      }
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse(mockTreeResponse);
      }
      if (url === '/api/v1/tasks/t_01' && init?.method === 'PATCH') {
        return jsonResponse({
          ...mockTask,
          status: 'done',
          completed_at: '2026-12-31T15:30:00Z',
          mastery_reminder: true,
        });
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'not found' } }, 404);
    });

    const onNavigate = vi.fn();
    const user = userEvent.setup();
    render(<TasksPage onNavigate={onNavigate} />);

    // Unmet prerequisite gentle hint is shown without blocking completion
    expect(await screen.findByText(/关联节点存在 1 个未掌握前置/)).toBeInTheDocument();
    const doneBtn = screen.getByRole('button', { name: /标为完成/ });
    expect(doneBtn).not.toBeDisabled();

    // Mark task done
    await user.click(doneBtn);

    // Gentle reminder banner appears explaining mastery status was NOT auto-updated
    expect(
      await screen.findByText(/已完成，但系统未自动修改掌握状态/),
    ).toBeInTheDocument();

    // Verify ZERO PATCH/PUT/POST calls to /api/v1/nodes/*
    const nodeMutations = fetchMock.mock.calls.filter(([input, init]) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      return url.includes('/api/v1/nodes') && method !== 'GET';
    });
    expect(nodeMutations).toHaveLength(0);

    // Navigating to node from reminder calls onNavigate('tree', { node: 'dsp_fft' })
    await user.click(screen.getByRole('button', { name: /前往查看掌握标准/ }));
    expect(onNavigate).toHaveBeenCalledWith('tree', { node: 'dsp_fft' });
  });

  it('renders empty state cleanly when there are no tasks', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tasks')) {
        return jsonResponse({ items: [] });
      }
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse(mockTreeResponse);
      }
      return jsonResponse({});
    });

    render(<TasksPage onNavigate={vi.fn()} />);
    expect(await screen.findByText(/暂无任务/)).toBeInTheDocument();
  });

  it('creates a new task via POST /api/v1/tasks using relative URL', async () => {
    let created = false;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/tasks' && init?.method === 'POST') {
        created = true;
        const body = JSON.parse(String(init.body));
        return jsonResponse({ ...mockTask, id: 't_new', title: body.title }, 201);
      }
      if (url.startsWith('/api/v1/tasks')) {
        return jsonResponse({ items: created ? [{ ...mockTask, id: 't_new', title: '复现 FFT 脚本' }] : [] });
      }
      return jsonResponse(mockTreeResponse);
    });

    const user = userEvent.setup();
    render(<TasksPage onNavigate={vi.fn()} />);

    await screen.findByText(/暂无任务/);
    const newButtons = screen.getAllByRole('button', { name: /新建任务/ });
    await user.click(newButtons[0]);

    const dialog = await screen.findByRole('dialog', { name: '新建每日任务' });
    await user.type(
      dialog.querySelector('input[type="text"]')!,
      '复现 FFT 脚本',
    );
    await user.click(screen.getByRole('button', { name: '创建任务' }));

    expect(await screen.findByText('复现 FFT 脚本')).toBeInTheDocument();
    const postCall = fetchMock.mock.calls.find(
      ([u, i]) => String(u) === '/api/v1/tasks' && i?.method === 'POST',
    );
    expect(postCall).toBeTruthy();
  });
});
