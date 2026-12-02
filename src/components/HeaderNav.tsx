import { BookOpen, Bookmark, Moon, Plus, Sun } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

export type AppTab = 'library' | 'bookmarks';

interface HeaderNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onTriggerUpload: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  bookmarkCount: number;
}

export function HeaderNav({
  activeTab,
  onSelectTab,
  onTriggerUpload,
  theme,
  onToggleTheme,
  bookmarkCount,
}: HeaderNavProps) {
  return (
    <>
      {/* Desktop 3-Zone Top Bar */}
      <header className="hidden md:block border-b border-zinc-200/80 dark:border-zinc-800/90 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('library')}
            className="font-serif-editorial text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded-sm cursor-pointer"
          >
            IQRA Book Reader
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="flex items-center gap-8 text-sm font-medium" aria-label="Primary navigation">
            <button
              type="button"
              onClick={() => onSelectTab('library')}
              className={`py-2 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                activeTab === 'library'
                  ? 'border-blue-600 dark:border-blue-400 text-zinc-900 dark:text-zinc-50'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Library
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('bookmarks')}
              className={`py-2 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer tabular-nums ${
                activeTab === 'bookmarks'
                  ? 'border-blue-600 dark:border-blue-400 text-zinc-900 dark:text-zinc-50'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Bookmarks{bookmarkCount > 0 ? ` (${bookmarkCount})` : ''}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-400 text-white dark:text-zinc-950 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Plus className="w-4 h-4" strokeWidth={2.2} />
              <span>Add PDF or Book</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Header (non-sticky so fixed surface stays <= 15% of mobile viewport) */}
      <header className="md:hidden px-4 pt-safe pt-3 pb-2 flex items-center justify-between gap-2">
        <span className="font-serif-editorial text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0">
          IQRA Book Reader
        </span>
        <div className="flex items-center gap-1.5">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Bottom Thumb Navigation Bar (56px + safe area < 9% of viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/92 dark:bg-zinc-950/92 backdrop-blur-md border-t border-zinc-200/90 dark:border-zinc-800/90 pb-safe"
      >
        <div className="grid grid-cols-3 items-center h-14">
          <button
            type="button"
            onClick={() => onSelectTab('library')}
            className={`min-h-[44px] flex flex-col items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'library'
                ? 'text-blue-700 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <BookOpen className="w-5 h-5" strokeWidth={activeTab === 'library' ? 2.2 : 1.75} />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">Library</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('bookmarks')}
            className={`min-h-[44px] flex flex-col items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'bookmarks'
                ? 'text-blue-700 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Bookmark className="w-5 h-5" strokeWidth={activeTab === 'bookmarks' ? 2.2 : 1.75} />
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap tabular-nums">
              Bookmarks{bookmarkCount > 0 ? ` · ${bookmarkCount}` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={onTriggerUpload}
            className="min-h-[44px] flex flex-col items-center justify-center text-zinc-800 dark:text-zinc-200 active:scale-95 transition-transform cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-blue-700 dark:bg-blue-500 text-white dark:text-zinc-950 flex items-center justify-center">
              <Plus className="w-4 h-4" strokeWidth={2.4} />
            </span>
            <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">Add File</span>
          </button>
        </div>
      </nav>
    </>
  );
}
