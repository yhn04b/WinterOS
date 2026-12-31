import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataManagementPage } from '../pages/DataManagementPage';
import { jsonResponse } from './fixtures';

describe('DataManagementPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        writable: true,
        value: vi.fn(() => 'blob:mock'),
      });
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        writable: true,
        value: vi.fn(),
      });
    }
  });

  it('surfaces backend CYCLE_DETECTED error with cycle_path on import failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'CYCLE_DETECTED',
            message: '添加该前置依赖会形成循环依赖',
            details: { cycle_path: ['a', 'b', 'a'] },
          },
        },
        422,
      ),
    );

    const user = userEvent.setup();
    render(<DataManagementPage />);

    const textarea = screen.getByLabelText(/或直接粘贴知识树 JSON/);
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({
          schema_version: '1.0',
          domains: [],
          nodes: [],
        }),
      },
    });
    await user.click(screen.getByRole('button', { name: /执行导入/ }));

    expect(await screen.findByText('添加该前置依赖会形成循环依赖')).toBeInTheDocument();
    expect(screen.getByText('CYCLE_DETECTED')).toBeInTheDocument();
    expect(screen.getByText(/a → b → a/)).toBeInTheDocument();
  });

  it('shows client-side JSON_PARSE_ERROR for malformed JSON', async () => {
    const user = userEvent.setup();
    render(<DataManagementPage />);

    const textarea = screen.getByLabelText(/或直接粘贴知识树 JSON/);
    fireEvent.change(textarea, { target: { value: '{broken json' } });
    await user.click(screen.getByRole('button', { name: /执行导入/ }));

    expect(await screen.findByText(/JSON 格式错误/)).toBeInTheDocument();
    expect(screen.getByText('JSON_PARSE_ERROR')).toBeInTheDocument();
  });

  it('displays import success summary and triggers full data export', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/v1/tree/import' && init?.method === 'POST') {
        return jsonResponse({
          mode: 'merge',
          domains_upserted: 8,
          nodes_created: 2,
          nodes_updated: 28,
          nodes_removed: 0,
          edge_count: 40,
        });
      }
      if (url === '/api/v1/export/data') {
        return jsonResponse(
          {
            export_version: '1.0',
            db_schema_version: 1,
            exported_at: '2026-12-31T15:30:00Z',
            domains: [],
            nodes: [],
            edges: [],
            tasks: [],
            study_logs: [],
          },
          200,
          { 'Content-Disposition': 'attachment; filename="winter-os-export-2026-12-31.json"' },
        );
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    render(<DataManagementPage />);

    const textarea = screen.getByLabelText(/或直接粘贴知识树 JSON/);
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({
          schema_version: '1.0',
          domains: [],
          nodes: [],
        }),
      },
    });
    await user.click(screen.getByRole('button', { name: /执行导入/ }));

    expect(await screen.findByText(/知识树导入成功（模式：merge）/)).toBeInTheDocument();
    expect(screen.getByText(/新增节点 2 个/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /下载全量数据快照 JSON/ }));
    expect(
      await screen.findByText(/winter-os-export-2026-12-31\.json/),
    ).toBeInTheDocument();
    expect(screen.getByText(/export_version: "1.1"/)).toBeInTheDocument();
    expect(screen.getByText(/不含 PDF 二进制本体/)).toBeInTheDocument();

    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls.every((u) => u.startsWith('/api/v1/'))).toBe(true);
  });
});
