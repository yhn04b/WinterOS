import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  failCount: 1,
  workerSrc: '',
}));

vi.mock('pdfjs-dist', () => ({
  get GlobalWorkerOptions() {
    if (state.failCount > 0) {
      state.failCount -= 1;
      throw new Error('transient worker config failure');
    }
    return state;
  },
  getDocument: vi.fn(),
}));

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({
  default: '/assets/pdf.worker.min.mjs',
}));

describe('M2-S1-P2-2: loadPdfJs retry recovery', () => {
  beforeEach(() => {
    state.failCount = 1;
    state.workerSrc = '';
  });

  it('clears cached promise on transient failure so subsequent retry succeeds on the same module instance', async () => {
    const { loadPdfJs } = await import('../utils/pdfjs');

    await expect(loadPdfJs()).rejects.toThrow('transient worker config failure');

    const lib = await loadPdfJs();
    expect(lib.GlobalWorkerOptions.workerSrc).toBe('/assets/pdf.worker.min.mjs');
  });
});
