import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  BookBlobRecord,
  BookFormat,
  BookRecord,
  ChapterItem,
  TextPage,
} from '../types/book';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const COVER_ACCENTS = [
  '#1E3A8A',
  '#0F766E',
  '#374151',
  '#4338CA',
  '#115E59',
  '#1E293B',
];

function pickAccent(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return COVER_ACCENTS[Math.abs(hash) % COVER_ACCENTS.length];
}

function cleanTitleFromFilename(fileName: string): string {
  return fileName
    .replace(/\.(pdf|epub|txt|md)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectFormat(fileName: string): BookFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.epub')) return 'epub';
  if (lower.endsWith('.txt')) return 'txt';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  return null;
}

export function getPdfJs() {
  return pdfjsLib;
}

async function parsePdfFile(
  file: File,
  arrayBuffer: ArrayBuffer,
  id: string
): Promise<{ meta: BookRecord; payload: BookBlobRecord }> {
  // Slice buffer so pdfjs worker transfer does not detach the buffer we store in IndexedDB
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer.slice(0)),
  });
  const pdf = await loadingTask.promise;

  let title = cleanTitleFromFilename(file.name);
  let author = 'Local PDF';
  try {
    const metadata = await pdf.getMetadata();
    const info = metadata?.info as Record<string, unknown> | undefined;
    if (info && typeof info.Title === 'string' && info.Title.trim().length > 1) {
      title = info.Title.trim();
    }
    if (info && typeof info.Author === 'string' && info.Author.trim().length > 0) {
      author = info.Author.trim();
    }
  } catch {
    // Fallback to filename
  }

  // Extract outline chapters if available
  const chapters: ChapterItem[] = [];
  try {
    const outline = await pdf.getOutline();
    if (outline && outline.length > 0) {
      const flat = outline.slice(0, 40);
      for (const item of flat) {
        try {
          let dest = item.dest;
          if (typeof dest === 'string') {
            dest = await pdf.getDestination(dest);
          }
          if (Array.isArray(dest) && dest[0]) {
            const pageIndex = await pdf.getPageIndex(dest[0]);
            chapters.push({
              title: item.title || `Page ${pageIndex + 1}`,
              page: pageIndex + 1,
            });
          }
        } catch {
          // Skip unresolvable outline item
        }
      }
    }
  } catch {
    // No outline available
  }

  // Generate first-page thumbnail cover
  let coverDataUrl: string | undefined;
  try {
    const page1 = await pdf.getPage(1);
    const viewport = page1.getViewport({ scale: 1 });
    const targetWidth = 300;
    const scale = targetWidth / viewport.width;
    const thumbViewport = page1.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(thumbViewport.width));
    canvas.height = Math.max(1, Math.floor(thumbViewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page1.render({ canvasContext: ctx, viewport: thumbViewport, canvas }).promise;
      coverDataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }
  } catch {
    // Fallback to typographic cover
  }

  const totalPages = pdf.numPages;
  await loadingTask.destroy();

  return {
    meta: {
      id,
      title,
      author,
      format: 'pdf',
      fileName: file.name,
      fileSize: file.size,
      totalPages,
      currentPage: 1,
      bookmarks: [],
      chapters,
      coverDataUrl,
      accentColor: pickAccent(title),
      addedAt: Date.now(),
      lastReadAt: null,
    },
    payload: {
      id,
      data: arrayBuffer,
    },
  };
}

