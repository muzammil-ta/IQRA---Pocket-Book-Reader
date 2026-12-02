import { useMemo, useState } from 'react';
import { ArrowRight, BookPlus, FileText, Moon, Search, Sun, X } from 'lucide-react';
import type { BookRecord } from '../types/book';
import { BookCard, BookCover } from './BookCard';
import { PWAInstallButton } from './PWAInstallButton';

interface LibraryViewProps {
  books: BookRecord[];
  isLoading: boolean;
  isImporting: boolean;
  importError: string | null;
  onDismissError: () => void;
  onOpenBook: (book: BookRecord, page?: number) => void;
  onDeleteBook: (id: string) => void;
  onTriggerUpload: () => void;
  onLoadSample: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

type FilterKind = 'all' | 'pdf' | 'books';

export function LibraryView({
  books,
  isLoading,
  isImporting,
  importError,
  onDismissError,
  onOpenBook,
  onDeleteBook,
  onTriggerUpload,
  onLoadSample,
  theme,
  onToggleTheme,
}: LibraryViewProps) {
  const [filter, setFilter] = useState<FilterKind>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Focal anchor: most recently read book
  const continueBook = useMemo(() => {
    if (books.length === 0) return null;
    const readBooks = books.filter((b) => b.lastReadAt !== null);
    if (readBooks.length > 0) {
      return [...readBooks].sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0))[0];
    }
    return books[0];
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (filter === 'pdf' && book.format !== 'pdf') return false;
      if (filter === 'books' && book.format === 'pdf') return false;
      if (q) {
        return (
          book.title.toLowerCase().includes(q) ||
          book.author.toLowerCase().includes(q) ||
          book.fileName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [books, filter, searchQuery]);

  const continuePct =
    continueBook && continueBook.totalPages > 0
      ? Math.min(100, Math.round((continueBook.currentPage / continueBook.totalPages) * 100))
      : 0;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-8 pb-24 md:pb-12">
      {/* Import error banner */}
      {importError && (
        <div
          role="alert"
          className="mb-5 p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 flex items-center justify-between gap-4"
        >
          <p className="text-sm text-red-800 dark:text-red-200">{importError}</p>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading ? (
        <div className="space-y-6">
          <div className="h-44 rounded-3xl bg-zinc-200/70 dark:bg-zinc-900 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="h-28 sm:h-64 rounded-2xl bg-zinc-200/60 dark:bg-zinc-900 animate-pulse" />
            <div className="h-28 sm:h-64 rounded-2xl bg-zinc-200/60 dark:bg-zinc-900 animate-pulse" />
          </div>
        </div>
      ) : books.length === 0 ? (
        /* Empty Shelf State */
        <section className="py-10 sm:py-16 px-5 sm:px-10 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-center max-w-2xl mx-auto mt-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center">
            <BookPlus className="w-7 h-7" strokeWidth={1.75} />
          </div>
          <h1 className="mt-5 font-serif-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
            Your quiet local reading shelf
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
            Import PDFs, EPUBs, or text books from your device. Your current page and bookmarks stay saved locally so you always pick up right where you left off.
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onTriggerUpload}
              disabled={isImporting}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-400 text-white dark:text-zinc-950 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isImporting ? 'Importing file…' : 'Add PDF or Book from Device'}
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isImporting}
              className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <FileText className="w-4 h-4" />
              <span>Try Sample PDF Guide</span>
            </button>
          </div>
          <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-500">
            Supports PDF, EPUB, TXT, and Markdown · Stored offline in your browser
          </p>
        </section>
      ) : (
        <div className="space-y-8">
          {/* Focal Anchor: Continue Reading Hero Card */}
          {continueBook && (
            <section aria-label="Continue reading">
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-3xl p-4 sm:p-6 flex items-stretch gap-4 sm:gap-6">
                <button
                  type="button"
                  onClick={() => onOpenBook(continueBook, continueBook.currentPage)}
                  className="shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded-xl"
                >
                  <BookCover
                    book={continueBook}
                    className="w-24 h-32 sm:w-32 sm:h-44 rounded-xl border border-zinc-200/60 dark:border-zinc-800"
                  />
                </button>

                <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                  <div>
                    <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                      {continueBook.lastReadAt ? 'Pick up where you left off' : 'Ready to read'}
                    </p>
                    <h1 className="mt-1 font-serif-editorial text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 line-clamp-2 text-balance">
                      {continueBook.title}
                    </h1>
                    <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400 truncate">
                      {continueBook.author}
                    </p>
                  </div>

                  <div className="mt-4 space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mb-1.5">
                        <span>
                          Page {continueBook.currentPage} of {continueBook.totalPages}
                        </span>
                        <span>{continuePct}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-700 dark:bg-blue-400 rounded-full transition-[width] duration-300"
                          style={{
                            width: `${Math.max(continuePct, continueBook.currentPage > 1 ? 3 : 0)}%`,
                          }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenBook(continueBook, continueBook.currentPage)}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-400 text-white dark:text-zinc-950 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Resume Page {continueBook.currentPage}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Workspace Toolbar: Filter Tabs, Search, Desktop Theme Toggle */}
          <section aria-label="Library collection">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div className="flex items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filter library by format"
                  className="inline-flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 rounded-xl border border-zinc-200/80 dark:border-zinc-800"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'pdf', label: 'PDF' },
                      { id: 'books', label: 'Books' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={filter === tab.id}
                      onClick={() => setFilter(tab.id)}
                      className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        filter === tab.id
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Desktop theme toggle & install action inside workspace toolbar */}
                <div className="hidden md:flex items-center gap-2">
                  <PWAInstallButton />
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                    className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-4 h-4" />
                        <span>Light</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-4 h-4" />
                        <span>Dark</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title or author…"
                  aria-label="Search library"
                  className="w-full min-h-[44px] sm:min-h-[40px] pl-10 pr-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
                />
              </div>
            </div>

            {isImporting && (
              <div className="mb-4 px-4 py-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 text-sm text-blue-800 dark:text-blue-200">
                Processing file and generating cover…
              </div>
            )}

            {filteredBooks.length === 0 ? (
              <div className="py-12 text-center rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No books match your current filter.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
                {filteredBooks.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    onOpen={onOpenBook}
                    onDelete={onDeleteBook}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
