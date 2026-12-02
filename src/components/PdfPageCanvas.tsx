import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  fitMode: 'width' | 'page';
  zoomMultiplier: number;
  nightInvert: boolean;
}

export function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  fitMode,
  zoomMultiplier,
  nightInvert,
}: PdfPageCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [isRendering, setIsRendering] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (containerSize.width === 0 || containerSize.height === 0) return;

    async function renderPage() {
      setIsRendering(true);
      setRenderError(null);

      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        const safePage = Math.max(1, Math.min(pageNumber, pdfDoc.numPages));
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const horizontalPadding = containerSize.width < 640 ? 16 : 48;
        const verticalPadding = containerSize.width < 640 ? 24 : 48;
        const availW = Math.max(200, containerSize.width - horizontalPadding);
        const availH = Math.max(240, containerSize.height - verticalPadding);

        const fitWidthScale = availW / baseViewport.width;
        const fitPageScale = Math.min(availW / baseViewport.width, availH / baseViewport.height);
        const baseScale = fitMode === 'page' ? fitPageScale : Math.min(fitWidthScale, 1.85);
        const cssScale = Math.max(0.4, baseScale * zoomMultiplier);

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const displayViewport = page.getViewport({ scale: cssScale });
        const renderViewport = page.getViewport({ scale: cssScale * dpr });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.max(1, Math.floor(renderViewport.width));
        canvas.height = Math.max(1, Math.floor(renderViewport.height));
        canvas.style.width = `${Math.floor(displayViewport.width)}px`;
        canvas.style.height = `${Math.floor(displayViewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const task = page.render({
          canvasContext: ctx,
          viewport: renderViewport,
          canvas,
        });
        renderTaskRef.current = task;
        await task.promise;

        if (!cancelled) {
          setIsRendering(false);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const name = err && typeof err === 'object' && 'name' in err ? (err as { name: string }).name : '';
        if (name === 'RenderingCancelledException') return;
        setRenderError('Could not render this PDF page.');
        setIsRendering(false);
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNumber, fitMode, zoomMultiplier, containerSize]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full overflow-auto flex items-center justify-center p-2 sm:p-6"
    >
      {renderError ? (
        <div className="px-5 py-4 rounded-2xl bg-red-50 dark:bg-red-950/50 text-sm text-red-700 dark:text-red-200">
          {renderError}
        </div>
      ) : (
        <div className="relative m-auto flex items-center justify-center">
          <canvas
            ref={canvasRef}
            className={`rounded-sm shadow-sm transition-opacity duration-150 ${
              isRendering ? 'opacity-80' : 'opacity-100'
            }`}
            style={
              nightInvert
                ? { filter: 'invert(0.91) hue-rotate(180deg) contrast(0.95)' }
                : undefined
            }
          />
        </div>
      )}
    </div>
  );
}