function resolveZipPath(baseDir: string, relativePath: string): string {
  const cleanRel = relativePath.split('#')[0];
  if (!baseDir) return decodeURIComponent(cleanRel);
  const stack = baseDir.split('/').filter(Boolean);
  for (const part of cleanRel.split('/')) {
    if (part === '.' || part === '') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return decodeURIComponent(stack.join('/'));
}

function paginateBlocks(
  blocks: Array<{ type: 'heading' | 'paragraph' | 'quote'; text: string; chapter?: string }>,
  charsPerPage = 1350
): { pages: TextPage[]; chapters: ChapterItem[] } {
  const pages: TextPage[] = [];
  const chapters: ChapterItem[] = [];
  let currentParagraphs: TextPage['paragraphs'] = [];
  let currentChars = 0;
  let currentChapter: string | undefined;

  const flush = () => {
    if (currentParagraphs.length === 0) return;
    pages.push({
      pageNumber: pages.length + 1,
      chapterTitle: currentChapter,
      paragraphs: currentParagraphs,
    });
    currentParagraphs = [];
    currentChars = 0;
  };

  for (const block of blocks) {
    if (block.chapter && block.chapter !== currentChapter) {
      if (currentChars > 350) {
        flush();
      }
      currentChapter = block.chapter;
      chapters.push({
        title: block.chapter,
        page: pages.length + 1,
      });
    }

    const blockLen = block.text.length + 40;
    if (currentChars > 0 && currentChars + blockLen > charsPerPage) {
      flush();
    }

    currentParagraphs.push({
      type: block.type,
      text: block.text,
    });
    currentChars += blockLen;

    // If a single long paragraph exceeds page limit, allow flush on next block
    if (currentChars >= charsPerPage) {
      flush();
    }
  }

  flush();

  if (pages.length === 0) {
    pages.push({
      pageNumber: 1,
      paragraphs: [{ type: 'paragraph', text: 'No readable text content was found in this document.' }],
    });
  }

  return { pages, chapters };
}

async function parseEpubFile(
  file: File,
  arrayBuffer: ArrayBuffer,
  id: string
): Promise<{ meta: BookRecord; payload: BookBlobRecord }> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const parser = new DOMParser();

  // 1. Locate OPF rootfile
  let opfPath = '';
  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('string');
    const doc = parser.parseFromString(containerXml, 'application/xml');
    const rootfile = doc.querySelector('rootfile');
    opfPath = rootfile?.getAttribute('full-path') ?? '';
  }

  if (!opfPath) {
    const opfEntry = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf'));
    if (opfEntry) opfPath = opfEntry;
  }

  if (!opfPath || !zip.file(opfPath)) {
    throw new Error('Invalid EPUB archive: missing package document.');
  }

  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
  const opfXml = await zip.file(opfPath)!.async('string');
  const opfDoc = parser.parseFromString(opfXml, 'application/xml');

  const dcTitle = opfDoc.getElementsByTagNameNS('*', 'title')[0]?.textContent?.trim();
  const dcCreator = opfDoc.getElementsByTagNameNS('*', 'creator')[0]?.textContent?.trim();
  const title = dcTitle || cleanTitleFromFilename(file.name);
  const author = dcCreator || 'EPUB Edition';

  // Manifest map
  const manifestMap = new Map<string, { href: string; mediaType: string; properties: string }>();
  const manifestItems = Array.from(opfDoc.querySelectorAll('manifest > item'));
  let coverId: string | null = null;

  const metaCover = opfDoc.querySelector('metadata > meta[name="cover"]');
  if (metaCover) {
    coverId = metaCover.getAttribute('content');
  }

  for (const item of manifestItems) {
    const itemId = item.getAttribute('id') ?? '';
    const href = item.getAttribute('href') ?? '';
    const mediaType = item.getAttribute('media-type') ?? '';
    const properties = item.getAttribute('properties') ?? '';
    if (properties.includes('cover-image')) {
      coverId = itemId;
    }
    if (itemId && href) {
      manifestMap.set(itemId, { href, mediaType, properties });
    }
  }

  // Extract cover image if present
  let coverDataUrl: string | undefined;
  if (coverId && manifestMap.has(coverId)) {
    const coverItem = manifestMap.get(coverId)!;
    const coverPath = resolveZipPath(opfDir, coverItem.href);
    const coverZipFile = zip.file(coverPath);
    if (coverZipFile && coverItem.mediaType.startsWith('image/')) {
      const base64 = await coverZipFile.async('base64');
      coverDataUrl = `data:${coverItem.mediaType};base64,${base64}`;
    }
  }

  // Spine order
  const spineRefs = Array.from(opfDoc.querySelectorAll('spine > itemref'))
    .map((el) => el.getAttribute('idref'))
    .filter((idref): idref is string => Boolean(idref));

  const blocks: Array<{ type: 'heading' | 'paragraph' | 'quote'; text: string; chapter?: string }> = [];

  for (let idx = 0; idx < spineRefs.length; idx++) {
    const ref = spineRefs[idx];
    const item = manifestMap.get(ref);
    if (!item) continue;
    if (!item.mediaType.includes('html') && !item.href.match(/\.(xhtml|html|htm)$/i)) continue;

    const fullPath = resolveZipPath(opfDir, item.href);
    const chapterFile = zip.file(fullPath);
    if (!chapterFile) continue;

    const rawHtml = await chapterFile.async('string');
    const htmlDoc = parser.parseFromString(rawHtml, 'text/html');
    const body = htmlDoc.body;
    if (!body) continue;

    // Remove script/style/nav clutter
    body.querySelectorAll('script, style, nav').forEach((n) => n.remove());

    let chapterHeading: string | undefined;
    const elements = Array.from(body.querySelectorAll('h1, h2, h3, h4, p, blockquote, li'));
    if (elements.length === 0) {
      const fallbackText = body.textContent?.replace(/\s+/g, ' ').trim();
      if (fallbackText && fallbackText.length > 20) {
        blocks.push({ type: 'paragraph', text: fallbackText });
      }
      continue;
    }

    for (const el of elements) {
      // Avoid duplicate nested text (e.g. p inside blockquote)
      if (el.tagName.toLowerCase() === 'p' && el.closest('blockquote')) continue;
      const text = el.textContent?.replace(/\s+/g, ' ').trim();
      if (!text || text.length === 0) continue;

      const tag = el.tagName.toLowerCase();
      if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
        if (!chapterHeading && (tag === 'h1' || tag === 'h2')) {
          chapterHeading = text.slice(0, 80);
        }
        blocks.push({
          type: 'heading',
          text,
          chapter: chapterHeading,
        });
      } else if (tag === 'blockquote') {
        blocks.push({ type: 'quote', text, chapter: chapterHeading });
      } else {
        blocks.push({ type: 'paragraph', text, chapter: chapterHeading });
      }
    }
  }

  const { pages, chapters } = paginateBlocks(blocks);

  return {
    meta: {
      id,
      title,
      author,
      format: 'epub',
      fileName: file.name,
      fileSize: file.size,
      totalPages: pages.length,
      currentPage: 1,
      bookmarks: [],
      chapters,
      coverDataUrl,
      accentColor: pickAccent(title),
      addedAt: Date.now(),
      lastReadAt: null,
    },
    payload: {
      id,
      pages,
    },
  };
}

