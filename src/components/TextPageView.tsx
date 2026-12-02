import type { ReaderFont, ReaderTheme, TextPage } from '../types/book';

interface TextPageViewProps {
  page: TextPage;
  bookTitle: string;
  readerTheme: ReaderTheme;
  fontSize: number;
  lineHeight: number;
  fontFamily: ReaderFont;
}

const THEME_STYLES: Record<
  ReaderTheme,
  {
    text: string;
    muted: string;
    quoteText: string;
    divider: string;
  }
> = {
  paper: {
    text: 'text-[#18181B]',
    muted: 'text-zinc-500',
    quoteText: 'text-zinc-700',
    divider: 'border-zinc-200',
  },
  sepia: {
    text: 'text-[#2B2118]',
    muted: 'text-[#7A6855]',
    quoteText: 'text-[#4B3B2B]',
    divider: 'border-[#E2D6BE]',
  },
  night: {
    text: 'text-[#E4E4E7] tracking-[0.01em]',
    muted: 'text-zinc-500',
    quoteText: 'text-zinc-300',
    divider: 'border-zinc-800',
  },
};

export function TextPageView({
  page,
  bookTitle,
  readerTheme,
  fontSize,
  lineHeight,
  fontFamily,
}: TextPageViewProps) {
  const palette = THEME_STYLES[readerTheme];

  return (
    <div className="w-full h-full overflow-y-auto px-5 sm:px-10 py-10 sm:py-14">
      <article className="max-w-[66ch] mx-auto pb-12">
        <header className={`pb-3 mb-6 border-b ${palette.divider} flex items-center justify-between gap-4`}>
          <span className={`text-xs truncate ${palette.muted}`}>
            {page.chapterTitle || bookTitle}
          </span>
          <span className={`text-xs font-mono-tabular shrink-0 ${palette.muted}`}>
            {page.pageNumber}
          </span>
        </header>

        <div
          className={`space-y-4 ${palette.text} ${
            fontFamily === 'serif' ? 'font-serif-editorial' : ''
          }`}
          style={{
            fontSize: `${fontSize}px`,
            lineHeight,
          }}
        >
          {page.paragraphs.map((block, idx) => {
            if (block.type === 'heading') {
              return (
                <h2
                  key={idx}
                  className="font-serif-editorial font-semibold tracking-tight pt-3 pb-1 text-balance"
                  style={{ fontSize: `${Math.round(fontSize * 1.32)}px`, lineHeight: 1.3 }}
                >
                  {block.text}
                </h2>
              );
            }
            if (block.type === 'quote') {
              return (
                <blockquote
                  key={idx}
                  className={`pl-5 pr-2 py-2 italic ${palette.quoteText}`}
                >
                  “{block.text}”
                </blockquote>
              );
            }
            return <p key={idx}>{block.text}</p>;
          })}
        </div>
      </article>
    </div>
  );
}
