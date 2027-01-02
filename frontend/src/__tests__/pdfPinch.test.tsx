import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfPreviewModal } from '../components/PdfPreviewModal';
import type { Paper } from '../api/types';
import { loadPdfJs } from '../utils/pdfjs';

vi.mock('../utils/pdfjs', () => ({ loadPdfJs: vi.fn() }));

const paper = { id: 'p1', title: '测试论文', pdf_url: '/p.pdf' } as Paper;
const renderPage = vi.fn(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));

beforeEach(() => {
  renderPage.mockClear();
  vi.mocked(loadPdfJs).mockResolvedValue({
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: 3,
        getPage: async () => ({
          getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
          render: renderPage,
        }),
      }),
    }),
  } as unknown as Awaited<ReturnType<typeof loadPdfJs>>);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Point = [id: number, x: number, y: number];

function touch(target: Element, type: string, touches: Point[], changed: Point[] = touches) {
  const list = (points: Point[]) =>
    points.map(([identifier, clientX, clientY]) => ({ identifier, clientX, clientY, target }));
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    touches: { value: list(touches) },
    changedTouches: { value: list(changed) },
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

const apart = (d: number): Point[] => [[1, 300 - d / 2, 300], [2, 300 + d / 2, 300]];

async function open() {
  render(<PdfPreviewModal paper={paper} onClose={() => undefined} />);
  const canvas = (await screen.findByTestId('pdf-preview-canvas')) as HTMLCanvasElement;
  await waitFor(() => expect(canvas.style.width).not.toBe(''));
  return { canvas, viewport: screen.getByTestId('pdf-preview-viewport') };
}

function pinch(target: Element, from: number, to: number) {
  touch(target, 'touchstart', apart(from));
  touch(target, 'touchmove', apart(to));
  touch(target, 'touchend', [apart(to)[1]], [apart(to)[0]]);
  touch(target, 'touchend', [], [apart(to)[1]]);
}

describe('V1-FE-PDF-1 PDF pinch zoom', () => {
  it('previews smoothly without re-rendering, then commits once on release', async () => {
    const { canvas, viewport } = await open();
    renderPage.mockClear();

    touch(viewport, 'touchstart', apart(100));
    const move = touch(viewport, 'touchmove', apart(150));
    expect(move.defaultPrevented).toBe(true);
    expect(canvas.style.transform).toContain('scale(1.5)');
    expect(screen.getByText('150%')).toBeTruthy();
    expect(renderPage).not.toHaveBeenCalled();

    touch(viewport, 'touchend', [], apart(150));
    expect(canvas.style.transform).toBe('');
    expect(canvas.style.width).toBe('900px');
    expect(canvas.style.height).toBe('1200px');
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(1));
    expect(screen.getByText('150%')).toBeTruthy();
  });

  it('clamps to the 50% and 250% bounds and keeps buttons in sync', async () => {
    const { viewport } = await open();
    pinch(viewport, 50, 600);
    expect(screen.getByText('250%')).toBeTruthy();
    expect(screen.getByRole('button', { name: '放大 PDF' })).toHaveProperty('disabled', true);
    pinch(viewport, 600, 20);
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByRole('button', { name: '缩小 PDF' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: '放大 PDF' }));
    expect(screen.getByText('75%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '重置缩放' }));
    expect(screen.getByText('100%')).toBeTruthy();
  });

  it.each(['touchcancel', 'third finger'])('reverts the preview on %s', async (kind) => {
    const { canvas, viewport } = await open();
    touch(viewport, 'touchstart', apart(100));
    touch(viewport, 'touchmove', apart(200));
    if (kind === 'touchcancel') touch(viewport, 'touchcancel', [], apart(200));
    else touch(viewport, 'touchstart', [...apart(200), [3, 10, 10]], [[3, 10, 10]]);
    touch(viewport, 'touchend', [], apart(200));
    expect(canvas.style.transform).toBe('');
    expect(canvas.style.width).toBe('600px');
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText('1 / 3')).toBeTruthy();
  });

  it('never turns the page when two fingers lift, then still allows a one-finger swipe', async () => {
    const { viewport } = await open();
    touch(viewport, 'touchstart', [[1, 500, 300]]);
    touch(viewport, 'touchstart', [[1, 500, 300], [2, 600, 300]], [[2, 600, 300]]);
    touch(viewport, 'touchmove', [[1, 100, 300], [2, 200, 300]]);
    touch(viewport, 'touchend', [[1, 100, 300]], [[2, 200, 300]]);
    touch(viewport, 'touchmove', [[1, 20, 300]]);
    touch(viewport, 'touchend', [], [[1, 20, 300]]);
    expect(screen.getByText('1 / 3')).toBeTruthy();

    touch(viewport, 'touchstart', [[3, 500, 300]]);
    const move = touch(viewport, 'touchmove', [[3, 300, 305]]);
    expect(move.defaultPrevented).toBe(false);
    touch(viewport, 'touchend', [], [[3, 300, 305]]);
    expect(screen.getByText('2 / 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '下一页' }));
    expect(screen.getByText('3 / 3')).toBeTruthy();
  });

  it('keeps the pinched point under the fingers by scrolling', async () => {
    const { canvas, viewport } = await open();
    vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => {
      const width = parseFloat(canvas.style.width);
      return { left: -viewport.scrollLeft, top: -viewport.scrollTop, width, height: (width * 4) / 3 } as DOMRect;
    });
    pinch(viewport, 100, 200);
    // 手指中点 (300, 300) 对应页面上的同一位置，放大两倍后应滚动 300px
    expect(viewport.scrollLeft).toBe(300);
    expect(viewport.scrollTop).toBe(300);
  });

  it('fits a narrow screen at 100% without distortion and still zooms past it', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    const { canvas, viewport } = await open();
    expect(canvas.style.width).toBe('300px');
    expect(canvas.style.height).toBe('400px');
    expect(canvas.className).not.toContain('max-w-full');
    pinch(viewport, 100, 200);
    await waitFor(() => expect(canvas.style.width).toBe('600px'));
    expect(canvas.style.height).toBe('800px');
  });
});
