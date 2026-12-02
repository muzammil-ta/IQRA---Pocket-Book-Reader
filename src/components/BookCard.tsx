import { useState } from 'react';
import { Bookmark, Check, Trash2, X } from 'lucide-react';
import type { BookRecord } from '../types/book';

interface BookCardProps {
  book: BookRecord;
  onOpen: (book: BookRecord, page?: number) => void;
  onDelete: (id: string) => void;
}

export function BookCover({
  book,
  className = '',
}: {
  book: BookRecord;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (book.coverDataUrl && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-zinc-100 dark:bg-zinc-800 ${className}`}
      >
        <img
          src={book.coverDataUrl}
          alt={`Cover of ${book.title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: book.accentColor }}
      className={`relative overflow-hidden flex flex-col justify-between p-3 sm:p-4 text-white select-none ${className}`}
    >
      <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-white/75">
        {book.format}
      </div>
      <div>
        <div className="font-serif-editorial text-sm sm:text-base font-semibold leading-snug line-clamp-3 text-white">
          {book.title}
        </div>
        <div className="mt-1 text-[11px] text-white/75 truncate">{book.author}</div>
      </div>
    </div>
  );
}

export function BookCard({ book, onOpen, onDelete }: BookCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const progressPct =
    book.totalPages > 0 ? Math.min(100, Math.round((book.currentPage / book.totalPages) * 100)) : 0;

  return (
    <article className="group relative bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-2xl overflow-hidden transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
      <div className="flex sm:flex-col">
        {/* Clickable main area */}
        <button
          type="button"
          onClick={() => onOpen(book, book.currentPage)}
          className="flex sm:flex-col flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-600"
        >
          {/* Cover Thumbnail */}
          <div className="p-3 sm:p-0 shrink-0">
            <BookCover
              book={book}
              className="w-[72px] h-[98px] rounded-xl sm:w-full sm:h-auto sm:aspect-[3/4] sm:rounded-none border border-zinc-200/60 dark:border-zinc-800 sm:border-0"
            />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 py-3 pr-2 sm:p-4 flex flex-col justify-between">
            <div>
              <h3 className="font-serif-editorial text-[16px] sm:text-[17px] font-semibold leading-snug text-zinc-900 dark:text-zinc-100 line-clamp-2">
                {book.title}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {book.author}
              </p>
            </div>

            <div className="mt-3">
              {/* Unboxed Zero-Pill Metadata */}
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span className="font-medium text-zinc-700 dark:text-zinc-300 uppercase">
                  {book.format}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Page {book.currentPage} of {book.totalPages}
                </span>
                {book.bookmarks.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400">
                      <Bookmark className="w-3 h-3 fill-current" />
                      {book.bookmarks.length}
                    </span>
                  </>
                )}
              </div>

              {/* Reading progress bar */}
              <div className="mt-2 h-1 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 dark:bg-blue-400 rounded-full transition-[width] duration-300"
                  style={{ width: `${Math.max(progressPct, book.currentPage > 1 ? 3 : 0)}%` }}
                />
              </div>
            </div>
          </div>
        </button>

        {/* Delete action (non-intrusive, 44x44 touch target) */}
        <div className="flex items-start sm:items-center justify-end p-1.5 sm:px-3 sm:pb-3 sm:pt-0 sm:border-t sm:border-zinc-100 sm:dark:border-zinc-800/80">
          {confirmingDelete ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onDelete(book.id)}
                aria-label={`Confirm remove ${book.title}`}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-xl text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                aria-label="Cancel removal"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="w-full flex items-center justify-between">
              <span className="hidden sm:inline text-xs text-zinc-500 dark:text-zinc-400 tabular-nums pl-1">
                {progressPct}% read
              </span>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label={`Remove ${book.title} from library`}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
