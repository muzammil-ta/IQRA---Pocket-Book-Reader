import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  List,
  Minus,
  Moon,
  Plus,
  Sun,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { getBookFile, loadReaderSettings, saveReaderSettings } from '../lib/db';
import { getPdfJs } from '../lib/parsers';
import type {
  BookRecord,
  PageBookmark,
  ReaderSettings,
  ReaderTheme,
  TextPage,
} from '../types/book';
import { PdfPageCanvas } from './PdfPageCanvas';
import { TextPageView } from './TextPageView';

interface ReaderViewProps {
  book: BookRecord;
  initialPage: number;
  appTheme: 'light' | 'dark';
  onClose: () => void;
  onPageChange: (bookId: string, page: number, totalPages?: number) => void;
  onUpdateBookmarks: (bookId: string, bookmarks: PageBookmark[]) => void;
}

const SURFACE_CLASS: Record<ReaderTheme, string> = {
  paper: 'bg-[#FAF9F6] text-zinc-900',
  sepia: 'bg-[#F4ECD8] text-[#2B2118]',
  night: 'bg-[#111113] text-zinc-100',
};

const CHROME_CLASS: Record<ReaderTheme, string> = {
  paper: 'bg-white/92 text-zinc-900 border-zinc-200/90',
  sepia: 'bg-[#EFE4CC]/95 text-[#2B2118] border-[#DFD1B2]',
  night: 'bg-zinc-950/92 text-zinc-100 border-zinc-800/90',
};

