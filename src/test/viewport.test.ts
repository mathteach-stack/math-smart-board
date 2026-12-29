import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GEO_VIEW, boundsOfPoints, clampGeoView, clampScale, createGeoMapper, fitGeoView, gridLabelEvery,
  gridValues, niceGridStep, panGeoView, stepDecimals, zoomGeoViewAt
} from '../lib/viewport';

const SIZE = { width: 800, height: 500 };

describe('geometry viewport and coordinate separation', () => {
  it('converts world <-> screen without losing precision', () => {
    const mapper = createGeoMapper({ cx: 0, cy: 0, scale: 50 }, SIZE.width, SIZE.height);
    expect(mapper.toPx({ x: 0, y: 0 })).toEqual({ x: 400, y: 250 });
    // Screen y grows downward, world y grows upward.
    expect(mapper.toPx({ x: 1, y: 1 })).toEqual({ x: 450, y: 200 });
    const back = mapper.fromPx(450, 200);
    expect(back.x).toBeCloseTo(1, 9);
    expect(back.y).toBeCloseTo(1, 9);
  });

  it('uses one uniform scale so figures are never stretched', () => {
    const mapper = createGeoMapper({ cx: 0, cy: 0, scale: 40 }, 900, 300);
    const a = mapper.toPx({ x: 0, y: 0 });
    const bx = mapper.toPx({ x: 3, y: 0 });
    const by = mapper.toPx({ x: 0, y: 3 });
    expect(Math.hypot(bx.x - a.x, bx.y - a.y)).toBeCloseTo(120, 9);
    expect(Math.hypot(by.x - a.x, by.y - a.y)).toBeCloseTo(120, 9);
  });

  it('keeps the world point under the zoom anchor fixed', () => {
    const view = { cx: 2, cy: -1, scale: 30 };
    const anchor = { px: 250, py: 120 };
    const before = createGeoMapper(view, SIZE.width, SIZE.height).fromPx(anchor.px, anchor.py);
    const zoomed = zoomGeoViewAt(view, SIZE, 1.8, anchor);
    const after = createGeoMapper(zoomed, SIZE.width, SIZE.height).fromPx(anchor.px, anchor.py);
    expect(zoomed.scale).toBeCloseTo(54, 9);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });

  it('pans by screen pixels regardless of zoom level', () => {
    const view = { cx: 0, cy: 0, scale: 25 };
    const moved = panGeoView(view, 100, 50); // drag right and down
    expect(moved.cx).toBeCloseTo(-4, 9);
    expect(moved.cy).toBeCloseTo(2, 9);
    expect(moved.scale).toBe(25);
  });

  it('fits negative and positive coordinates into the screen with padding', () => {
    const points = [{ x: -12, y: -8 }, { x: 4, y: 10 }, { x: 0, y: 0 }];
    const fitted = fitGeoView(points, SIZE, 50);
    const mapper = createGeoMapper(fitted, SIZE.width, SIZE.height);
    for (const p of points) {
      const px = mapper.toPx(p);
      expect(px.x).toBeGreaterThanOrEqual(49);
      expect(px.x).toBeLessThanOrEqual(SIZE.width - 49);
      expect(px.y).toBeGreaterThanOrEqual(49);
      expect(px.y).toBeLessThanOrEqual(SIZE.height - 49);
    }
    const center = mapper.toPx({ x: (-12 + 4) / 2, y: (-8 + 10) / 2 });
    expect(center.x).toBeCloseTo(SIZE.width / 2, 6);
    expect(center.y).toBeCloseTo(SIZE.height / 2, 6);
  });

  it('fits a single point or a very small figure without an infinite scale', () => {
    const single = fitGeoView([{ x: 3, y: -4 }], SIZE);
    expect(Number.isFinite(single.scale)).toBe(true);
    expect(single.scale).toBeGreaterThan(0);
    expect(single.cx).toBe(3);
    expect(single.cy).toBe(-4);
    const same = fitGeoView([{ x: 1, y: 1 }, { x: 1, y: 1 }], SIZE);
    expect(Number.isFinite(same.scale)).toBe(true);
    expect(fitGeoView([], SIZE)).toEqual(DEFAULT_GEO_VIEW);
    expect(boundsOfPoints([])).toBeNull();
  });

  it('limits zoom to a safe range and repairs broken views', () => {
    expect(clampScale(0)).toBeGreaterThan(0);
    expect(clampScale(-5)).toBeGreaterThan(0);
    expect(clampScale(Infinity)).toBe(DEFAULT_GEO_VIEW.scale);
    expect(clampGeoView({ cx: NaN, cy: 2, scale: NaN }).cy).toBe(2);
    expect(clampGeoView(undefined)).toEqual(DEFAULT_GEO_VIEW);
  });

  it('chooses an adaptive grid step with 1/2/5 spacing and lists negative and positive lines', () => {
    expect(niceGridStep(50, 44)).toBeCloseTo(1, 9);
    expect(niceGridStep(5, 44)).toBeCloseTo(10, 9);
    expect(niceGridStep(500, 44)).toBeCloseTo(0.1, 9);
    const values = gridValues(-2, 2, 1);
    expect(values).toEqual([-2, -1, 0, 1, 2]);
    expect(gridValues(-0.5, 0.5, 0.25)).toEqual([-0.5, -0.25, 0, 0.25, 0.5]);
    expect(gridValues(0, 1, 0)).toEqual([]);
    expect(gridValues(0, 1e9, 0.001).length).toBeLessThanOrEqual(400);
    expect(gridLabelEvery(1, 50, 36)).toBe(1);
    expect(gridLabelEvery(0.1, 50, 36)).toBe(8);
    expect(stepDecimals(1)).toBe(0);
    expect(stepDecimals(0.5)).toBe(1);
    expect(stepDecimals(0.25)).toBe(2);
  });
});
