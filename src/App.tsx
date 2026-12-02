import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookmarksView } from './components/BookmarksView';
import { HeaderNav, type AppTab } from './components/HeaderNav';
import { LibraryView } from './components/LibraryView';
import { ReaderView } from './components/ReaderView';
import {
  deleteBook,
  getAllBooks,
  loadAppTheme,
  saveAppTheme,
  saveNewBook,
  updateBookBookmarks,
  updateBookProgress,
} from './lib/db';
import { importLocalFile } from './lib/parsers';
import { createSamplePdfBook } from './lib/sampleBook';
import type { BookRecord, PageBookmark } from './types/book';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadAppTheme());
  const [activeTab, setActiveTab] = useState<AppTab>('library');
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [activeReader, setActiveReader] = useState<{
    bookId: string;
    startPage: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveAppTheme(theme);
  }, [theme]);

  // Load saved library from IndexedDB
  useEffect(() => {
    let active = true;
    getAllBooks()
      .then((loaded) => {
        if (active) setBooks(loaded);
      })
      .catch(() => {
        if (active) setImportError('Unable to access local browser storage for your library.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleImportFiles = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setIsImporting(true);
    setImportError(null);

    const importedBooks: BookRecord[] = [];
    const errors: string[] = [];

    for (const file of fileArray) {
      try {
        const { meta, payload } = await importLocalFile(file);
        await saveNewBook(meta, payload);
        importedBooks.push(meta);
      } catch (err) {
        errors.push(
          err instanceof Error ? err.message : `Could not import "${file.name}".`
        );
      }
    }

    if (importedBooks.length > 0) {
      setBooks((prev) => [...importedBooks.reverse(), ...prev]);
      setActiveTab('library');
    }

    if (errors.length > 0) {
      setImportError(errors[0]);
    }

    setIsImporting(false);
  }, []);

  const handleLoadSample = useCallback(async () => {
    setIsImporting(true);
    setImportError(null);
    try {
      const { meta, payload } = await createSamplePdfBook();
      await saveNewBook(meta, payload);
      setBooks((prev) => [meta, ...prev]);
      setActiveReader({ bookId: meta.id, startPage: 1 });
    } catch {
      setImportError('Could not create the sample PDF guide.');
    } finally {
      setIsImporting(false);
    }
  }, []);

  const handleOpenBook = useCallback((book: BookRecord, page?: number) => {
    setActiveReader({
      bookId: book.id,
      startPage: page ?? book.currentPage,
    });
  }, []);

  const handlePageChange = useCallback(
    (bookId: string, page: number, totalPages?: number) => {
      const now = Date.now();
      setBooks((prev) =>
        prev.map((b) =>
          b.id === bookId
            ? {
                ...b,
                currentPage: page,
                totalPages: totalPages ?? b.totalPages,
                lastReadAt: now,
              }
            : b
        )
      );
      updateBookProgress(bookId, page, totalPages).catch(() => {});
    },
    []
  );

  const handleUpdateBookmarks = useCallback(
    (bookId: string, bookmarks: PageBookmark[]) => {
      const sorted = [...bookmarks].sort((a, b) => a.page - b.page);
      setBooks((prev) =>
        prev.map((b) => (b.id === bookId ? { ...b, bookmarks: sorted } : b))
      );
      updateBookBookmarks(bookId, sorted).catch(() => {});
    },
    []
  );

  const handleRemoveSingleBookmark = useCallback(
    (bookId: string, bookmarkId: string) => {
      const target = books.find((b) => b.id === bookId);
      if (!target) return;
      const filtered = target.bookmarks.filter((bm) => bm.id !== bookmarkId);
      handleUpdateBookmarks(bookId, filtered);
    },
    [books, handleUpdateBookmarks]
  );

  const handleDeleteBook = useCallback(async (id: string) => {
    setBooks((prev) => prev.filter((b) => b.id !== id));
    await deleteBook(id).catch(() => {});
  }, []);

  const triggerFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const totalBookmarkCount = useMemo(
    () => books.reduce((sum, b) => sum + b.bookmarks.length, 0),
    [books]
  );

  const activeBook = useMemo(
    () => (activeReader ? books.find((b) => b.id === activeReader.bookId) ?? null : null),
    [activeReader, books]
  );

  // Drag-and-drop onto window when in library
  const handleDragOver = (e: React.DragEvent) => {
    if (activeBook) return;
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    if (activeBook) return;
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleImportFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="min-h-screen bg-[#F8F8F7] dark:bg-[#0B0B0D] text-zinc-900 dark:text-zinc-100 transition-colors"
    >
      {/* Hidden local storage file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.epub,.txt,.md,application/pdf,application/epub+zip,text/plain,text/markdown"
        onChange={(e) => {
          if (e.target.files) {
            handleImportFiles(e.target.files);
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Drag & drop overlay */}
      {isDraggingFile && !activeBook && (
        <div className="fixed inset-0 z-50 bg-blue-600/12 dark:bg-blue-400/12 backdrop-blur-xs border-2 border-dashed border-blue-600 dark:border-blue-400 flex items-center justify-center p-6 pointer-events-none">
          <div className="px-6 py-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-lg text-center">
            <p className="font-serif-editorial text-lg font-semibold">
              Drop PDF or book to add to your library
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Supports PDF, EPUB, TXT, and Markdown
            </p>
          </div>
        </div>
      )}

      {/* Navigation & Shell Views */}
      {!activeBook && (
        <>
          <HeaderNav
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onTriggerUpload={triggerFilePicker}
            theme={theme}
            onToggleTheme={toggleTheme}
            bookmarkCount={totalBookmarkCount}
          />

          {activeTab === 'library' ? (
            <LibraryView
              books={books}
              isLoading={isLoading}
              isImporting={isImporting}
              importError={importError}
              onDismissError={() => setImportError(null)}
              onOpenBook={handleOpenBook}
              onDeleteBook={handleDeleteBook}
              onTriggerUpload={triggerFilePicker}
              onLoadSample={handleLoadSample}
              theme={theme}
              onToggleTheme={toggleTheme}
            />
          ) : (
            <BookmarksView
              books={books}
              onOpenBook={handleOpenBook}
              onRemoveBookmark={handleRemoveSingleBookmark}
            />
          )}
        </>
      )}

      {/* Distraction-Free Reader Overlay */}
      {activeBook && activeReader && (
        <ReaderView
          book={activeBook}
          initialPage={activeReader.startPage}
          appTheme={theme}
          onClose={() => setActiveReader(null)}
          onPageChange={handlePageChange}
          onUpdateBookmarks={handleUpdateBookmarks}
        />
      )}
    </div>
  );
}
