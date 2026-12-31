import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TasksPage } from '../pages/TasksPage';
import { jsonResponse, mockTask, mockTreeResponse } from './fixtures';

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

describe('TasksPage, Mastery Decoupling, Filter Sync, Touch Targets & Races', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows unmet prerequisite hint, completes task with mastery_reminder banner, and NEVER calls node mutation endpoints', async () => {
    let currentTask = { ...mockTask };
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tasks') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ items: [currentTask] });
      }
      if (url.startsWith('/api/v1/tree')) {
        return jsonResponse(mockTreeResponse);
      }
      if (url === '/api/v1/tasks/t_01' && init?.method === 'PATCH') {
        currentTask = {
          ...currentTask,
          status: 'done',
          completed_at: '2026-12-31T15:30:00Z',
        };
        return jsonResponse({
          ...currentTask,
          mastery_reminder: true,
        });
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'not found' } }, 404);
    });

    const onNavigate = vi.fn();
    const user = userEvent.setup();
    render(<TasksPage onNavigate={onNavigate} />);

    expect(await screen.findByText(/关联节点存在 1 个未掌握前置/)).toBeInTheDocument();
    const doneBtn = screen.getByRole('button', { name: /标为完成/ });
    expect(doneBtn).not.toBeDisabled();

    await user.click(doneBtn);

    expect(
      await screen.findByText(/已完成，但系统未自动修改掌握状态/),
    ).toBeInTheDocument();
    // Without status filter, task stays in list and done count updates to 1
    expect(screen.getByText(mockTask.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '改回待办' })).toBeInTheDocument();

    const nodeMutations = fetchMock.mock.calls.filter(([input, init]) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      return url.includes('/api/v1/nodes') && method !== 'GET';
    });
    expect(nodeMutations).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: /前往查看掌握标准/ }));
    expect(onNavigate).toHaveBeenCalledWith('tree', { node: 'dsp_fft' });
  });

  it('M1-P1-002: removes last todo task under status=todo filter, updates count & empty state, and preserves mastery_reminder', async () => {
    let taskStatus: 'todo' | 'done' = 'todo';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/tasks/t_01' && init?.method === 'PATCH') {
        taskStatus = 'done';
        return jsonResponse({
          ...mockTask,
          status: 'done',
          completed_at: '2026-12-31T15:30:00Z',
          mastery_reminder: true,
        });
      }
      if (url.startsWith('/api/v1/tasks')) {
        const parsed = new URL(url, 'http://test.local');
        const statusParam = parsed.searchParams.get('status');
        const items =
          !statusParam || statusParam === taskStatus
            ? [{ ...mockTask, status: taskStatus }]
            : [];
        return jsonResponse({ items });
      }
      return jsonResponse(mockTreeResponse);
    });

    const user = userEvent.setup();
    render(<TasksPage onNavigate={vi.fn()} />);
    expect(await screen.findByText(mockTask.title)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('按任务状态筛选'), 'todo');
    await user.click(await screen.findByRole('button', { name: /标为完成/ }));

    expect(await screen.findByText('当前筛选条件下暂无任务')).toBeInTheDocument();
    expect(screen.queryByText(mockTask.title)).not.toBeInTheDocument();
    expect(screen.getByText(/已完成，但系统未自动修改掌握状态/)).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.textContent === '当前显示 0 条任务 · 已完成 0 条')).toBeInTheDocument();
  });

  it('M1-P1-002: removes last done task under status=done filter when reverted to todo', async () => {
    let taskStatus: 'todo' | 'done' = 'done';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/tasks/t_01' && init?.method === 'PATCH') {
        taskStatus = 'todo';
        return jsonResponse({
          ...mockTask,
          status: 'todo',
          completed_at: null,
          mastery_reminder: false,
        });
      }
      if (url.startsWith('/api/v1/tasks')) {
        const parsed = new URL(url, 'http://test.local');
        const statusParam = parsed.searchParams.get('status');
        const items =
          !statusParam || statusParam === taskStatus
            ? [{ ...mockTask, status: taskStatus }]
            : [];
        return jsonResponse({ items });
      }
      return jsonResponse(mockTreeResponse);
    });

    const user = userEvent.setup();
    render(<TasksPage onNavigate={vi.fn()} />);
    expect(await screen.findByText(mockTask.title)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('按任务状态筛选'), 'done');
    await user.click(await screen.findByRole('button', { name: '改回待办' }));

    expect(await screen.findByText('当前筛选条件下暂无任务')).toBeInTheDocument();
    expect(screen.queryByText(mockTask.title)).not.toBeInTheDocument();
  });

  it('M1-P1-002: restores UI cleanly without mastery_reminder when PATCH fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/tasks/t_01' && init?.method === 'PATCH') {
        return jsonResponse(
          { error: { code: 'INTERNAL_ERROR', message: '更新任务状态失败' } },
          500,
        );
      }
      if (url.startsWith('/api/v1/tasks')) {
        return jsonResponse({ items: [mockTask] });
      }
      return jsonResponse(mockTreeResponse);
    });

    const user = userEvent.setup();
    render(<TasksPage onNavigate={vi.fn()} />);
    expect(await screen.findByText(mockTask.title)).toBeInTheDocument();

    const doneBtn = screen.getByRole('button', { name: /标为完成/ });
    await user.click(doneBtn);

    expect(await screen.findByText('更新任务状态失败')).toBeInTheDocument();
    expect(screen.queryByText(/已完成，但系统未自动修改掌握状态/)).not.toBeInTheDocument();
    expect(screen.getByText(mockTask.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /标为完成/ })).not.toBeDisabled();
  });

  it('M1-P2-002: ensures edit, delete, log, linked node, and prereq buttons declare 44x44 min touch targets', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tasks')) {
        return jsonResponse({ items: [mockTask] });
      }
      return jsonResponse(mockTreeResponse);
    });

    render(<TasksPage onNavigate={vi.fn()} />);
    expect(await screen.findByText(mockTask.title)).toBeInTheDocument();

    const buttonsToCheck = [
      screen.getByRole('button', { name: `编辑任务 ${mockTask.title}` }),
      screen.getByRole('button', { name: `删除任务 ${mockTask.title}` }),
      screen.getByRole('button', { name: /记时长/ }),
      screen.getByRole('button', { name: '傅里叶变换与频谱直觉' }),
      screen.getByRole('button', { name: '向量、矩阵与点积直觉' }),
    ];

    for (const btn of buttonsToCheck) {
      expect(btn.className).toContain('min-h-[44px]');
      expect(btn.className).toContain('min-w-[44px]');
    }
  });

  it('M1-P2-004: ignores stale out-of-order success and failure responses', async () => {
    const todoReq = createDeferred<Response>();
    const doneReq = createDeferred<Response>();
    const inProgressReq = createDeferred<Response>();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tasks')) {
        const parsed = new URL(url, 'http://test.local');
        const st = parsed.searchParams.get('status');
        if (st === 'todo') return todoReq.promise;
        if (st === 'done') return doneReq.promise;
        if (st === 'in_progress') return inProgressReq.promise;
        return jsonResponse({ items: [mockTask] });
      }
      return jsonResponse(mockTreeResponse);
    });

    const user = userEvent.setup();
    render(<TasksPage onNavigate={vi.fn()} />);
    await screen.findByText(mockTask.title);

    const statusSelect = screen.getByLabelText('按任务状态筛选');
    await user.selectOptions(statusSelect, 'todo');
    await user.selectOptions(statusSelect, 'done');
    await user.selectOptions(statusSelect, 'in_progress');

    // Newest request resolves first
    inProgressReq.resolve(
      jsonResponse({
        items: [{ ...mockTask, id: 't_latest', title: '最新进行中任务', status: 'in_progress' }],
      }),
    );
    expect(await screen.findByText('最新进行中任务')).toBeInTheDocument();

    // Older requests resolve/fail later and MUST be ignored
    todoReq.resolve(
      jsonResponse({
        items: [{ ...mockTask, id: 't_stale', title: '过期旧待办任务', status: 'todo' }],
      }),
    );
    doneReq.reject(new Error('过期请求失败'));

    await waitFor(() => {
      expect(screen.getByText('最新进行中任务')).toBeInTheDocument();
      expect(screen.queryByText('过期旧待办任务')).not.toBeInTheDocument();
      expect(screen.queryByText(/过期请求失败/)).not.toBeInTheDocument();
    });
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
        return jsonResponse({
          items: created ? [{ ...mockTask, id: 't_new', title: '复现 FFT 脚本' }] : [],
        });
      }
      return jsonResponse(mockTreeResponse);
    });

    const user = userEvent.setup();
    render(<TasksPage onNavigate={vi.fn()} />);

    await screen.findByText(/暂无任务/);
    const newButtons = screen.getAllByRole('button', { name: /新建任务/ });
    await user.click(newButtons[0]);

    const dialog = await screen.findByRole('dialog', { name: '新建每日任务' });
    await user.type(dialog.querySelector('input[type="text"]')!, '复现 FFT 脚本');
    await user.click(screen.getByRole('button', { name: '创建任务' }));

    expect(await screen.findByText('复现 FFT 脚本')).toBeInTheDocument();
    const postCall = fetchMock.mock.calls.find(
      ([u, i]) => String(u) === '/api/v1/tasks' && i?.method === 'POST',
    );
    expect(postCall).toBeTruthy();
  });
});

