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

  it('M2-S2-P1-1: clears draft/history and disables save/delete while slow weekly request is pending after discarding edits', async () => {
    const initialDaily = {
      ...mockReflectionDaily,
      period_key: today,
      content_md: '每日旧复盘正文',
    };
    let resolveWeekly!: (res: Response) => void;
    const weeklyPromise = new Promise<Response>((res) => {
      resolveWeekly = res;
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/weekly-goals')) return jsonResponse({ items: [] });
      if (url.startsWith('/api/v1/reflections') && (!init?.method || init.method === 'GET')) {
        if (url.includes('period_type=weekly')) {
          return weeklyPromise.then((r) => r.clone());
        }
        return jsonResponse({ items: [initialDaily] });
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<PlanReviewPage onNavigate={vi.fn()} />);

    const editor = await screen.findByLabelText('复盘 Markdown 内容');
    expect(editor).toHaveValue('每日旧复盘正文');
    // History list shows daily key button
    expect(screen.getByRole('button', { name: today })).toBeInTheDocument();

    // Edit daily draft to make it dirty
    fireEvent.change(editor, { target: { value: '每日未保存草稿' } });
    expect(screen.getByRole('button', { name: '保存复盘' })).not.toBeDisabled();

    // Switch to weekly and discard edits
    await user.click(screen.getByRole('button', { name: '每周复盘' }));
    expect(
      await screen.findByRole('alertdialog', { name: '未保存复盘提醒' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '放弃修改并切换' }));

    // While weekly request is pending: save disabled, delete hidden, previous daily history cleared
    expect(screen.getByRole('button', { name: '保存复盘' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: '删除复盘' })).toBeNull();
    expect(screen.queryByRole('button', { name: today })).toBeNull();

    // Resolve slow weekly response
    resolveWeekly(
      jsonResponse({
        items: [
          {
            period_type: 'weekly',
            period_key: thisWeek,
            content_md: '本周复盘正文',
            mood: 'focused',
            updated_at: '2026-12-31T21:30:00Z',
          },
        ],
      }),
    );

    expect(await screen.findByLabelText('复盘 Markdown 内容')).toHaveValue('本周复盘正文');
  });

  it('M2-S2-P1-1: hides editor, disables save/delete, and clears previous period history when switching fails to load', async () => {
    const initialDaily = {
      ...mockReflectionDaily,
      period_key: today,
      content_md: '每日旧内容绝不能残留',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/weekly-goals')) return jsonResponse({ items: [] });
      if (url.startsWith('/api/v1/reflections') && (!init?.method || init.method === 'GET')) {
        if (url.includes('period_type=weekly')) {
          return jsonResponse(
            { error: { code: 'INTERNAL_ERROR', message: '复盘加载失败' } },
            500,
          );
        }
        return jsonResponse({ items: [initialDaily] });
      }
      return jsonResponse({}, 404);
    });

    const user = userEvent.setup();
    render(<PlanReviewPage onNavigate={vi.fn()} />);

    expect(await screen.findByLabelText('复盘 Markdown 内容')).toHaveValue('每日旧内容绝不能残留');
    expect(screen.getByRole('button', { name: today })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '删除复盘' })).toBeInTheDocument();

    // Switch to weekly where GET fails with 500
    await user.click(screen.getByRole('button', { name: '每周复盘' }));

    expect(await screen.findByText('复盘加载失败')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重试' })).toBeInTheDocument();
    expect(screen.queryByLabelText('复盘 Markdown 内容')).toBeNull();
    expect(screen.queryByText('每日旧内容绝不能残留')).toBeNull();
    expect(screen.getByRole('button', { name: '保存复盘' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: '删除复盘' })).toBeNull();
    expect(screen.queryByRole('button', { name: today })).toBeNull();
  });

  it('M2-S2-P2-1: loads older reflection beyond recent 30 items via exact key_from/key_to query', async () => {
    const oldDate = '2026-01-15';
    const recentItems = Array.from({ length: 30 }, (_, idx) => ({
      period_type: 'daily' as const,
      period_key: `2026-12-${String(31 - idx).padStart(2, '0')}`,
      content_md: `近期复盘 ${idx + 1}`,
      mood: 'steady',
      updated_at: '2026-12-31T20:00:00Z',
    }));
    const oldReflection = {
      period_type: 'daily' as const,
      period_key: oldDate,
      content_md: '超过30天的历史复盘内容',
      mood: 'curious',
      updated_at: '2026-01-15T20:00:00Z',
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('/api/v1/tree')) return jsonResponse(mockTreeResponse);
      if (url.startsWith('/api/v1/weekly-goals')) return jsonResponse({ items: [] });
      if (url.startsWith('/api/v1/reflections')) {
        const parsed = new URL(url, 'http://test.local');
        const keyFrom = parsed.searchParams.get('key_from');
        const keyTo = parsed.searchParams.get('key_to');
        if (keyFrom === oldDate && keyTo === oldDate) {
          return jsonResponse({ items: [oldReflection] });
        }
        return jsonResponse({ items: recentItems });
      }
      return jsonResponse({}, 404);
    });

    render(<PlanReviewPage onNavigate={vi.fn()} />);
    await screen.findByLabelText('复盘 Markdown 内容');

    const dateInput = screen.getByLabelText('选择复盘日期');
    fireEvent.change(dateInput, { target: { value: oldDate } });

    await waitFor(() => {
      expect(screen.getByLabelText('复盘 Markdown 内容')).toHaveValue('超过30天的历史复盘内容');
    });
    expect(
      fetchMock.mock.calls.some(([u]) => {
        const s = String(u);
        return (
          s.includes('/api/v1/reflections') &&
          s.includes(`key_from=${oldDate}`) &&
          s.includes(`key_to=${oldDate}`) &&
          s.includes('limit=1')
        );
      }),
    ).toBe(true);
  });

  describe('M2-FE-R2', () => {
    async function openHistory(delays?: { deletion: Promise<void>; history: Promise<void> }) {
      const user = userEvent.setup();
      let items = ['2026-12-29', '2026-12-28', '2027-01-04', '0001-01-01', '9999-12-27']
        .map((period_key, index) => ({
          ...mockReflectionDaily, period_type: 'weekly', period_key, mood: 'steady',
          content_md: index === 0 ? '**旧内容**' : '原文' + period_key,
        }));
      const keys: string[] = [];
      const writes: string[] = [];
      let lists = 0;
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const { pathname, searchParams } = new URL(String(input), 'http://test.local');
        if (pathname.endsWith('/tree')) return jsonResponse(mockTreeResponse);
        if (init?.method && init.method !== 'GET') {
          if (delays) await delays.deletion;
          writes.push(init.method + ' ' + pathname);
          items = items.filter(i => !pathname.endsWith('/' + i.period_key));
          return jsonResponse({ deleted: true });
        }
        if (searchParams.get('period_type') !== 'weekly') return jsonResponse({ items: [] });
        const key = searchParams.get('key_from');
        if (key) keys.push(key, searchParams.get('key_to') ?? '');
        else {
          lists++;
          if (delays && lists === 2) {
            const snapshot = items;
            await delays.history;
            return jsonResponse({ items: snapshot });
          }
        }
        return jsonResponse({ items: items.filter(i => !key || i.period_key === key) });
      });
      render(<PlanReviewPage onNavigate={vi.fn()} />);
      const click = async (name: string | RegExp) =>
        user.click(await screen.findByRole('button', { name }));
      await click('每周复盘');
      return { click, keys, writes, listCount: () => lists };
    }

    it('keeps legacy Tuesday read-only and deletes only that record', async () => {
      const { click, keys, writes, listCount } = await openHistory();
      await click('2027-01-04');
      const count = keys.length;
      await click(/2026-12-29/);
      expect(keys).toHaveLength(count);
      expect(screen.getByRole('button', { name: /旧版非周一记录/ })).toBeVisible();
      const panel = within(screen.getByRole('region', { name: '旧版非周一记录' }));
      expect(panel.getByText(/2026-12-29/)).toBeVisible();
      expect(panel.getByText(/平稳推进/)).toBeVisible();
      expect(panel.getByText('旧内容').tagName).toBe('STRONG');
      await click('前一周');
      await click('后一周');
      expect(keys.slice(count)).toEqual(['2026-12-28', '2026-12-28', '2027-01-04', '2027-01-04']);
      expect(keys.every(k => new Date(k).getUTCDay() === 1)).toBe(true);
      await click(/2026-12-29/);
      await click(/切换到所属周一/);
      expect(await screen.findByDisplayValue('原文2026-12-28')).toBeVisible();
      await click(/2026-12-29/);
      const before = listCount();
      await click('删除此旧记录');
      await waitFor(() => expect(listCount()).toBeGreaterThan(before));
      expect(writes).toEqual(['DELETE /api/v1/reflections/weekly/2026-12-29']);
      expect(screen.queryByText(/2026-12-29/)).toBeNull();
      expect(screen.getByDisplayValue('原文2026-12-28')).toBeVisible();
    });

    it('ignores a pre-delete history snapshot arriving after a week switch', async () => {
      let releaseDelete!: () => void;
      let releaseList!: () => void;
      const { click, listCount } = await openHistory({
        deletion: new Promise<void>(resolve => { releaseDelete = resolve; }),
        history: new Promise<void>(resolve => { releaseList = resolve; }),
      });
      await click(/2026-12-29/);
      await click('删除此旧记录');
      await click('前一周');
      await waitFor(() => expect(listCount()).toBe(2));
      releaseDelete();
      await waitFor(() => expect(listCount()).toBe(3));
      await waitFor(() => expect(screen.queryByText(/2026-12-29/)).toBeNull());
      releaseList();
      await waitFor(() => expect(screen.queryByText('正在加载复盘记录…')).toBeNull());
      expect(screen.queryByText(/2026-12-29/)).toBeNull();
    });

    it.each([['0001-01-01', '前一周'], ['9999-12-27', '后一周']])(
      'stops at %s', async (key, direction) => {
        const { click, keys } = await openHistory();
        await click(key);
        expect(keys.slice(-2)).toEqual([key, key]);
        expect(screen.getByRole('button', { name: direction })).toBeDisabled();
        expect(screen.getByRole('button', { name: direction === '前一周' ? '后一周' : '前一周' })).toBeEnabled();
      },
    );
  });

  describe('M2-FE-R4', () => {
    it('M2-INT-P2-008: removes deleted Monday reflection from history and ignores stale pre-delete snapshot after switching weeks', async () => {
      const user = userEvent.setup();
      let items = [
        {
          period_type: 'weekly' as const,
          period_key: '2026-12-28',
          content_md: '原文2026-12-28',
          mood: 'steady',
          updated_at: '2026-12-28T20:00:00Z',
        },
        {
          period_type: 'weekly' as const,
          period_key: '2027-01-04',
          content_md: '原文2027-01-04',
          mood: 'steady',
          updated_at: '2027-01-04T20:00:00Z',
        },
      ];
      let deleteStarted = false;
      let deleteFinished = false;
      let staleListCaptured = false;
      let postDeleteListCount = 0;
      let releaseDelete!: () => void;
      const deleteGate = new Promise<void>((resolve) => {
        releaseDelete = resolve;
      });
      let releaseStaleList!: () => void;
      const staleListGate = new Promise<void>((resolve) => {
        releaseStaleList = resolve;
      });

      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const { pathname, searchParams } = new URL(String(input), 'http://test.local');
        if (pathname.endsWith('/tree')) return jsonResponse(mockTreeResponse);
        if (pathname.endsWith('/weekly-goals')) return jsonResponse({ items: [] });
        if (pathname === '/api/v1/reflections/weekly/2026-12-28' && init?.method === 'DELETE') {
          deleteStarted = true;
          await deleteGate;
          items = items.filter((i) => i.period_key !== '2026-12-28');
          deleteFinished = true;
          return jsonResponse({
            deleted: true,
            period_type: 'weekly',
            period_key: '2026-12-28',
          });
        }
        if (pathname === '/api/v1/reflections' && (!init?.method || init.method === 'GET')) {
          if (searchParams.get('period_type') !== 'weekly') {
            return jsonResponse({ items: [] });
          }
          const keyFrom = searchParams.get('key_from');
          if (keyFrom) {
            return jsonResponse({
              items: items.filter((i) => i.period_key === keyFrom),
            });
          }
          if (deleteStarted && !deleteFinished && !staleListCaptured) {
            staleListCaptured = true;
            const snapshot = [...items];
            await staleListGate;
            return jsonResponse({ items: snapshot });
          }
          if (deleteFinished) {
            postDeleteListCount++;
          }
          return jsonResponse({ items: [...items] });
        }
        return jsonResponse({}, 404);
      });

      render(<PlanReviewPage onNavigate={vi.fn()} />);
      await user.click(await screen.findByRole('button', { name: '每周复盘' }));
      if (thisWeek !== '2026-12-28') {
        await user.click(await screen.findByRole('button', { name: '2026-12-28' }));
      }
      await waitFor(() => {
        expect(screen.getByLabelText('复盘 Markdown 内容')).toHaveValue('原文2026-12-28');
      });
      expect(screen.getByRole('button', { name: '2026-12-28' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: '删除复盘' }));
      await waitFor(() => expect(deleteStarted).toBe(true));

      await user.click(screen.getByRole('button', { name: '后一周' }));
      await waitFor(() => expect(staleListCaptured).toBe(true));

      releaseDelete();
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: '2026-12-28' })).toBeNull();
        expect(postDeleteListCount).toBe(1);
      });

      releaseStaleList();
      expect(await screen.findByLabelText('复盘 Markdown 内容')).toHaveValue('原文2027-01-04');
      expect(screen.queryByRole('button', { name: '2026-12-28' })).toBeNull();
      expect(screen.getByRole('button', { name: '2027-01-04' })).toBeInTheDocument();
      expect(screen.queryByText(/已删除 2026-12-28/)).toBeNull();
    });

    it('M2-INT-P2-009: keeps target week editor and adds newly saved reflection to history when switching weeks during PUT', async () => {
      const user = userEvent.setup();
      let items = [
        {
          period_type: 'weekly' as const,
          period_key: '2026-12-28',
          content_md: '原文2026-12-28',
          mood: 'steady',
          updated_at: '2026-12-28T20:00:00Z',
        },
      ];
      let putStarted = false;
      let putFinished = false;
      let staleListCaptured = false;
      let releasePut!: () => void;
      const putGate = new Promise<void>((resolve) => {
        releasePut = resolve;
      });
      let releaseStaleList!: () => void;
      const staleListGate = new Promise<void>((resolve) => {
        releaseStaleList = resolve;
      });

      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const { pathname, searchParams } = new URL(String(input), 'http://test.local');
        if (pathname.endsWith('/tree')) return jsonResponse(mockTreeResponse);
        if (pathname.endsWith('/weekly-goals')) return jsonResponse({ items: [] });
        if (pathname === '/api/v1/reflections/weekly/2026-12-21' && init?.method === 'PUT') {
          putStarted = true;
          const body = JSON.parse(String(init.body));
          await putGate;
          const saved = {
            period_type: 'weekly' as const,
            period_key: '2026-12-21',
            content_md: body.content_md as string,
            mood: (body.mood ?? '') as string,
            updated_at: '2026-12-31T21:55:00Z',
          };
          items = [saved, ...items.filter((i) => i.period_key !== '2026-12-21')].sort(
            (a, b) => b.period_key.localeCompare(a.period_key),
          );
          putFinished = true;
          return jsonResponse(saved);
        }
        if (pathname === '/api/v1/reflections' && (!init?.method || init.method === 'GET')) {
          if (searchParams.get('period_type') !== 'weekly') {
            return jsonResponse({ items: [] });
          }
          const keyFrom = searchParams.get('key_from');
          if (keyFrom) {
            return jsonResponse({
              items: items.filter((i) => i.period_key === keyFrom),
            });
          }
          if (putStarted && !putFinished && !staleListCaptured) {
            staleListCaptured = true;
            const snapshot = [...items];
            await staleListGate;
            return jsonResponse({ items: snapshot });
          }
          return jsonResponse({ items: [...items] });
        }
        return jsonResponse({}, 404);
      });

      render(<PlanReviewPage onNavigate={vi.fn()} />);
      await user.click(await screen.findByRole('button', { name: '每周复盘' }));
      if (thisWeek !== '2026-12-28') {
        await user.click(await screen.findByRole('button', { name: '2026-12-28' }));
      }
      await waitFor(() => {
        expect(screen.getByLabelText('复盘 Markdown 内容')).toHaveValue('原文2026-12-28');
      });

      await user.click(screen.getByRole('button', { name: '前一周' }));
      await waitFor(() => {
        expect(screen.getByLabelText('复盘 Markdown 内容')).toHaveValue('');
      });

      fireEvent.change(screen.getByLabelText('复盘 Markdown 内容'), {
        target: { value: '新建 2026-12-21 周复盘' },
      });
      await user.click(screen.getByRole('button', { name: '保存复盘' }));
      await waitFor(() => expect(putStarted).toBe(true));

      await user.click(screen.getByRole('button', { name: '后一周' }));
      expect(
        await screen.findByRole('alertdialog', { name: '未保存复盘提醒' }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '放弃修改并切换' }));
      await waitFor(() => expect(staleListCaptured).toBe(true));

      await user.click(screen.getByRole("button", {name:"每日复盘"}));
      await user.click(screen.getByRole("button", {name:"每周复盘"}));
      releasePut();
      expect(await screen.findByRole('button', { name: '2026-12-21' })).toBeInTheDocument();

      releaseStaleList();
      expect(await screen.findByLabelText('复盘 Markdown 内容')).toHaveValue('原文2026-12-28');
      const reflectionSection = screen.getByRole('region', { name: '每日与每周复盘' });
      expect(within(reflectionSection).getByText('2026-12-28 ~ 2027-01-03')).toBeInTheDocument();
      expect(screen.getByLabelText('复盘 Markdown 内容')).toHaveValue('原文2026-12-28');
      expect(screen.queryByText(/已保存 2026-12-21/)).toBeNull();
      const btn20261228 = screen.getByRole('button', { name: '2026-12-28' });
      const btn20261221 = screen.getByRole('button', { name: '2026-12-21' });
      expect(btn20261228).toBeInTheDocument();
      expect(btn20261221).toBeInTheDocument();
      expect(
        btn20261228.compareDocumentPosition(btn20261221) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });
});
