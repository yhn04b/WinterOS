import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NodeFormModal } from '../components/NodeFormModal';
import { TaskFormModal } from '../components/TaskFormModal';
import {
  jsonResponse,
  mockDomains,
  mockNodeFft,
  mockNodeFftDetail,
  mockNodeNumpy,
  mockTask,
} from './fixtures';

describe('M1-P1-001 Minimal-Diff PATCH Forms', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('NodeFormModal edit sends ONLY changed title (omits mastery_status and unchanged fields)', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      return jsonResponse({ ...mockNodeFftDetail, ...body, warning: null });
    });

    const onSaved = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <NodeFormModal
        open
        domains={mockDomains}
        allNodes={[mockNodeNumpy, mockNodeFft]}
        editingNode={mockNodeFftDetail}
        onClose={onClose}
        onSaved={onSaved}
      />,
    );

    const titleInput = screen.getByLabelText('1. 知识名称 *');
    await user.clear(titleInput);
    await user.type(titleInput, '傅里叶变换（入门直觉版）');
    await user.click(screen.getByRole('button', { name: '保存修改' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

    const patchCall = fetchMock.mock.calls.find(
      ([url, init]) => String(url) === '/api/v1/nodes/dsp_fft' && init?.method === 'PATCH',
    );
    expect(patchCall).toBeTruthy();
    const sentBody = JSON.parse(String(patchCall![1]?.body));
    expect(sentBody).toEqual({ title: '傅里叶变换（入门直觉版）' });
    expect('mastery_status' in sentBody).toBe(false);
    expect('domain_id' in sentBody).toBe(false);
    expect('prerequisite_ids' in sentBody).toBe(false);
  });

  it('NodeFormModal edit preserves explicit 0 sort_order and active mastery_status change only', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      return jsonResponse({ ...mockNodeFftDetail, ...body, warning: null });
    });

    const onSaved = vi.fn();
    const user = userEvent.setup();

    render(
      <NodeFormModal
        open
        domains={mockDomains}
        allNodes={[mockNodeNumpy, mockNodeFft]}
        editingNode={mockNodeFftDetail}
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );

    await user.selectOptions(screen.getByLabelText('掌握状态'), 'in_progress');
    const sortInput = screen.getByLabelText('排序权重（sort_order）');
    await user.clear(sortInput);
    await user.type(sortInput, '0');
    await user.click(screen.getByRole('button', { name: '保存修改' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(sentBody).toEqual({
      mastery_status: 'in_progress',
      sort_order: 0,
    });
  });

  it('NodeFormModal edit with no changes closes without calling PATCH', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <NodeFormModal
        open
        domains={mockDomains}
        allNodes={[mockNodeNumpy, mockNodeFft]}
        editingNode={mockNodeFftDetail}
        onClose={onClose}
        onSaved={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: '保存修改' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('NodeFormModal create mode sends full POST payload', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      return jsonResponse({ ...mockNodeNumpy, ...body, id: 'new_node' }, 201);
    });

    const onSaved = vi.fn();
    const user = userEvent.setup();

    render(
      <NodeFormModal
        open
        domains={mockDomains}
        allNodes={[mockNodeNumpy, mockNodeFft]}
        editingNode={null}
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );

    await user.type(screen.getByLabelText('1. 知识名称 *'), '窗函数直觉');
    await user.type(screen.getByLabelText('2. 通俗易懂的概念介绍 *'), '减少频谱泄漏的小技巧');
    await user.type(screen.getByLabelText('3. 为什么需要学习 *'), '真实脑电信号是截断的');
    await user.type(screen.getByLabelText('4. 与 BCI/EEG 科研的具体联系 *'), '计算 PSD 时常用 Hann 窗');
    await user.click(screen.getByRole('button', { name: '创建节点' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('/api/v1/nodes');
    expect(init?.method).toBe('POST');
    const sentBody = JSON.parse(String(init?.body));
    expect(sentBody).toMatchObject({
      domain_id: 'python_sci',
      title: '窗函数直觉',
      plain_intro: '减少频谱泄漏的小技巧',
      why_learn: '真实脑电信号是截断的',
      bci_connection: '计算 PSD 时常用 Hann 窗',
      priority: 'core',
      mastery_status: 'not_started',
      estimated_minutes: 60,
      sort_order: 0,
      learning_topics: [],
      recommended_resources: [],
      mastery_criteria: [],
      practice_tasks: [],
      prerequisite_ids: [],
    });
  });

  it('TaskFormModal edit sends ONLY changed title (omits actual_minutes, status, node_id)', async () => {
    const taskWithActual = { ...mockTask, actual_minutes: 30 };
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      return jsonResponse({ ...taskWithActual, ...body, mastery_reminder: false });
    });

    const onSaved = vi.fn();
    const user = userEvent.setup();

    render(
      <TaskFormModal
        open
        nodes={[mockNodeNumpy, mockNodeFft]}
        editingTask={taskWithActual}
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );

    const titleInput = screen.getByLabelText('任务标题 *');
    await user.clear(titleInput);
    await user.type(titleInput, '新任务标题');
    await user.click(screen.getByRole('button', { name: '保存任务' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const patchCall = fetchMock.mock.calls.find(
      ([url, init]) => String(url) === '/api/v1/tasks/t_01' && init?.method === 'PATCH',
    );
    expect(patchCall).toBeTruthy();
    const sentBody = JSON.parse(String(patchCall![1]?.body));
    expect(sentBody).toEqual({ title: '新任务标题' });
    expect('actual_minutes' in sentBody).toBe(false);
    expect('planned_minutes' in sentBody).toBe(false);
    expect('status' in sentBody).toBe(false);
    expect('node_id' in sentBody).toBe(false);
  });

  it('TaskFormModal edit preserves explicit node_id: null, explicit 0 minutes, and active status change', async () => {
    const taskWithValues = { ...mockTask, planned_minutes: 45, actual_minutes: 25 };
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      return jsonResponse({ ...taskWithValues, ...body, mastery_reminder: false });
    });

    const onSaved = vi.fn();
    const user = userEvent.setup();

    render(
      <TaskFormModal
        open
        nodes={[mockNodeNumpy, mockNodeFft]}
        editingTask={taskWithValues}
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );

    await user.selectOptions(screen.getByLabelText('关联知识节点（可选）'), '');
    await user.selectOptions(screen.getByLabelText('状态'), 'done');
    const plannedInput = screen.getByLabelText('计划时长（分钟）');
    await user.clear(plannedInput);
    await user.type(plannedInput, '0');
    const actualInput = screen.getByLabelText('实际时长（分钟）');
    await user.clear(actualInput);
    await user.type(actualInput, '0');
    await user.click(screen.getByRole('button', { name: '保存任务' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(sentBody).toEqual({
      node_id: null,
      status: 'done',
      planned_minutes: 0,
      actual_minutes: 0,
    });
  });

  it('TaskFormModal create mode sends full POST payload', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      return jsonResponse({ ...mockTask, ...body, id: 't_new' }, 201);
    });

    const onSaved = vi.fn();
    const user = userEvent.setup();

    render(
      <TaskFormModal
        open
        nodes={[mockNodeNumpy, mockNodeFft]}
        defaultDate="2026-12-31"
        defaultNodeId="dsp_fft"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );

    await user.type(screen.getByLabelText('任务标题 *'), '完成 FFT 练习');
    await user.click(screen.getByRole('button', { name: '创建任务' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('/api/v1/tasks');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      title: '完成 FFT 练习',
      task_date: '2026-12-31',
      status: 'todo',
      node_id: 'dsp_fft',
      planned_minutes: 45,
      note: '',
    });
  });
});

describe('M1-P1-001 multiline teaching entries', () => {
  const initial = {
    ...mockNodeFftDetail,
    learning_topics: ['one\ntwo'],
    mastery_criteria: ['a', 'b\nc'],
    practice_tasks: ['d\ne', 'f'],
  };

  it.each(['title', 'unchanged', 'topics'])('preserves untouched arrays when editing %s', async (edit) => {
    vi.restoreAllMocks();
    const user = userEvent.setup();
    const close = vi.fn();
    const saved = vi.fn();
    let server = initial;
    const request = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
      server = { ...server, ...JSON.parse(String(init?.body)) };
      return jsonResponse({ ...server, warning: null });
    });
    render(<NodeFormModal open domains={mockDomains} allNodes={[mockNodeNumpy, mockNodeFft]}
      editingNode={initial} onClose={close} onSaved={saved} />);

    // Another client changes the topics after this editor has opened.
    if (edit === 'title') {
      server = { ...initial, learning_topics: ['remote'] };
      await user.type(screen.getByLabelText('1. 知识名称 *'), ' R2');
    }
    if (edit === 'topics') {
      await user.type(screen.getByPlaceholderText('每行输入一个学习要点'), '{Enter}three');
    }
    await user.click(screen.getByRole('button', { name: '保存修改' }));
    if (edit === 'unchanged') {
      expect(request).not.toHaveBeenCalled();
      expect(close).toHaveBeenCalledOnce();
      return;
    }
    await waitFor(() => expect(saved).toHaveBeenCalledOnce());
    expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual(
      edit === 'title' ? { title: initial.title + ' R2' } : { learning_topics: ['one', 'two', 'three'] },
    );
    if (edit === 'title') expect(server.learning_topics).toEqual(['remote']);
  });
});
