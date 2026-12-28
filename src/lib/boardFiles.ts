/**
 * Pure helpers for uploaded files on the board (images and PDF pages):
 * page navigation, resizing and zooming. Kept free of DOM code so they can be unit tested.
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Size {
  w: number;
  h: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Clamp a PDF page number into 1..pageCount. Invalid input falls back to page 1. */
export function clampPdfPage(page: number, pageCount: number): number {
  const total = Math.max(1, Math.trunc(Number.isFinite(pageCount) ? pageCount : 1));
  if (!Number.isFinite(page)) return 1;
  return clamp(Math.trunc(page), 1, total);
}

/** Move `delta` pages from `page`, staying inside 1..pageCount. */
export function stepPdfPage(page: number, delta: number, pageCount: number): number {
  const current = clampPdfPage(page, pageCount);
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return clampPdfPage(current + step, pageCount);
}

export const FIRST_PDF_PAGE = 1;

export function lastPdfPage(pageCount: number): number {
  return clampPdfPage(Number.MAX_SAFE_INTEGER, pageCount);
}

const round = (v: number) => Math.round(v);

/** Fit an image inside a box while keeping its aspect ratio. */
export function fitImageSize(naturalW: number, naturalH: number, maxW = 560, maxH = 420, minW = 60, minH = 40): Size {
  const w0 = Math.max(1, Number.isFinite(naturalW) ? naturalW : 1);
  const h0 = Math.max(1, Number.isFinite(naturalH) ? naturalH : 1);
  const scale = Math.min(maxW / w0, maxH / h0, 1);
  return { w: Math.max(minW, round(w0 * scale)), h: Math.max(minH, round(h0 * scale)) };
}

/**
 * Zoom an image/PDF box around its center. Keeps the aspect ratio and keeps the box
 * inside the board when it is smaller than the board.
 */
export function scaleImageBox(box: Box, factor: number, boundsW = 1200, boundsH = 720, minSize = 30): Box {
  const w0 = Math.max(1, box.w);
  const h0 = Math.max(1, box.h);
  const limit = Math.max(boundsW, boundsH) * 2;
  if (!Number.isFinite(factor) || factor <= 0) return { ...box };
  const minF = Math.max(minSize / w0, minSize / h0);
  const maxF = Math.min(limit / w0, limit / h0);
  const f = clamp(factor, minF, maxF);
  const w = round(w0 * f);
  const h = round(h0 * f);
  const cx = box.x + w0 / 2;
  const cy = box.y + h0 / 2;
  let x = round(cx - w / 2);
  let y = round(cy - h / 2);
  if (w > boundsW) x = round((boundsW - w) / 2);
  else x = clamp(x, 0, Math.max(0, boundsW - w));
  if (h > boundsH) y = round((boundsH - h) / 2);
  else y = clamp(y, 0, Math.max(0, boundsH - h));
  return { x, y, w, h };
}

/**
 * Resize an image/PDF box by dragging its bottom-right corner. `aspect` is width / height.
 * The box never leaves the board to the right or bottom.
 */
export function resizeImageBox(origin: Box, pointer: { x: number; y: number }, aspect: number, boundsW = 1200, boundsH = 720, minSize = 40): Box {
  const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const maxW = Math.max(minSize, boundsW - origin.x);
  const maxH = Math.max(minSize, boundsH - origin.y);
  let w = Math.max(minSize, pointer.x - origin.x);
  let h = w / ratio;
  if (h > maxH) { h = maxH; w = h * ratio; }
  if (w > maxW) { w = maxW; h = w / ratio; }
  if (w < minSize) { w = minSize; h = w / ratio; }
  if (h < minSize) { h = minSize; w = h * ratio; }
  return { x: origin.x, y: origin.y, w: round(w), h: round(h) };
}
