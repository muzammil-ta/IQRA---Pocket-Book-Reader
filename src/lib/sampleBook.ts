import { importLocalFile } from './parsers';
import type { BookBlobRecord, BookRecord } from '../types/book';

function escapePdfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

interface PdfPageSpec {
  heading: string;
  subtitle: string;
  lines: string[];
  pageNum: number;
}

function buildPageStream(spec: PdfPageSpec): string {
  const ops: string[] = [];
  // Subtle top rule
  ops.push('0.82 0.82 0.84 RG 0.6 w 68 728 m 544 728 l S');
  // Header label
  ops.push('BT /F1 9 Tf 0.45 0.45 0.48 rg 68 740 Td (' + escapePdfText(spec.subtitle) + ') Tj ET');
  ops.push('BT /F1 9 Tf 0.45 0.45 0.48 rg 506 740 Td (' + escapePdfText(`Page ${spec.pageNum}`) + ') Tj ET');

  // Heading
  ops.push('BT /F2 20 Tf 0.10 0.10 0.12 rg 68 686 Td (' + escapePdfText(spec.heading) + ') Tj ET');

  // Body lines
  let y = 642;
  for (const line of spec.lines) {
    if (line === '') {
      y -= 14;
      continue;
    }
    ops.push('BT /F1 12 Tf 0.18 0.18 0.21 rg 68 ' + y + ' Td (' + escapePdfText(line) + ') Tj ET');
    y -= 20;
  }

  return ops.join('\n');
}

function generateSamplePdfBytes(): Uint8Array {
  const pages: PdfPageSpec[] = [
    {
      pageNum: 1,
      subtitle: 'THE ELEMENTS OF QUIET READING',
      heading: 'Chapter I: Space on the Page',
      lines: [
        'Typography is the craft of endowing human language with a durable',
        'visual form. When a page is balanced with generous margins and',
        'calm rhythm, the reader forgets the medium and enters the thought.',
        '',
        'A lightweight reader should behave like good paper: never demanding',
        'attention for itself, always holding your exact place when you close',
        'the cover and return days later.',
        '',
        'Notice how every paragraph sits inside clear boundaries. On mobile',
        'screens, comfortable line spacing and low-glare contrast make',
        'sustained reading effortless even late at night.',
        '',
        'Try tapping the center of this page to enter distraction-free mode,',
        'or tap the bookmark icon in the corner to save a passage for later.',
      ],
    },
    {
      pageNum: 2,
      subtitle: 'THE ELEMENTS OF QUIET READING',
      heading: 'Chapter II: Returning Where You Left Off',
      lines: [
        'Reading rarely happens in a single sitting. It lives in five-minute',
        'pauses on trains, quiet mornings before work, and late evenings.',
        '',
        'Every time you turn a page in IQRA Book Reader, your current',
        'position is stored directly in your browser library. Even if you',
        'or switch books, returning brings you straight back to this page.',
        '',
        'Explicit bookmarks serve a different purpose: they mark ideas worth',
        'revisiting. A single tap records the page number alongside a short',
        'note so your favorite passages remain one jump away.',
        '',
        'In Night Ink mode, bright white PDF sheets gently invert into soft',
        'charcoal paper so your eyes stay relaxed in dim rooms.',
      ],
    },
    {
      pageNum: 3,
      subtitle: 'THE ELEMENTS OF QUIET READING',
      heading: 'Chapter III: Your Local Library',
      lines: [
        'Books and documents belong in your hands without friction.',
        'Files you open from your device are kept locally in IndexedDB,',
        'allowing multi-megabyte PDFs, EPUB novels, and plain text notes',
        'to remain ready whenever you reopen your shelf.',
        '',
        'Supported formats include:',
        '  - PDF documents with sharp canvas zoom and outline navigation',
        '  - EPUB books with customizable serif or sans-serif typography',
        '  - Plain text (.txt) and Markdown (.md) manuscripts',
        '',
        'You can delete this sample guide anytime from your library shelf',
        'and replace it with your own reading collection.',
      ],
    },
  ];

  // Assemble minimal valid PDF 1.4
  const objects: string[] = [];
  // 1: Catalog
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  // 2: Pages
  const kids = pages.map((_, idx) => `${5 + idx * 2} 0 R`).join(' ');
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj`);
  // 3: Font Regular (Helvetica / Times-Roman)
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>\nendobj');
  // 4: Font Bold
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>\nendobj');

  pages.forEach((spec, idx) => {
    const pageObjNum = 5 + idx * 2;
    const contentObjNum = pageObjNum + 1;
    const stream = buildPageStream(spec);
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj`
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj`
    );
  });

  // Info dict
  const infoObjNum = 5 + pages.length * 2;
  objects.push(
    `${infoObjNum} 0 obj\n<< /Title (The Elements of Quiet Reading) /Author (IQRA Book Reader) >>\nendobj`
  );

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoObjNum} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

export async function createSamplePdfBook(): Promise<{ meta: BookRecord; payload: BookBlobRecord }> {
  const bytes = generateSamplePdfBytes();
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const file = new File([blob], 'The_Elements_of_Quiet_Reading.pdf', { type: 'application/pdf' });
  return importLocalFile(file);
}
