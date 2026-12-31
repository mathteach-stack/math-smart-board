import './polyfills';

export type PdfjsModule = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

let pending: Promise<PdfjsModule> | null = null;

/**
 * Load PDF.js for every PDF feature (textbook pages, page worksheet, library, board).
 *
 * Two choices keep it working in the Android app:
 *  - the legacy build, which needs older browser APIs than the modern build;
 *  - the worker module is imported into the page itself. PDF.js then runs its worker
 *    through an in-page loopback instead of a Web Worker, so no separate worker file,
 *    module worker or Blob URL is needed (Android WebView refused those).
 */
export function loadPdfjs(): Promise<PdfjsModule> {
  if (!pending) {
    pending = (async () => {
      const [pdfjs] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        import('pdfjs-dist/legacy/build/pdf.worker.min.mjs')
      ]);
      return pdfjs;
    })();
    pending.catch(() => { pending = null; });
  }
  return pending;
}

/**
 * Folder of the PDF.js WASM decoders (JPEG 2000, JBIG2, color profiles). They are copied
 * from pdfjs-dist/wasm into public/pdfjs/wasm so pages with such images render fully.
 * The value must end with a slash.
 */
export const PDF_WASM_URL = 'pdfjs/wasm/';

/** Short text of an error for the on-screen message, so a remaining failure can be reported. */
export function pdfErrorDetail(error: unknown): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return text.replace(/\s+/g, ' ').slice(0, 180);
}
