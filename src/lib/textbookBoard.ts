import { uid } from './defaults';
import { saveBoardPdf } from './storage';

export interface LessonPageRender {
  pdfId: string;
  src: string;
  width: number;
  height: number;
  /** PDF page number shown in the image. */
  pdfPage: number;
  /** Total pages of the book PDF. */
  pages: number;
}

interface PdfPageLike {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: Record<string, unknown>) => { promise: Promise<void> };
}
interface PdfDocLike {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageLike>;
  loadingTask?: { destroy?: () => Promise<void> | void };
}

/**
 * Render one page of a bundled textbook (public/books/<bookId>.pdf) to a PNG data URL.
 * The PDF is also stored on this device, so the board can turn its pages later.
 * Works fully offline; the only requirement is that the books folder ships with the app.
 */
export async function renderLessonPageFromBook(bookId: string, pdfPage: number, scale = 1.35): Promise<LessonPageRender> {
  const res = await fetch(`books/${bookId}.pdf`);
  if (!res.ok) throw new Error('BOOK_PDF_NOT_FOUND');
  const data = await res.arrayBuffer();
  const head = new TextDecoder('latin1').decode(new Uint8Array(data.slice(0, 5)));
  if (data.byteLength < 1000 || head !== '%PDF-') throw new Error('BOOK_PDF_NOT_FOUND');

  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('./pdfWorker');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  const pdf = (await pdfjs.getDocument({ data: data.slice(0) }).promise) as unknown as PdfDocLike;
  const pages = pdf.numPages;
  const target = Math.max(1, Math.min(pages, Math.round(pdfPage) || 1));
  try {
    const page = await pdf.getPage(target);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const src = canvas.toDataURL('image/jpeg', 0.9);
    const pdfId = uid('pdf');
    try {
      await saveBoardPdf({ id: pdfId, name: `کتاب ${bookId}.pdf`, size: data.byteLength, addedAt: Date.now(), data });
    } catch {
      // The rendered page still works as an image even if the full PDF cannot be stored.
    }
    return { pdfId, src, width: canvas.width, height: canvas.height, pdfPage: target, pages };
  } finally {
    try { void pdf.loadingTask?.destroy?.(); } catch { /* ignore */ }
  }
}
