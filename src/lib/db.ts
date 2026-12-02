import type { BookBlobRecord, BookRecord, PageBookmark, ReaderSettings } from '../types/book';

const DB_NAME = 'vellum-reader-db';
const DB_VERSION = 1;
const STORE_BOOKS = 'books';
const STORE_FILES = 'files';

const SETTINGS_KEY = 'vellum-reader-settings';
const THEME_KEY = 'vellum-theme';

const DEFAULT_READER_SETTINGS: ReaderSettings = {
  readerTheme: 'paper',
  fontSize: 18,
  lineHeight: 1.72,
  fontFamily: 'serif',
  pdfNightInvert: true,
  pdfFitMode: 'width',
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open local library database'));
  });
}

export async function getAllBooks(): Promise<BookRecord[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const store = tx.objectStore(STORE_BOOKS);
    const req = store.getAll();
    req.onsuccess = () => {
      const records = (req.result as BookRecord[]) || [];
      records.sort((a, b) => {
        const timeA = a.lastReadAt ?? a.addedAt;
        const timeB = b.lastReadAt ?? b.addedAt;
        return timeB - timeA;
      });
      resolve(records);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getBook(id: string): Promise<BookRecord | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const req = tx.objectStore(STORE_BOOKS).get(id);
    req.onsuccess = () => resolve(req.result as BookRecord | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function getBookFile(id: string): Promise<BookBlobRecord | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const req = tx.objectStore(STORE_FILES).get(id);
    req.onsuccess = () => resolve(req.result as BookBlobRecord | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function saveNewBook(meta: BookRecord, file: BookBlobRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_FILES], 'readwrite');
    tx.objectStore(STORE_BOOKS).put(meta);
    tx.objectStore(STORE_FILES).put(file);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateBookProgress(
  id: string,
  currentPage: number,
  totalPages?: number
): Promise<BookRecord | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readwrite');
    const store = tx.objectStore(STORE_BOOKS);
    const getReq = store.get(id);

    getReq.onsuccess = () => {
      const existing = getReq.result as BookRecord | undefined;
      if (!existing) {
        resolve(undefined);
        return;
      }
      const next: BookRecord = {
        ...existing,
        currentPage: Math.max(1, currentPage),
        totalPages: totalPages ?? existing.totalPages,
        lastReadAt: Date.now(),
      };
      store.put(next);
      tx.oncomplete = () => resolve(next);
    };
    getReq.onerror = () => reject(getReq.error);
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateBookBookmarks(
  id: string,
  bookmarks: PageBookmark[]
): Promise<BookRecord | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readwrite');
    const store = tx.objectStore(STORE_BOOKS);
    const getReq = store.get(id);

    getReq.onsuccess = () => {
      const existing = getReq.result as BookRecord | undefined;
      if (!existing) {
        resolve(undefined);
        return;
      }
      const next: BookRecord = {
        ...existing,
        bookmarks: [...bookmarks].sort((a, b) => a.page - b.page),
      };
      store.put(next);
      tx.oncomplete = () => resolve(next);
    };
    getReq.onerror = () => reject(getReq.error);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteBook(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_FILES], 'readwrite');
    tx.objectStore(STORE_BOOKS).delete(id);
    tx.objectStore(STORE_FILES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function loadReaderSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_READER_SETTINGS;
    return { ...DEFAULT_READER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_READER_SETTINGS;
  }
}

export function saveReaderSettings(settings: ReaderSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function loadAppTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function saveAppTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