it.each(['status', 'date and node', 'delete'])('M1-P2-004: refreshes latest filters after delayed write (%s)', async (scenario) => {
  vi.restoreAllMocks();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const user = userEvent.setup();
  const write = createDeferred<Response>();
  const stale = createDeferred<Response>();
  const queries: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    if (init?.method === 'PATCH' || init?.method === 'DELETE') return write.promise;
    const url = String(input);
    if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
    queries.push(url);
    if (scenario === 'date and node' && queries.length === 3) return stale.promise;
    const done = url.includes('status=done');
    return jsonResponse({ items: [{ ...mockTask, status: done ? 'done' : 'todo', title: 'query ' + queries.length }] });
  });
  render(<TasksPage onNavigate={vi.fn()} />);
  await screen.findByText('query 1');
  const status = screen.getByLabelText('按任务状态筛选');
  await user.selectOptions(status, 'todo');
  await screen.findByText('query 2');
  await user.click(screen.getByRole('button', { name: scenario === 'delete' ? /删除任务/ : /标为完成/ }));
  if (scenario === 'date and node') {
    await user.click(screen.getByRole('button', { name: '全部日期' }));
    await user.selectOptions(screen.getByLabelText('按关联节点筛选'), 'dsp_fft');
    expect(queries[3]).toContain('node_id=dsp_fft');
    expect(queries[3]).not.toContain('task_date=');
  } else {
    await user.selectOptions(status, 'done');
    expect(queries[2]).toContain('status=done');
  }
  const count = queries.length;
  await screen.findByText('query ' + count);
  write.resolve(jsonResponse({ ...mockTask, status: 'done' }));
  await waitFor(() => expect(queries).toHaveLength(count + 1));
  expect(queries[count]).toBe(queries[count - 1]);
  await screen.findByText('query ' + (count + 1));
  if (scenario === 'date and node') {
    await act(async () => stale.reject(new Error('过期筛选失败')));
    expect(screen.queryByText(/过期筛选失败/)).toBeNull();
    expect(screen.getByText('query 5')).toBeInTheDocument();
  }
});
