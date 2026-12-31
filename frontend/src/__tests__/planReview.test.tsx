import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlanReviewPage } from '../pages/PlanReviewPage';
import { getTodayDateString, getWeekStartDateString } from '../utils/format';
import {
  jsonResponse,
  mockReflectionDaily,
  mockTreeResponse,
  mockWeeklyGoal,
} from './fixtures';

describe('PlanReviewPage', () => {
  const today = getTodayDateString();
  const thisWeek = getWeekStartDateString(today);

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    delete (window as unknown as Record<string, unknown>).__reflXss;
  });

  it('supports weekly goal CRUD, minimal PATCH with explicit node_id: null, progress bar, and empty state', async () => {
    let goals = [{ ...mockWeeklyGoal, week_start: thisWeek }];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/reflections')) return jsonResponse({ items: [] });
      if (url.startsWith('/api/v1/weekly-goals') && (!init?.method || init.method === 'GET')) {
        const parsed = new URL(url, 'http://test.local');
        const week = parsed.searchParams.get('week_start');
        return jsonResponse({
          items: week ? goals.filter((g) => g.week_start === week) : goals,
        });
      }
      if (url === '/api/v1/weekly-goals' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const created = {
          ...mockWeeklyGoal,
          ...body,
          id: 'wg_new',
          actual_minutes: 0,
          node_title: null,
        };
        goals = [created, ...goals];
        return jsonResponse(created, 201);
      }
      if (url === '/api/v1/weekly-goals/wg_01' && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body));
        const updated = {
          ...goals[0],
          ...body,
          node_title: body.node_id === null ? null : goals[0].node_title,
        };
        goals = goals.map((g) => (g.id === 'wg_01' ? updated : g));
        return jsonResponse(updated);
      }
      if (url === '/api/v1/weekly-goals/wg_01' && init?.method === 'DELETE') {
        goals = goals.filter((g) => g.id !== 'wg_01');
        return jsonResponse({ deleted_id: 'wg_01' });
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<PlanReviewPage onNavigate={vi.fn()} />);

    expect(await screen.findByText(mockWeeklyGoal.title)).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: `${mockWeeklyGoal.title} 进度` }),
    ).toHaveAttribute('aria-valuenow', '50');

    // Edit with minimal PATCH: explicitly clear node_id -> null
    await user.click(screen.getByRole('button', { name: `编辑目标 ${mockWeeklyGoal.title}` }));
    const editDialog = await screen.findByRole('dialog', { name: '编辑每周目标' });
    await user.selectOptions(within(editDialog).getByLabelText('关联知识节点（可选）'), '');
    await user.click(within(editDialog).getByRole('button', { name: '保存目标' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '编辑每周目标' })).toBeNull(),
    );
    const patchCall = fetchMock.mock.calls.find(
      ([u, i]) => String(u) === '/api/v1/weekly-goals/wg_01' && i?.method === 'PATCH',
    );
    expect(JSON.parse(String(patchCall![1]?.body))).toEqual({ node_id: null });

    // Create new goal
    await user.click(screen.getByRole('button', { name: '新增每周目标' }));
    const createDialog = await screen.findByRole('dialog', { name: '新增每周目标' });
    await user.type(within(createDialog).getByLabelText('目标标题 *'), '完成 EEG 导论笔记');
    await user.click(within(createDialog).getByRole('button', { name: '创建目标' }));
    expect(await screen.findByText('完成 EEG 导论笔记')).toBeInTheDocument();

    // Switch to previous week -> empty state
    await user.click(screen.getByRole('button', { name: '上一周' }));
    expect(await screen.findByText('本周暂无学习目标')).toBeInTheDocument();
  });

  it('edits/previews reflections with KaTeX and XSS protection, warns on unsaved switch, and saves/deletes', async () => {
    const initialDaily = { ...mockReflectionDaily, period_key: today };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/weekly-goals')) return jsonResponse({ items: [] });
      if (url.startsWith('/api/v1/reflections') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({
          items: url.includes('period_type=daily') ? [initialDaily] : [],
        });
      }
      if (url === `/api/v1/reflections/daily/${today}` && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body));
        return jsonResponse({
          period_type: 'daily',
          period_key: today,
          content_md: body.content_md,
          mood: body.mood ?? '',
          updated_at: '2026-12-31T21:00:00Z',
        });
      }
      if (url === `/api/v1/reflections/daily/${today}` && init?.method === 'DELETE') {
        return jsonResponse({ deleted: true, period_type: 'daily', period_key: today });
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<PlanReviewPage onNavigate={vi.fn()} />);

    const editor = await screen.findByLabelText('复盘 Markdown 内容');
    expect(editor).toHaveValue(initialDaily.content_md);

    // Append XSS payloads + math formula
    fireEvent.change(editor, {
      target: {
        value: `${initialDaily.content_md} <script>window.__reflXss=1</script> <img src="x" onerror="window.__reflXss=2" /> [坏链接](//evil.example/x)`,
      },
    });
    expect(screen.getByText('有未保存修改')).toBeInTheDocument();

    // Unsaved switch guard when switching to weekly
    await user.click(screen.getByRole('button', { name: '每周复盘' }));
    expect(
      await screen.findByRole('alertdialog', { name: '未保存复盘提醒' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '继续编辑' }));

    // Preview confirms KaTeX rendered and XSS/protocol-relative links blocked
    await user.click(screen.getByRole('button', { name: '预览' }));
    const preview = screen.getByTestId('reflection-preview');
    expect(preview.querySelector('.katex')).not.toBeNull();
    expect(preview.querySelector('script')).toBeNull();
    expect(preview.querySelector('img[onerror]')).toBeNull();
    expect(within(preview).queryByRole('link', { name: '坏链接' })).toBeNull();
    expect((window as unknown as Record<string, unknown>).__reflXss).toBeUndefined();

    // Save & Delete reflection
    await user.click(screen.getByRole('button', { name: '保存复盘' }));
    expect(await screen.findByText(new RegExp(`已保存 ${today} 复盘`))).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '删除复盘' }));
    expect(await screen.findByText(new RegExp(`已删除 ${today} 复盘`))).toBeInTheDocument();
  });
});