export function ReaderView({
  book,
  initialPage,
  appTheme,
  onClose,
  onPageChange,
  onUpdateBookmarks,
}: ReaderViewProps) {
  const [settings, setSettings] = useState<ReaderSettings>(() => {
    const saved = loadReaderSettings();
    // Respect global dark mode if user hasn't explicitly switched reader theme
    if (appTheme === 'dark' && saved.readerTheme === 'paper') {
      return { ...saved, readerTheme: 'night' };
    }
    return saved;
  });

  const [currentPage, setCurrentPage] = useState<number>(Math.max(1, initialPage));
  const [totalPages, setTotalPages] = useState<number>(Math.max(1, book.totalPages));
  const [showChrome, setShowChrome] = useState<boolean>(true);
  const [activeSheet, setActiveSheet] = useState<'none' | 'settings' | 'bookmarks'>('none');
  const [sheetTab, setSheetTab] = useState<'bookmarks' | 'chapters'>('bookmarks');

  // Document loading state
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [textPages, setTextPages] = useState<TextPage[] | null>(null);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // PDF Zoom multiplier
  const [zoomMultiplier, setZoomMultiplier] = useState<number>(1);

  // Bookmark note input
  const [bookmarkNote, setBookmarkNote] = useState<string>('');
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);

  // Touch swipe tracking
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveReaderSettings(next);
      return next;
    });
  }, []);

  // Load binary file or parsed text pages from IndexedDB
  useEffect(() => {
    let cancelled = false;
    let loadingTask: ReturnType<ReturnType<typeof getPdfJs>['getDocument']> | null = null;

    async function loadDocument() {
      setIsLoadingDoc(true);
      setLoadError(null);
      setPdfDoc(null);
      setTextPages(null);

      try {
        const record = await getBookFile(book.id);
        if (!record) {
          throw new Error('This file is no longer available in local storage.');
        }

        if (book.format === 'pdf') {
          if (!record.data) throw new Error('Missing PDF binary data.');
          const pdfjs = getPdfJs();
          loadingTask = pdfjs.getDocument({ data: new Uint8Array(record.data.slice(0)) });
          const loadedPdf = await loadingTask.promise;
          if (cancelled) {
            await loadingTask.destroy();
            return;
          }
          setPdfDoc(loadedPdf);
          setTotalPages(loadedPdf.numPages);
          const clamped = Math.max(1, Math.min(initialPage, loadedPdf.numPages));
          setCurrentPage(clamped);
          onPageChange(book.id, clamped, loadedPdf.numPages);
        } else {
          const pages = record.pages ?? [];
          if (cancelled) return;
          setTextPages(pages);
          const count = Math.max(1, pages.length);
          setTotalPages(count);
          const clamped = Math.max(1, Math.min(initialPage, count));
          setCurrentPage(clamped);
          onPageChange(book.id, clamped, count);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to open this file.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingDoc(false);
        }
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
    // Only re-run when opening a different book ID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  const goToPage = useCallback(
    (target: number) => {
      const clamped = Math.max(1, Math.min(totalPages, target));
      setCurrentPage(clamped);
      onPageChange(book.id, clamped, totalPages);
    },
    [book.id, onPageChange, totalPages]
  );

  const currentBookmark = book.bookmarks.find((b) => b.page === currentPage);

  const handleToggleCurrentBookmark = useCallback(() => {
    if (currentBookmark) {
      const updated = book.bookmarks.filter((b) => b.id !== currentBookmark.id);
      onUpdateBookmarks(book.id, updated);
      setBookmarkFeedback(`Removed bookmark on page ${currentPage}`);
    } else {
      let excerpt: string | undefined;
      if (textPages && textPages[currentPage - 1]) {
        const firstText = textPages[currentPage - 1].paragraphs[0]?.text;
        if (firstText) excerpt = firstText.slice(0, 110);
      }
      const newBm: PageBookmark = {
        id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`,
        page: currentPage,
        excerpt,
        createdAt: Date.now(),
      };
      onUpdateBookmarks(book.id, [...book.bookmarks, newBm]);
      setBookmarkFeedback(`Bookmarked page ${currentPage}`);
    }
  }, [book.bookmarks, book.id, currentBookmark, currentPage, onUpdateBookmarks, textPages]);

  // Clear bookmark toast after 2.2s
  useEffect(() => {
    if (!bookmarkFeedback) return;
    const timer = window.setTimeout(() => setBookmarkFeedback(null), 2200);
    return () => window.clearTimeout(timer);
  }, [bookmarkFeedback]);

  const handleSaveBookmarkWithNote = () => {
    const trimmed = bookmarkNote.trim();
    if (currentBookmark) {
      const updated = book.bookmarks.map((b) =>
        b.id === currentBookmark.id ? { ...b, label: trimmed || undefined } : b
      );
      onUpdateBookmarks(book.id, updated);
    } else {
      let excerpt: string | undefined;
      if (textPages && textPages[currentPage - 1]) {
        const firstText = textPages[currentPage - 1].paragraphs[0]?.text;
        if (firstText) excerpt = firstText.slice(0, 110);
      }
      const newBm: PageBookmark = {
        id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`,
        page: currentPage,
        label: trimmed || undefined,
        excerpt,
        createdAt: Date.now(),
      };
      onUpdateBookmarks(book.id, [...book.bookmarks, newBm]);
    }
    setBookmarkNote('');
    setBookmarkFeedback(`Saved bookmark on page ${currentPage}`);
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goToPage(currentPage + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(currentPage - 1);
      } else if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleToggleCurrentBookmark();
      } else if (e.key === 'Escape') {
        if (activeSheet !== 'none') {
          setActiveSheet('none');
        } else if (!showChrome) {
          setShowChrome(true);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSheet, currentPage, goToPage, handleToggleCurrentBookmark, onClose, showChrome]);

  // Tap-zone & swipe handler on reading canvas
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    const dt = Date.now() - touchStartRef.current.time;
    touchStartRef.current = null;

    // Horizontal swipe to turn pages when not zoomed in
    if (zoomMultiplier <= 1.05 && dt < 450 && Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) goToPage(currentPage + 1);
      else goToPage(currentPage - 1);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeSheet !== 'none') {
      setActiveSheet('none');
      return;
    }
    // Avoid toggling chrome if user clicked inside text selection
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;

    if (relX < 0.2) {
      goToPage(currentPage - 1);
    } else if (relX > 0.8) {
      goToPage(currentPage + 1);
    } else {
      setShowChrome((prev) => !prev);
    }
  };

  const chromePalette = CHROME_CLASS[settings.readerTheme];
  const progressPct = totalPages > 0 ? Math.round((currentPage / totalPages) * 100) : 0;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col select-none transition-colors duration-200 ${
        SURFACE_CLASS[settings.readerTheme]
      }`}
    >
      {/* Top Distraction-Free Overlay Bar */}
      <header
        className={`fixed top-0 left-0 right-0 z-30 border-b backdrop-blur-md pt-safe transition-all duration-200 ${chromePalette} ${
          showChrome
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-5xl mx-auto px-2 sm:px-4 h-13 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to library"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 pr-2">
              <h1 className="font-serif-editorial text-sm sm:text-base font-semibold truncate">
                {book.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowChrome(false)}
              aria-label="Enter distraction-free reading mode"
              title="Distraction-free mode"
              className="min-w-[44px] min-h-[44px] hidden sm:flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <EyeOff className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSheetTab('bookmarks');
                setActiveSheet(activeSheet === 'bookmarks' ? 'none' : 'bookmarks');
              }}
              aria-label="Chapters and bookmarks"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <List className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSheet(activeSheet === 'settings' ? 'none' : 'settings')}
              aria-label="Reading appearance settings"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Type className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleToggleCurrentBookmark}
              aria-label={currentBookmark ? 'Remove bookmark on this page' : 'Bookmark this page'}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer ${
                currentBookmark ? 'text-blue-600 dark:text-blue-400' : ''
              }`}
            >
              <Bookmark className={`w-5 h-5 ${currentBookmark ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Reading Viewport */}
      <div
        onClick={handleCanvasClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 w-full h-full overflow-hidden relative select-text"
      >
        {isLoadingDoc ? (
          <div className="w-full h-full flex items-center justify-center">
            <p className="text-sm opacity-60">Opening book…</p>
          </div>
        ) : loadError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-medium">{loadError}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-medium cursor-pointer"
            >
              Return to Library
            </button>
          </div>
        ) : book.format === 'pdf' && pdfDoc ? (
          <PdfPageCanvas
            pdfDoc={pdfDoc}
            pageNumber={currentPage}
            fitMode={settings.pdfFitMode}
            zoomMultiplier={zoomMultiplier}
            nightInvert={settings.readerTheme === 'night' && settings.pdfNightInvert}
          />
        ) : textPages && textPages[currentPage - 1] ? (
          <TextPageView
            page={textPages[currentPage - 1]}
            bookTitle={book.title}
            readerTheme={settings.readerTheme}
            fontSize={settings.fontSize}
            lineHeight={settings.lineHeight}
            fontFamily={settings.fontFamily}
          />
        ) : null}

        {/* Subtle Page Indicator when in distraction-free mode */}
        {!showChrome && !isLoadingDoc && !loadError && (
          <div className="pointer-events-none fixed bottom-3 right-4 text-[11px] font-mono-tabular opacity-35">
            {currentPage} / {totalPages}
          </div>
        )}

        {/* Bookmark confirmation toast */}
        {bookmarkFeedback && (
          <div
            role="status"
            className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-zinc-900/90 dark:bg-zinc-100/95 text-white dark:text-zinc-900 text-xs font-medium shadow-md whitespace-nowrap"
          >
            {bookmarkFeedback}
          </div>
        )}
      </div>

      {/* Bottom Scrubber & Page Controls Bar */}
      <footer
        className={`fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md pb-safe transition-all duration-200 ${chromePalette} ${
          showChrome
            ? 'translate-y-0 opacity-100'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-3xl mx-auto px-3 sm:px-6 py-2 flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            aria-label="Previous page"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-colors shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex-1 flex flex-col gap-1">
            <input
              type="range"
              min={1}
              max={Math.max(1, totalPages)}
              value={currentPage}
              onChange={(e) => goToPage(Number(e.target.value))}
              aria-label="Page scrubber"
              className="w-full accent-blue-600 dark:accent-blue-400 cursor-pointer h-2"
            />
            <div className="flex items-center justify-between text-[11px] opacity-70 tabular-nums font-mono-tabular">
              <span>
                Page {currentPage} of {totalPages}
              </span>
              <span>{progressPct}%</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= totalPages}
            aria-label="Next page"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-colors shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </footer>

      {/* Bottom Sheet Backdrop */}
      {activeSheet !== 'none' && (
        <div
          onClick={() => setActiveSheet('none')}
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs"
        />
      )}

      {/* Appearance & Reader Settings Sheet */}
      {activeSheet === 'settings' && (
        <div
          role="dialog"
          aria-label="Reader appearance"
          className="fixed bottom-0 left-0 right-0 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[400px] z-50 rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 p-5 pb-safe shadow-xl"
        >
          <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mb-4 sm:hidden" />
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Reading Appearance</h2>
            <button
              type="button"
              onClick={() => setActiveSheet('none')}
              aria-label="Close appearance settings"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-5">
            {/* Theme Selector */}
            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                Page Theme
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'paper', label: 'Paper', swatch: 'bg-[#FAF9F6] text-zinc-900 border-zinc-300', icon: Sun },
                    { id: 'sepia', label: 'Sepia', swatch: 'bg-[#F4ECD8] text-[#2B2118] border-[#D8C7A4]', icon: Sun },
                    { id: 'night', label: 'Night', swatch: 'bg-[#111113] text-zinc-100 border-zinc-700', icon: Moon },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = settings.readerTheme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateSettings({ readerTheme: item.id })}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        item.swatch
                      } ${active ? 'ring-2 ring-blue-600 dark:ring-blue-400' : 'opacity-85 hover:opacity-100'}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {book.format === 'pdf' ? (
              <>
                {/* PDF Fit & Zoom */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Page Fit
                  </span>
                  <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                    {(
                      [
                        { id: 'width', label: 'Fit Width' },
                        { id: 'page', label: 'Fit Page' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          setZoomMultiplier(1);
                          updateSettings({ pdfFitMode: mode.id });
                        }}
                        className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          settings.pdfFitMode === mode.id
                            ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                            : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Zoom
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setZoomMultiplier((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
                      aria-label="Zoom out"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center text-xs font-mono-tabular">
                      {Math.round(zoomMultiplier * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomMultiplier((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
                      aria-label="Zoom in"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {settings.readerTheme === 'night' && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div>
                      <div className="text-sm font-medium">Night Ink Filter</div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        Softens bright white PDF pages in Night mode
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.pdfNightInvert}
                      onClick={() => updateSettings({ pdfNightInvert: !settings.pdfNightInvert })}
                      className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
                        settings.pdfNightInvert ? 'bg-blue-600' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          settings.pdfNightInvert ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Font Family */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Typeface
                  </span>
                  <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                    <button
                      type="button"
                      onClick={() => updateSettings({ fontFamily: 'serif' })}
                      className={`px-3.5 py-1.5 min-h-[34px] font-serif-editorial text-xs font-medium rounded-lg cursor-pointer ${
                        settings.fontFamily === 'serif'
                          ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      Serif
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings({ fontFamily: 'sans' })}
                      className={`px-3.5 py-1.5 min-h-[34px] text-xs font-medium rounded-lg cursor-pointer ${
                        settings.fontFamily === 'sans'
                          ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      Sans
                    </button>
                  </div>
                </div>

                {/* Font Size */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Text Size
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateSettings({ fontSize: Math.max(14, settings.fontSize - 1) })}
                      aria-label="Decrease font size"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center text-xs font-mono-tabular">
                      {settings.fontSize}px
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSettings({ fontSize: Math.min(26, settings.fontSize + 1) })}
                      aria-label="Increase font size"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Bookmarks & Chapters Drawer Sheet */}
      {activeSheet === 'bookmarks' && (
        <div
          role="dialog"
          aria-label="Book bookmarks and contents"
          className="fixed bottom-0 left-0 right-0 sm:left-auto sm:right-6 sm:bottom-6 sm:w-[420px] max-h-[78vh] flex flex-col z-50 rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 p-5 pb-safe shadow-xl"
        >
          <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto mb-3 sm:hidden" />

          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setSheetTab('bookmarks')}
                className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-lg cursor-pointer tabular-nums ${
                  sheetTab === 'bookmarks'
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Bookmarks ({book.bookmarks.length})
              </button>
              <button
                type="button"
                onClick={() => setSheetTab('chapters')}
                className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-lg cursor-pointer tabular-nums ${
                  sheetTab === 'chapters'
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Contents ({book.chapters.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveSheet('none')}
              aria-label="Close drawer"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-1">
            {sheetTab === 'bookmarks' ? (
              <div className="space-y-4">
                {/* Save bookmark note on current page */}
                <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-800 space-y-2.5">
                  <div className="text-xs font-medium text-zinc-600 dark:text-zinc-300 tabular-nums">
                    {currentBookmark ? `Update bookmark note · Page ${currentPage}` : `Bookmark Page ${currentPage}`}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={bookmarkNote}
                      onChange={(e) => setBookmarkNote(e.target.value)}
                      placeholder="Optional short note…"
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-sm focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={handleSaveBookmarkWithNote}
                      className="min-h-[40px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:text-zinc-950 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      {currentBookmark ? 'Save Note' : 'Pin Page'}
                    </button>
                  </div>
                </div>

                {book.bookmarks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No pinned pages yet in this book.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {book.bookmarks.map((bm) => (
                      <li key={bm.id} className="flex items-center justify-between gap-2 py-2">
                        <button
                          type="button"
                          onClick={() => {
                            goToPage(bm.page);
                            setActiveSheet('none');
                          }}
                          className="flex-1 min-w-0 text-left py-1.5 cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <Bookmark className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 fill-current shrink-0" />
                            <span className="text-sm font-medium tabular-nums">
                              Page {bm.page}
                            </span>
                            {bm.label && (
                              <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                · {bm.label}
                              </span>
                            )}
                          </div>
                          {bm.excerpt && (
                            <p className="mt-0.5 pl-5 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                              “{bm.excerpt}”
                            </p>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBookmarks(
                              book.id,
                              book.bookmarks.filter((item) => item.id !== bm.id)
                            )
                          }
                          aria-label={`Remove bookmark on page ${bm.page}`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : book.chapters.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No table of contents metadata found in this file. Use the page scrubber below to jump anywhere.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {book.chapters.map((ch, idx) => (
                  <li key={`${ch.title}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => {
                        goToPage(ch.page);
                        setActiveSheet('none');
                      }}
                      className="w-full min-h-[44px] py-2.5 px-1 flex items-center justify-between gap-3 text-left hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                    >
                      <span className="text-sm truncate">{ch.title}</span>
                      <span className="text-xs font-mono-tabular text-zinc-400 shrink-0">
                        p. {ch.page}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
