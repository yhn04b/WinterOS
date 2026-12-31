import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudyLogFormModal } from '../components/StudyLogFormModal';
import { StudyLogsPage } from '../pages/StudyLogsPage';
import { jsonResponse, mockStudyLog, mockTask, mockTreeResponse } from './fixtures';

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

function makeLogs(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    ...mockStudyLog,
    id: `l_${idx + 1}`,
    duration_minutes: 10,
    summary: `记录 #${idx + 1}`,
  }));
}

describe('StudyLogsPage & StudyLogFormModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays study logs with total minutes and supports creating logs without mutating node mastery', async () => {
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
    expect(screen.getByText('当前显示 1 条')).toBeInTheDocument();
    expect(screen.getByText('全部筛选结果累计时长')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /记录学习时长/ }));
    const dialog = await screen.findByRole('dialog', { name: '记录学习时长' });
    await user.click(screen.getByRole('button', { name: '30 分钟' }));
    await user.type(dialog.querySelector('textarea')!, '练习绘制正弦波 FFT');
    await user.click(screen.getByRole('button', { name: '保存记录' }));

    expect(await screen.findByText('练习绘制正弦波 FFT')).toBeInTheDocument();
    expect(screen.getByText(/75 分钟/)).toBeInTheDocument();
    expect(screen.getByText('当前显示 2 条')).toBeInTheDocument();

    const nodeMutations = fetchMock.mock.calls.filter(([input, init]) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      return url.includes('/api/v1/nodes') && method !== 'GET';
    });
    expect(nodeMutations).toHaveLength(0);
  });

  it.each([
    { actualTotal: 0, expectHint: false },
    { actualTotal: 1, expectHint: false },
    { actualTotal: 99, expectHint: false },
    { actualTotal: 100, expectHint: true },
    { actualTotal: 101, expectHint: true },
    { actualTotal: 200, expectHint: true },
  ])(
    'M1-P1-003: handles $actualTotal matching records cleanly (limit=100)',
    async ({ actualTotal, expectHint }) => {
      const displayed = Math.min(actualTotal, 100);
      const totalMinutes = actualTotal * 10;

      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        if (url.startsWith('/api/v1/study-logs')) {
          return jsonResponse({
            items: makeLogs(displayed),
            total_minutes: totalMinutes,
          });
        }
        if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
        if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [] });
        return jsonResponse({});
      });

      render(<StudyLogsPage onNavigate={vi.fn()} />);

      expect(await screen.findByText(`当前显示 ${displayed} 条`)).toBeInTheDocument();
      const totalLabel = screen.getByText('全部筛选结果累计时长');
      expect(totalLabel.parentElement).toHaveTextContent(`${totalMinutes} 分钟`);
      expect(screen.queryByText(/共 \d+ 条记录/)).not.toBeInTheDocument();

      if (expectHint) {
        const note = screen.getByRole('note');
        expect(note).toHaveTextContent('列表最多显示最近 100 条记录');
        expect(note).toHaveTextContent('缩小日期范围');
        expect(note).not.toHaveTextContent('还有更多');
      } else {
        expect(screen.queryByRole('note')).not.toBeInTheDocument();
      }
    },
  );

  it('M1-P1-003: hides truncation notice after narrowing filter to < 100 records', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/study-logs')) {
        if (url.includes('date_from=2026-12-31')) {
          return jsonResponse({ items: makeLogs(2), total_minutes: 20 });
        }
        return jsonResponse({ items: makeLogs(100), total_minutes: 1500 });
      }
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [] });
      return jsonResponse({});
    });

    const user = userEvent.setup();
    render(<StudyLogsPage onNavigate={vi.fn()} />);

    expect(await screen.findByText('当前显示 100 条')).toBeInTheDocument();
    expect(screen.getByRole('note')).toBeInTheDocument();
    expect(screen.getByText(/1500 分钟/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('开始日期'), '2026-12-31');
    expect(await screen.findByText('当前显示 2 条')).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('M1-P2-004: ignores stale out-of-order success and failure responses', async () => {
    const reqA = createDeferred<Response>();
    const reqB = createDeferred<Response>();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/study-logs')) {
        if (url.includes('node_id=python_numpy')) return reqA.promise;
        if (url.includes('node_id=dsp_fft')) return reqB.promise;
        return jsonResponse({ items: [mockStudyLog], total_minutes: 45 });
      }
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [mockTask] });
      return jsonResponse({});
    });

    const user = userEvent.setup();
    render(<StudyLogsPage onNavigate={vi.fn()} />);
    await screen.findByText(/理解了时域和频域的基本对应关系/);

    const nodeSelect = screen.getByLabelText('关联知识节点');
    await user.selectOptions(nodeSelect, 'python_numpy');
    await user.selectOptions(nodeSelect, 'dsp_fft');

    reqB.resolve(
      jsonResponse({
        items: [{ ...mockStudyLog, id: 'l_new', summary: '最新筛选结果' }],
        total_minutes: 60,
      }),
    );
    expect(await screen.findByText('最新筛选结果')).toBeInTheDocument();

    reqA.reject(new Error('旧学习记录请求失败'));

    await waitFor(() => {
      expect(screen.getByText('最新筛选结果')).toBeInTheDocument();
      expect(screen.queryByText(/旧学习记录请求失败/)).not.toBeInTheDocument();
    });
  });

  it('disables submit button while saving to prevent double-submit', async () => {
    const deferred = createDeferred<Response>();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => deferred.promise);

    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(
      <StudyLogFormModal
        open
        nodes={mockTreeResponse.nodes}
        tasks={[mockTask]}
        defaultDate="2026-12-31"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );

    const submitBtn = screen.getByRole('button', { name: '保存记录' });
    await user.click(submitBtn);

    expect(screen.getByRole('button', { name: '保存中…' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '保存中…' }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    deferred.resolve(jsonResponse(mockStudyLog, 201));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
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

it('M1-P2-004: refreshes current node after delayed log deletion', async () => {
  vi.restoreAllMocks();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const user = userEvent.setup();
  const deletion = createDeferred<Response>();
  const queries: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    if (init?.method === 'DELETE') return deletion.promise;
    const url = String(input);
    if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
    if (url.startsWith('/api/v1/tasks')) return jsonResponse({ items: [mockTask] });
    queries.push(url);
    return jsonResponse({ items: [{ ...mockStudyLog, summary: 'log ' + queries.length }], total_minutes: 10 });
  });
  render(<StudyLogsPage onNavigate={vi.fn()} />);
  await user.click(await screen.findByRole('button', { name: /删除学习记录/ }));
  await user.selectOptions(screen.getByLabelText('关联知识节点'), 'dsp_fft');
  await screen.findByText('log 2');
  deletion.resolve(jsonResponse({ deleted: true }));
  await screen.findByText('log 3');
  expect(queries[1]).toContain('node_id=dsp_fft');
  expect(queries[2]).toBe(queries[1]);
});
