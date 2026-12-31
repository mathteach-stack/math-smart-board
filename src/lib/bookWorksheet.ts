/**
 * Page-by-page interactive worksheet for every page of the bundled textbooks.
 * Each page of the PDF (public/books/<bookId>.pdf) is rendered once to an image and its
 * text layer is scanned for fill-in blanks (……، ...، ___) so a box can sit on the blank.
 */

export interface WorksheetBlank {
  /** Fractions of the page width/height (0..1), top-left origin. */
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ellipsis' | 'dots' | 'under';
}

export interface WorksheetPage {
  src: string;
  width: number;
  height: number;
  pages: number;
  blanks: WorksheetBlank[];
}

interface TextItemLike {
  str?: string;
  dir?: string;
  transform?: number[];
  width?: number;
  height?: number;
}
interface PdfPageLike {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: Record<string, unknown>) => { promise: Promise<void> };
  getTextContent?: () => Promise<{ items: TextItemLike[] }>;
  cleanup?: () => void;
}
interface PdfDocLike {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageLike>;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Pure helper: find fill-in blanks in a PDF text layer and place a box on each one.
 * Dot leaders of a table of contents (a long dot-only item) are ignored, and Arabic
 * tatweel (ـ) is never treated as a blank.
 */
export function extractBlanks(items: TextItemLike[], pageW: number, pageH: number): WorksheetBlank[] {
  const out: WorksheetBlank[] = [];
  if (!(pageW > 0 && pageH > 0)) return out;
  for (const it of items) {
    const s = it.str ?? '';
    if (!s) continue;
    const tr = it.transform ?? [];
    const fontSize = Math.abs(tr[3] ?? 0) || Math.abs(tr[0] ?? 0) || it.height || 12;
    const x0 = tr[4] ?? 0;
    const baseline = tr[5] ?? 0;
    const fullW = it.width && it.width > 0 ? it.width : s.length * fontSize * 0.5;
    const trimmed = s.trim();
    const rtl = it.dir === 'rtl';
    const re = /(…{2,}|\.{3,}|_{3,})/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) {
      const run = m[0];
      // A line of dots alone (length >= 15) is a table-of-contents leader, not a blank.
      if (/^[.\s]+$/.test(trimmed) && trimmed.length >= 15) continue;
      const total = s.length || 1;
      const fracStart = m.index / total;
      const fracLen = run.length / total;
      const rankStart = rtl ? 1 - fracStart - fracLen : fracStart;
      const left = x0 + fullW * rankStart;
      const cx = left + (fullW * fracLen) / 2;
      const cy = baseline - fontSize * 0.35;
      out.push({
        x: clamp01(cx / pageW),
        y: clamp01(1 - cy / pageH),
        w: clamp01((fullW * fracLen) / pageW),
        h: clamp01((fontSize * 1.4) / pageH),
        kind: run.startsWith('_') ? 'under' : run.startsWith('…') ? 'ellipsis' : 'dots'
      });
    }
  }
  return out;
}

const docs = new Map<string, Promise<PdfDocLike>>();
const pageCache = new Map<string, WorksheetPage>();
const PAGE_CACHE_LIMIT = 10;
let lastBookId: string | null = null;

async function loadPdfjs() {
  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('./pdfWorker');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  return pdfjs;
}

async function openBook(bookId: string): Promise<PdfDocLike> {
  const res = await fetch(`books/${bookId}.pdf`);
  if (!res.ok) throw new Error('BOOK_PDF_NOT_FOUND');
  const data = await res.arrayBuffer();
  const head = new TextDecoder('latin1').decode(new Uint8Array(data.slice(0, 5)));
  if (data.byteLength < 1000 || head !== '%PDF-') throw new Error('BOOK_PDF_NOT_FOUND');
  const pdfjs = await loadPdfjs();
  return (await pdfjs.getDocument({ data }).promise) as unknown as PdfDocLike;
}

async function getDoc(bookId: string): Promise<PdfDocLike> {
  let pending = docs.get(bookId);
  if (!pending) {
    pending = openBook(bookId);
    docs.set(bookId, pending);
    try {
      await pending;
    } catch (error) {
      docs.delete(bookId);
      throw error;
    }
  }
  // Keep one book's document open at a time so the phone does not hold several PDFs in memory.
  if (lastBookId && lastBookId !== bookId) {
    const oldId = lastBookId;
    for (const key of [...pageCache.keys()]) if (key.startsWith(`${oldId}:`)) pageCache.delete(key);
    const old = docs.get(oldId);
    docs.delete(oldId);
    void old?.then((doc) => { try { (doc as unknown as { destroy?: () => Promise<void> }).destroy?.(); } catch { /* ignore */ } }).catch(() => {});
  }
  lastBookId = bookId;
  return pending;
}

/** Render one page of a bundled textbook (1..pdfPages) to an image plus its blank boxes. */
export async function renderWorksheetPage(bookId: string, pdfPage: number, scale = 1.5): Promise<WorksheetPage> {
  const doc = await getDoc(bookId);
  const pages = doc.numPages;
  const target = Math.max(1, Math.min(pages, Math.round(pdfPage) || 1));
  const key = `${bookId}:${target}:${scale}`;
  const cached = pageCache.get(key);
  if (cached) return cached;

  const page = await doc.getPage(target);
  try {
    const viewport = page.getViewport({ scale });
    const baseViewport = page.getViewport({ scale: 1 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const src = canvas.toDataURL('image/jpeg', 0.82);

    let blanks: WorksheetBlank[] = [];
    try {
      const text = await page.getTextContent?.();
      if (text) blanks = extractBlanks(text.items, baseViewport.width, baseViewport.height);
    } catch {
      // A page without a text layer (cover, full-page image) simply has no auto blanks.
    }

    const result: WorksheetPage = { src, width: canvas.width, height: canvas.height, pages, blanks };
    pageCache.set(key, result);
    while (pageCache.size > PAGE_CACHE_LIMIT) {
      const oldest = pageCache.keys().next().value;
      if (oldest === undefined) break;
      pageCache.delete(oldest);
    }
    return result;
  } finally {
    try { page.cleanup?.(); } catch { /* ignore */ }
  }
}
