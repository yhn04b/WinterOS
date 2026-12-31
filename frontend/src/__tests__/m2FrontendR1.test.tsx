import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { DashboardPage } from '../pages/DashboardPage';
import { PapersPage } from '../pages/PapersPage';
import { PlanReviewPage } from '../pages/PlanReviewPage';
import {
  jsonResponse, mockOverview, mockLearningAnalytics, mockTreeResponse,
  mockStudyLog, mockPaperLabram, mockWeeklyGoal,
} from './fixtures';

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

function pendingResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((done) => { resolve = done; });
  return { promise, resolve };
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it.each(['刷新', '保存记录'])('M2-INT-P2-002 %s 后忽略晚到的旧概览', async (action) => {
  const old = pendingResponse();
  let first = true;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/progress/overview')) {
      if (first) {
        first = false;
        return old.promise;
      }
      return jsonResponse({ ...mockOverview, today_logged_minutes: 371 });
    }
    if (url.includes('/study-logs')) return jsonResponse(mockStudyLog, 201);
    if (url.includes('/analytics/')) return jsonResponse(mockLearningAnalytics);
    if (url.includes('/tree')) return jsonResponse(mockTreeResponse);
    return jsonResponse({ items: [], active_session: null });
  });
  render(<DashboardPage onNavigate={vi.fn()} />);
  if (action === '保存记录') {
    click('记录学习时长');
    click('30 分钟');
  }
  click(action);
  expect(await screen.findByText('371')).toBeInTheDocument();
  await act(async () => old.resolve(jsonResponse(mockOverview)));
  expect(screen.queryByText('371')).toBeInTheDocument();
});

it('M2-INT-P2-003 创建周目标时提交所属周一', async () => {
  const post = vi.fn();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    if (init?.method === 'POST') {
      const body = JSON.parse(String(init.body));
      post(body.week_start);
      return jsonResponse({ ...mockWeeklyGoal, ...body }, 201);
    }
    return jsonResponse(String(input).includes('/tree') ? mockTreeResponse : { items: [] });
  });
  render(<PlanReviewPage onNavigate={vi.fn()} />);
  await screen.findByText('创建本周目标');
  click('新增每周目标');
  const dialog = screen.getByRole('dialog');
  fireEvent.change(dialog.querySelector('#goal-title')!, { target: { value: '复习' } });
  const date = dialog.querySelector<HTMLInputElement>('#goal-week-start')!;
  fireEvent.change(date, { target: { value: '9999-12-28' } });
  expect(date.validity.rangeOverflow).toBe(true);
  fireEvent.change(date, { target: { value: '9999-12-26' } });
  expect(date.value).toBe('9999-12-20');
  fireEvent.change(date, { target: { value: '2026-12-29' } });
  click('创建目标');
  await waitFor(() => expect(post).toHaveBeenCalledWith('2026-12-28'));
});

it.each(['文献', '周目标'])('M2-INT-P2-005 %s B 先结束时 A 仍禁用', async (kind) => {
  const paper = kind === '文献';
  const Page = paper ? PapersPage : PlanReviewPage;
  const prefix = paper ? '删除 ' : '删除目标 ';
  const items = ['A', 'B'].map(id => ({
    ...(paper ? mockPaperLabram : mockWeeklyGoal), id, title: id,
  }));
  const a = pendingResponse();
  const b = pendingResponse();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    if (init?.method === 'DELETE') return url.endsWith('/A') ? a.promise : b.promise;
    if (url.includes('/tree')) return jsonResponse(mockTreeResponse);
    return jsonResponse({ items: url.includes('/reflections') ? [] : items });
  });
  render(<Page onNavigate={vi.fn()} />);
  const buttonA = await screen.findByRole('button', { name: prefix + 'A' });
  click(prefix + 'A');
  expect(buttonA).toBeDisabled();
  click(prefix + 'B');
  const buttonB = screen.getByRole('button', { name: prefix + 'B' });
  expect(buttonB).toBeDisabled();
  // Failed deletes keep both rows mounted for the release assertions.
  await act(async () => b.resolve(jsonResponse({}, 500)));
  expect(buttonB).toBeEnabled();
  expect(buttonA).toBeDisabled();
  await act(async () => a.resolve(jsonResponse({}, 500)));
  expect(buttonA).toBeEnabled();
});
