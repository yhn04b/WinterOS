import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getPaperPdfUrl } from '../api/client';
import type { Paper } from '../api/types';
import { loadPdfJs } from '../utils/pdfjs';
import { ErrorBanner, LoadingCard } from './StatusBadges';

interface PdfPreviewModalProps {
  paper: Paper | null;
  onClose: () => void;
}

type PdfDocumentHandle = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<{
    getViewport: (params: { scale: number }) => { width: number; height: number };
    render: (params: {
      canvas: HTMLCanvasElement;
      viewport: { width: number; height: number };
      transform?: number[];
    }) => { promise: Promise<void>; cancel: () => void };
  }>;
  destroy?: () => Promise<void> | void;
};

const MIN_SCALE = 0.5;
const MAX_SCALE = 2.5;
const SCALE_STEP = 0.25;

type Pinch = {
  ids: number[];
  distance: number;
  from: number;
  to: number;
  /** 起始中点在页面上的相对位置，松手后保持在手指下方 */
  focusX: number;
  focusY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
};

export function PdfPreviewModal({ paper, onClose }: PdfPreviewModalProps) {
  const swipe = useRef<(React.Touch & {started:number}) | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PdfDocumentHandle | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [pinchScale, setPinchScale] = useState<number | null>(null);
  const [layoutWidth, setLayoutWidth] = useState(() => window.innerWidth);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const [loading, setLoading] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pdfUrl = paper ? paper.pdf_url || getPaperPdfUrl(paper.id) : '';

  useEffect(() => {
    if (!paper) {
      setPdfDoc(null);
      setNumPages(0);
      setPageNumber(1);
      setScale(1.0);
      setError(null);
      return;
    }

    let cancelled = false;
    let loadingTask: { promise: Promise<unknown>; destroy?: () => Promise<void> | void } | null =
      null;
    let loadedDoc: PdfDocumentHandle | null = null;

    setLoading(true);
    setError(null);
    setPdfDoc(null);
    setNumPages(0);
    setPageNumber(1);
    setScale(1.0);

    (async () => {
      try {
        const pdfjsLib = await loadPdfJs();
        if (cancelled) return;
        loadingTask = pdfjsLib.getDocument({ url: pdfUrl });
        const doc = (await loadingTask.promise) as unknown as PdfDocumentHandle;
        if (cancelled) {
          await doc.destroy?.();
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? `PDF 在线预览加载失败：${err.message}`
              : 'PDF 在线预览加载失败，请尝试在新标签页打开原始 PDF';
          setError(message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (loadingTask?.destroy) {
        Promise.resolve(loadingTask.destroy()).catch(() => undefined);
      }
      if (loadedDoc?.destroy) {
        Promise.resolve(loadedDoc.destroy()).catch(() => undefined);
      }
    };
  }, [paper, pdfUrl]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel: () => void } | null = null;

    setRendering(true);
    setError(null);

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const canvas = canvasRef.current;
        // 100% 以适应阅读区宽度为上限，放大后按实际尺寸显示并可横向滚动
        const container = viewportRef.current;
        let available = 0;
        if (container) {
          const style = window.getComputedStyle(container);
          available =
            container.clientWidth -
            (parseFloat(style.paddingLeft) || 0) -
            (parseFloat(style.paddingRight) || 0);
        }
        const natural = page.getViewport({ scale: 1 }).width;
        const fit = available > 0 ? Math.min(1, available / natural) : 1;
        const viewport = page.getViewport({ scale: scale * fit });
        const outputScale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8000000 / (viewport.width * viewport.height)));

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform =
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

        renderTask = page.render({
          canvas,
          viewport,
          transform,
        });
        await renderTask.promise;
      } catch (err) {
        const name = err && typeof err === 'object' && 'name' in err
          ? String((err as { name?: unknown }).name)
          : '';
        if (!cancelled && name !== 'RenderingCancelledException') {
          setError(
            err instanceof Error
              ? `第 ${pageNumber} 页渲染失败：${err.message}`
              : `第 ${pageNumber} 页渲染失败，请尝试在新标签页打开原始 PDF`,
          );
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Ignore cancellation errors on unmount/page change
        }
      }
    };
  }, [pdfDoc, pageNumber, scale, layoutWidth]);

  useEffect(() => {
    const onResize = () => setLayoutWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 双指缩放：手势中只做 CSS 变换，松手后按最终比例重新渲染。
  // 使用原生监听是因为 React 的 touchmove 为 passive，无法阻止整页缩放。
  useEffect(() => {
    const container = viewportRef.current;
    if (!container || !pdfDoc) return;
    let pinch: Pinch | null = null;

    const inside = (touches: TouchList) =>
      Array.from(touches).filter((t) => container.contains(t.target as Node));
    const measure = (a: Touch, b: Touch) => ({
      distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    });

    const reset = () => {
      pinch = null;
      setPinchScale(null);
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.style.transform = '';
        canvas.style.transformOrigin = '';
      }
    };

    const onStart = (event: TouchEvent) => {
      const touches = inside(event.touches);
      if (touches.length < 2) return;
      reset();
      const canvas = canvasRef.current;
      if (touches.length !== 2 || !canvas) return;
      const [a, b] = touches;
      const { distance, x, y } = measure(a, b);
      if (distance <= 0) return;
      const rect = canvas.getBoundingClientRect();
      const focusX = rect.width ? (x - rect.left) / rect.width : 0.5;
      const focusY = rect.height ? (y - rect.top) / rect.height : 0.5;
      pinch = {
        ids: [a.identifier, b.identifier],
        distance,
        from: scaleRef.current,
        to: scaleRef.current,
        focusX,
        focusY,
        startX: x,
        startY: y,
        x,
        y,
      };
      canvas.style.transformOrigin = `${focusX * 100}% ${focusY * 100}%`;
    };

    const onMove = (event: TouchEvent) => {
      const touches = inside(event.touches);
      if (touches.length < 2) return;
      if (event.cancelable) event.preventDefault();
      const canvas = canvasRef.current;
      if (!pinch || !canvas) return;
      const [a, b] = pinch.ids.map((id) => touches.find((t) => t.identifier === id));
      if (!a || !b) return;
      const next = measure(a, b);
      pinch.to = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, (pinch.from * next.distance) / pinch.distance),
      );
      pinch.x = next.x;
      pinch.y = next.y;
      canvas.style.transform = `translate(${next.x - pinch.startX}px, ${next.y - pinch.startY}px) scale(${pinch.to / pinch.from})`;
      setPinchScale(pinch.to);
    };

    const onEnd = (event: TouchEvent) => {
      if (!pinch) return;
      const remaining = inside(event.touches).map((t) => t.identifier);
      if (pinch.ids.every((id) => remaining.includes(id))) return;
      const { from, to, focusX, focusY, x, y } = pinch;
      const final = Math.round(to * 100) / 100;
      const canvas = canvasRef.current;
      reset();
      if (!canvas || final === from) return;
      // 先拉伸现有位图到目标尺寸，避免重新渲染前闪回原大小
      const ratio = final / from;
      canvas.style.width = `${Math.floor((parseFloat(canvas.style.width) || 0) * ratio)}px`;
      canvas.style.height = `${Math.floor((parseFloat(canvas.style.height) || 0) * ratio)}px`;
      const rect = canvas.getBoundingClientRect();
      container.scrollLeft += rect.left + focusX * rect.width - x;
      container.scrollTop += rect.top + focusY * rect.height - y;
      scaleRef.current = final;
      setScale(final);
    };

    // iOS Safari 的私有手势事件，阻止其缩放整页
    const preventGesture = (event: Event) => event.preventDefault();

    container.addEventListener('touchstart', onStart, { passive: true });
    container.addEventListener('touchmove', onMove, { passive: false });
    container.addEventListener('touchend', onEnd);
    container.addEventListener('touchcancel', reset);
    container.addEventListener('gesturestart', preventGesture);
    container.addEventListener('gesturechange', preventGesture);
    return () => {
      container.removeEventListener('touchstart', onStart);
      container.removeEventListener('touchmove', onMove);
      container.removeEventListener('touchend', onEnd);
      container.removeEventListener('touchcancel', reset);
      container.removeEventListener('gesturestart', preventGesture);
      container.removeEventListener('gesturechange', preventGesture);
      reset();
    };
  }, [pdfDoc, pageNumber]);

  if (!paper) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/75 backdrop-blur-[1px] sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="PDF 在线预览"
        className="flex h-full w-full flex-col overflow-hidden bg-slate-100 shadow-2xl sm:rounded-2xl"
      >
        {/* Top Toolbar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-bold text-slate-900">
              {paper.title}
            </h2>
            <p className="truncate text-xs text-slate-500">
              {paper.pdf_filename ?? `${paper.id}.pdf`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Pagination */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                aria-label="上一页"
                disabled={pageNumber <= 1 || !pdfDoc}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span
                aria-live="polite"
                className="min-w-[74px] text-center text-xs font-semibold tabular-nums text-slate-700"
              >
                {numPages > 0 ? `${pageNumber} / ${numPages}` : '- / -'}
              </span>
              <button
                type="button"
                aria-label="下一页"
                disabled={numPages === 0 || pageNumber >= numPages}
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Zoom */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                aria-label="缩小 PDF"
                disabled={scale <= MIN_SCALE || !pdfDoc}
                onClick={() =>
                  setScale((s) =>
                    Math.max(MIN_SCALE, Math.round((s - SCALE_STEP) * 100) / 100),
                  )
                }
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[48px] text-center text-xs font-semibold tabular-nums text-slate-700">
                {Math.round((pinchScale ?? scale) * 100)}%
              </span>
              <button
                type="button"
                aria-label="放大 PDF"
                disabled={scale >= MAX_SCALE || !pdfDoc}
                onClick={() =>
                  setScale((s) =>
                    Math.min(MAX_SCALE, Math.round((s + SCALE_STEP) * 100) / 100),
                  )
                }
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="重置缩放"
                disabled={!pdfDoc}
                onClick={() => setScale(1.0)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {/* Fallback Open Raw PDF Link */}
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 text-xs font-semibold text-sky-700 hover:bg-sky-100"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>新标签页打开原始 PDF</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭 PDF 预览"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Canvas Viewport */}
        <div ref={viewportRef} data-testid="pdf-preview-viewport" onTouchStart={e => {
          swipe.current = e.touches.length === 1 ? {clientX:e.touches[0].clientX,clientY:e.touches[0].clientY,identifier:e.touches[0].identifier,started:e.timeStamp} as React.Touch & {started:number} : null;
        }} onTouchCancel={() => { swipe.current = null }}
        onTouchMove={e => {
          const start = swipe.current;
          if (e.touches.length !== 1 || (start && Math.abs(start.clientY - e.touches[0].clientY) > 40)) swipe.current = null;
        }} onTouchEnd={e => {
          const start = swipe.current;
          swipe.current = null;
          if (!start || e.timeStamp - start.started > 600 || !numPages || e.touches.length || e.changedTouches.length !== 1 || e.currentTarget.scrollWidth > e.currentTarget.clientWidth) return;
          const direction = pageSwipe(start, e.changedTouches[0]);
          if (direction) setPageNumber(p => Math.max(1, Math.min(numPages,p + direction)));
        }} className="winter-scroll flex flex-1 flex-col items-center overflow-auto overscroll-contain p-4 [touch-action:pan-x_pan-y] sm:p-6">
          {error && (
            <div className="mb-4 w-full max-w-2xl space-y-3">
              <ErrorBanner error={error} />
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-sm text-slate-700">
                <p className="mb-3">
                  当前浏览器或环境无法完成 Canvas 渲染，可使用下方兜底入口直接查看原文件。
                </p>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
                >
                  <ExternalLink className="h-4 w-4" />
                  新标签页打开原始 PDF
                </a>
              </div>
            </div>
          )}

          {loading && <LoadingCard text="正在加载 PDF 文档…" />}

          {!loading && pdfDoc && (
            <div className="relative mx-auto flex shrink-0 flex-col items-center">
              {rendering && (
                <div className="absolute top-2 z-10 whitespace-nowrap rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
                  正在渲染第 {pageNumber} 页…
                </div>
              )}
              <canvas
                ref={canvasRef}
                data-testid="pdf-preview-canvas"
                className="rounded-lg bg-white shadow-lg ring-1 ring-slate-200"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function pageSwipe(start: React.Touch, end: React.Touch) {
  const dx = start.clientX - end.clientX;
  if (start.identifier !== end.identifier || Math.abs(start.clientY - end.clientY) > 40 || Math.abs(dx) <= 85) return 0;
  return Math.sign(dx);
}
