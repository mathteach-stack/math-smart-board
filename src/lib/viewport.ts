import type { Point } from './geometry';

/**
 * Viewport of the geometry canvas. Mathematical coordinates are stored in world units;
 * `scale` is screen pixels per world unit. The same scale is used on both axes, so
 * geometric figures are never distorted when the screen size or orientation changes.
 */
export interface GeoViewport {
  /** World x of the screen centre. */
  cx: number;
  /** World y of the screen centre. */
  cy: number;
  /** Screen pixels per world unit. */
  scale: number;
}

export interface ScreenSize {
  width: number;
  height: number;
}

export interface GeoMapper {
  width: number;
  height: number;
  scale: number;
  toPx: (p: Point) => { x: number; y: number };
  fromPx: (px: number, py: number) => Point;
  /** World rectangle currently visible (inclusive bounds). */
  worldBounds: () => { xMin: number; xMax: number; yMin: number; yMax: number };
}

export const DEFAULT_GEO_VIEW: GeoViewport = { cx: 5, cy: 3.5, scale: 50 };
export const MIN_GEO_SCALE = 0.02;
export const MAX_GEO_SCALE = 4000;

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return DEFAULT_GEO_VIEW.scale;
  return Math.max(MIN_GEO_SCALE, Math.min(MAX_GEO_SCALE, scale));
}

export function clampGeoView(view: Partial<GeoViewport> | null | undefined): GeoViewport {
  return {
    cx: Number.isFinite(view?.cx) ? (view!.cx as number) : DEFAULT_GEO_VIEW.cx,
    cy: Number.isFinite(view?.cy) ? (view!.cy as number) : DEFAULT_GEO_VIEW.cy,
    scale: clampScale(Number.isFinite(view?.scale) ? (view!.scale as number) : DEFAULT_GEO_VIEW.scale)
  };
}

export function createGeoMapper(view: GeoViewport, width: number, height: number): GeoMapper {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const scale = clampScale(view.scale);
  const toPx = (p: Point) => ({
    x: safeW / 2 + (p.x - view.cx) * scale,
    y: safeH / 2 - (p.y - view.cy) * scale
  });
  const fromPx = (px: number, py: number): Point => ({
    x: view.cx + (px - safeW / 2) / scale,
    y: view.cy - (py - safeH / 2) / scale
  });
  return {
    width: safeW,
    height: safeH,
    scale,
    toPx,
    fromPx,
    worldBounds: () => ({
      xMin: view.cx - safeW / 2 / scale,
      xMax: view.cx + safeW / 2 / scale,
      yMin: view.cy - safeH / 2 / scale,
      yMax: view.cy + safeH / 2 / scale
    })
  };
}

/**
 * Zoom around a screen point (default: the centre). The world point under the anchor
 * stays at the same screen position, so zooming never makes the figure jump.
 */
export function zoomGeoViewAt(
  view: GeoViewport,
  size: ScreenSize,
  factor: number,
  anchor?: { px: number; py: number }
): GeoViewport {
  const mapper = createGeoMapper(view, size.width, size.height);
  const px = anchor?.px ?? size.width / 2;
  const py = anchor?.py ?? size.height / 2;
  const anchorWorld = mapper.fromPx(px, py);
  const nextScale = clampScale(view.scale * factor);
  // Keep the anchor fixed: new centre is moved so that anchorWorld maps to the same px.
  const cx = anchorWorld.x - (px - size.width / 2) / nextScale;
  const cy = anchorWorld.y + (py - size.height / 2) / nextScale;
  return { cx, cy, scale: nextScale };
}

/** Move the view by a screen-space drag (pixels). */
export function panGeoView(view: GeoViewport, dxPx: number, dyPx: number): GeoViewport {
  const scale = clampScale(view.scale);
  return { cx: view.cx - dxPx / scale, cy: view.cy + dyPx / scale, scale };
}

export function boundsOfPoints(points: Point[]): { minX: number; maxX: number; minY: number; maxY: number } | null {
  const valid = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (valid.length === 0) return null;
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const p of valid) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY };
}

/**
 * Fit every point into the screen with padding. Uses one uniform scale so the figure
 * keeps its mathematical proportions, and centres the bounding box.
 */
export function fitGeoView(points: Point[], size: ScreenSize, padding = 56): GeoViewport {
  const width = Math.max(1, size.width);
  const height = Math.max(1, size.height);
  const bounds = boundsOfPoints(points);
  if (!bounds) return { ...DEFAULT_GEO_VIEW };
  let spanX = bounds.maxX - bounds.minX;
  let spanY = bounds.maxY - bounds.minY;
  // A single point (or a tiny cluster) still needs a sensible visible area.
  if (spanX < 1e-6 || spanY < 1e-6) { spanX = Math.max(spanX, 4); spanY = Math.max(spanY, 4); }
  spanX = Math.max(spanX, 0.5);
  spanY = Math.max(spanY, 0.5);
  const pad = Math.max(8, Math.min(padding, Math.min(width, height) / 3));
  const scale = clampScale(Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY));
  return {
    cx: (bounds.minX + bounds.maxX) / 2,
    cy: (bounds.minY + bounds.maxY) / 2,
    scale
  };
}

/** Adaptive grid spacing: the smallest 1/2/5 × 10^n step that is at least `targetPx` wide on screen. */
export function niceGridStep(scale: number, targetPx = 44): number {
  if (!Number.isFinite(scale) || scale <= 0) return 1;
  const raw = Math.max(1e-9, targetPx / scale);
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const normalized = raw / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

/** Grid line positions inside [min, max] for the given step (always capped to avoid huge loops). */
export function gridValues(min: number, max: number, step: number, maxLines = 400): number[] {
  if (!(step > 0) || !Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) return [];
  const start = Math.ceil(min / step - 1e-9) * step;
  const values: number[] = [];
  for (let v = start, i = 0; v <= max + step * 1e-6 && i < maxLines; v += step, i++) {
    const rounded = Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(12));
    values.push(rounded);
  }
  return values;
}

/** How many grid lines to skip between two labels, so labels never overlap. */
export function gridLabelEvery(step: number, scale: number, minPx = 34): number {
  if (!(step > 0) || !(scale > 0)) return 1;
  return Math.max(1, Math.ceil(minPx / (step * scale)));
}

/** Decimals needed to print a grid step without rounding error (0.5 -> 1, 0.25 -> 2). */
export function stepDecimals(step: number): number {
  if (!(step > 0) || !Number.isFinite(step)) return 0;
  for (let d = 0; d <= 6; d++) {
    const scaled = step * Math.pow(10, d);
    if (Math.abs(scaled - Math.round(scaled)) < 1e-6) return d;
  }
  return 6;
}