async function parseTextFile(
  file: File,
  arrayBuffer: ArrayBuffer,
  format: 'txt' | 'md',
  id: string
): Promise<{ meta: BookRecord; payload: BookBlobRecord }> {
  const decoder = new TextDecoder('utf-8');
  const raw = decoder.decode(arrayBuffer);
  const title = cleanTitleFromFilename(file.name);

  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Array<{ type: 'heading' | 'paragraph' | 'quote'; text: string; chapter?: string }> = [];

  let buffer: string[] = [];
  let currentChapter: string | undefined;

  const flushParagraph = () => {
    if (buffer.length === 0) return;
    const joined = buffer.join(' ').replace(/\s+/g, ' ').trim();
    if (joined) {
      blocks.push({ type: 'paragraph', text: joined, chapter: currentChapter });
    }
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      continue;
    }

    if (format === 'md' && /^#{1,4}\s+/.test(trimmed)) {
      flushParagraph();
      const heading = trimmed.replace(/^#{1,4}\s+/, '').trim();
      currentChapter = heading.slice(0, 80);
      blocks.push({ type: 'heading', text: heading, chapter: currentChapter });
      continue;
    }

    if (/^(chapter|part|book)\s+[ivxlcdm0-9]+/i.test(trimmed) && trimmed.length < 80) {
      flushParagraph();
      currentChapter = trimmed;
      blocks.push({ type: 'heading', text: trimmed, chapter: currentChapter });
      continue;
    }

    if (format === 'md' && trimmed.startsWith('>')) {
      flushParagraph();
      blocks.push({
        type: 'quote',
        text: trimmed.replace(/^>\s*/, ''),
        chapter: currentChapter,
      });
      continue;
    }

    const cleaned =
      format === 'md'
        ? trimmed.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1').replace(/`(.*?)`/g, '$1')
        : trimmed;
    buffer.push(cleaned);
  }
  flushParagraph();

  const { pages, chapters } = paginateBlocks(blocks);

  return {
    meta: {
      id,
      title,
      author: format === 'md' ? 'Markdown Document' : 'Plain Text Book',
      format,
      fileName: file.name,
      fileSize: file.size,
      totalPages: pages.length,
      currentPage: 1,
      bookmarks: [],
      chapters,
      accentColor: pickAccent(title),
      addedAt: Date.now(),
      lastReadAt: null,
    },
    payload: {
      id,
      pages,
    },
  };
}

export async function importLocalFile(
  file: File
): Promise<{ meta: BookRecord; payload: BookBlobRecord }> {
  const format = detectFormat(file.name);
  if (!format) {
    throw new Error(`Unsupported file "${file.name}". Please choose a PDF, EPUB, TXT, or MD file.`);
  }

  const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const arrayBuffer = await file.arrayBuffer();

  if (format === 'pdf') {
    return parsePdfFile(file, arrayBuffer, id);
  }
  if (format === 'epub') {
    return parseEpubFile(file, arrayBuffer, id);
  }
  return parseTextFile(file, arrayBuffer, format, id);
}
