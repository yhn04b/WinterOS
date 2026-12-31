import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { StudyLogsPage } from '../pages/StudyLogsPage';
import { TasksPage } from '../pages/TasksPage';
import { jsonResponse, mockStudyLog, mockTask, mockTreeResponse } from './fixtures';

afterEach(() => vi.restoreAllMocks());

function failure(message: string) {
  return jsonResponse({ error: { code: 'INTERNAL_ERROR', message } }, 500);
}

it.each([
  ['complete', 'list first', '标为完成'],
  ['complete', 'write first', '标为完成'],
  ['delete task', 'list first', '删除任务'],
  ['delete log', 'list first', '删除学习记录'],
  ['delete log', 'write first', '删除学习记录'],
])('M1-P2-004 keeps both errors for %s (%s)', async (operation, order, label) => {
  const logs = operation === 'delete log';
  const user = userEvent.setup();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  let release!: (response: Response) => void;
  const write = new Promise<Response>((resolve) => { release = resolve; });
  let filteredReads = 0;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    if (init?.method === 'PATCH' || init?.method === 'DELETE') return write;
    if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
    if (url.includes(logs ? 'node_id=dsp_fft' : 'status=done')) {
      if (++filteredReads === 1) return failure('current-list-error');
      return jsonResponse({ items: [], total_minutes: 0 });
    }
    return url.startsWith('/api/v1/study-logs')
      ? jsonResponse({ items: [mockStudyLog], total_minutes: 10 })
      : jsonResponse({ items: [mockTask] });
  });

  render(logs ? <StudyLogsPage onNavigate={vi.fn()} /> : <TasksPage onNavigate={vi.fn()} />);
  const filter = screen.getByLabelText(logs ? '关联知识节点' : '按任务状态筛选');
  if (!logs) await user.selectOptions(filter, 'todo');
  await user.click(await screen.findByRole('button', { name: new RegExp(label) }));
  const failWrite = async () => {
    release(failure('old-write-error'));
    await screen.findByText(/old-write-error/);
  };
  if (order === 'write first') await failWrite();
  await user.selectOptions(filter, logs ? 'dsp_fft' : 'done');
  await screen.findByText('current-list-error');
  if (order === 'list first') await failWrite();

  expect(screen.queryByText('current-list-error')).toBeVisible();
  expect(screen.queryByText(/old-write-error/)).toBeVisible();
  const alerts = screen.getAllByRole('alert');
  const list = alerts.find((el) => el.textContent?.includes('current-list-error'))!;
  const action = alerts.find((el) => el.textContent?.includes('old-write-error'))!;
  expect(action).toHaveTextContent(label);
  expect(within(action).queryByRole('button', { name: '重试' })).toBeNull();
  const retry = within(list).getByRole('button', { name: '重试' });
  const close = within(action).getByRole('button', { name: '关闭' });
  if (order === 'list first') {
    await user.click(close);
    expect(screen.queryByText(/old-write-error/)).toBeNull();
    expect(retry).toBeVisible();
  }
  await user.click(retry);
  expect(filteredReads).toBe(2);
  expect(screen.queryByText('current-list-error')).toBeNull();
  if (order === 'write first') expect(screen.getByText(/old-write-error/)).toBeVisible();
});
