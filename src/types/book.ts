export type BookFormat = 'pdf' | 'epub' | 'txt' | 'md';

export type ReaderTheme = 'paper' | 'sepia' | 'night';
export type ReaderFont = 'serif' | 'sans';

export interface PageBookmark {
  id: string;
  page: number;
  label?: string;
  excerpt?: string;
  createdAt: number;
}

export interface ChapterItem {
  title: string;
  page: number;
}

export interface TextPage {
  pageNumber: number;
  chapterTitle?: string;
  paragraphs: Array<{
    type: 'heading' | 'paragraph' | 'quote';
    text: string;
  }>;
}

export interface BookRecord {
  id: string;
  title: string;
  author: string;
  format: BookFormat;
  fileName: string;
  fileSize: number;
  totalPages: number;
  currentPage: number;
  bookmarks: PageBookmark[];
  chapters: ChapterItem[];
  coverDataUrl?: string;
  accentColor: string;
  addedAt: number;
  lastReadAt: number | null;
}

export interface BookBlobRecord {
  id: string;
  data?: ArrayBuffer;
  pages?: TextPage[];
}

export interface ReaderSettings {
  readerTheme: ReaderTheme;
  fontSize: number;
  lineHeight: number;
  fontFamily: ReaderFont;
  pdfNightInvert: boolean;
  pdfFitMode: 'width' | 'page';
}
