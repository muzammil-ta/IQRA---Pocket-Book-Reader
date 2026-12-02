import { ArrowUpRight, Bookmark, Trash2 } from 'lucide-react';
import type { BookRecord, PageBookmark } from '../types/book';
import { BookCover } from './BookCard';

interface BookmarksViewProps {
  books: BookRecord[];
  onOpenBook: (book: BookRecord, page?: number) => void;
  onRemoveBookmark: (bookId: string, bookmarkId: string) => void;
}

interface FlattenedBookmark {
  book: BookRecord;
  bookmark: PageBookmark;
}

export function BookmarksView({
  books,
  onOpenBook,
  onRemoveBookmark,
}: BookmarksViewProps) {
  const allBookmarks: FlattenedBookmark[] = [];
  for (const book of books) {
    for (const bm of book.bookmarks) {
      allBookmarks.push({ book, bookmark: bm });
    }
  }
  allBookmarks.sort((a, b) => b.bookmark.createdAt - a.bookmark.createdAt);

  const booksInProgress = books.filter((b) => b.lastReadAt !== null || b.currentPage > 1);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-3 sm:pt-8 pb-24 md:pb-12 space-y-8">
      <div>
        <h1 className="font-serif-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Bookmarks & Reading Places
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Jump straight back to where you left off or revisit saved pages.
        </p>
      </div>

      {/* Automatic Where You Left Off Section */}
      {booksInProgress.length > 0 && (
        <section aria-label="Where you left off">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-3">
            Active Reading Places
          </h2>
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800/80 overflow-hidden">
            {booksInProgress.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onOpenBook(book, book.currentPage)}
                className="w-full min-h-[64px] px-4 py-3 flex items-center gap-3.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                <BookCover
                  book={book}
                  className="w-10 h-14 rounded-lg shrink-0 border border-zinc-200/60 dark:border-zinc-800"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-serif-editorial text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {book.title}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                    Left off on Page {book.currentPage} of {book.totalPages}
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Saved Page Bookmarks */}
      <section aria-label="Saved page bookmarks">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-3">
          Saved Page Bookmarks
        </h2>

        {allBookmarks.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800">
            <Bookmark className="w-7 h-7 mx-auto text-zinc-400 dark:text-zinc-500" strokeWidth={1.6} />
            <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No saved page bookmarks yet
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
              While reading any PDF or book, tap the bookmark icon in the reader bar to pin a specific page here.
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800/80 overflow-hidden">
            {allBookmarks.map(({ book, bookmark }) => (
              <div
                key={bookmark.id}
                className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenBook(book, bookmark.page)}
                  className="flex-1 min-w-0 flex items-start gap-3 text-left py-1 cursor-pointer"
                >
                  <Bookmark className="w-4 h-4 text-blue-700 dark:text-blue-400 fill-current mt-1 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-serif-editorial text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {book.title}
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        · Page {bookmark.page}
                      </span>
                    </div>
                    {bookmark.label && (
                      <p className="mt-0.5 text-sm text-zinc-700 dark:text-zinc-300">
                        {bookmark.label}
                      </p>
                    )}
                    {bookmark.excerpt && (
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                        “{bookmark.excerpt}”
                      </p>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveBookmark(book.id, bookmark.id)}
                  aria-label={`Remove bookmark on page ${bookmark.page}`}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
