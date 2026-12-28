import { describe, expect, it } from 'vitest';
import {
  FIRST_PDF_PAGE, clampPdfPage, fitImageSize, lastPdfPage, resizeImageBox, scaleImageBox, stepPdfPage
} from '../lib/boardFiles';

describe('PDF page navigation', () => {
  it('clamps pages into 1..pageCount', () => {
    expect(clampPdfPage(0, 12)).toBe(1);
    expect(clampPdfPage(-5, 12)).toBe(1);
    expect(clampPdfPage(99, 12)).toBe(12);
    expect(clampPdfPage(4.9, 12)).toBe(4);
    expect(clampPdfPage(Number.NaN, 12)).toBe(1);
    expect(clampPdfPage(2, 0)).toBe(1);
  });

  it('steps pages forward and backward without leaving the range', () => {
    expect(stepPdfPage(1, -1, 10)).toBe(1);
    expect(stepPdfPage(5, -1, 10)).toBe(4);
    expect(stepPdfPage(5, 1, 10)).toBe(6);
    expect(stepPdfPage(10, 1, 10)).toBe(10);
  });

  it('gives the first and last page', () => {
    expect(FIRST_PDF_PAGE).toBe(1);
    expect(lastPdfPage(7)).toBe(7);
    expect(lastPdfPage(1)).toBe(1);
  });
});

describe('uploaded image sizing', () => {
  it('fits large images and keeps small ones at natural size', () => {
    expect(fitImageSize(1000, 500)).toEqual({ w: 560, h: 280 });
    expect(fitImageSize(200, 100)).toEqual({ w: 200, h: 100 });
    expect(fitImageSize(100, 200)).toEqual({ w: 100, h: 200 });
    expect(fitImageSize(10, 10)).toEqual({ w: 60, h: 40 });
  });

  it('zooms around the center and keeps the box on the board', () => {
    const zoomedIn = scaleImageBox({ x: 100, y: 100, w: 200, h: 100 }, 1.5);
    expect(zoomedIn).toEqual({ x: 50, y: 75, w: 300, h: 150 });

    const zoomedOut = scaleImageBox({ x: 100, y: 100, w: 200, h: 100 }, 0.5);
    expect(zoomedOut).toEqual({ x: 150, y: 125, w: 100, h: 50 });

    const atEdge = scaleImageBox({ x: 0, y: 0, w: 200, h: 100 }, 0.5);
    expect(atEdge.x).toBeGreaterThanOrEqual(0);
    expect(atEdge.y).toBeGreaterThanOrEqual(0);
  });

  it('does not shrink below the minimum or grow without a limit', () => {
    const tiny = scaleImageBox({ x: 0, y: 0, w: 400, h: 200 }, 0.0001, 1200, 720, 30);
    expect(tiny.w).toBe(60);
    expect(tiny.h).toBe(30);
    const huge = scaleImageBox({ x: 0, y: 0, w: 400, h: 200 }, 1000, 1200, 720, 30);
    expect(huge.w).toBeLessThanOrEqual(2400);
    expect(huge.h).toBeLessThanOrEqual(2400);
  });

  it('resizes from the corner while keeping the aspect ratio', () => {
    const origin = { x: 100, y: 100, w: 200, h: 100 };
    const bigger = resizeImageBox(origin, { x: 500, y: 300 }, 2);
    expect(bigger).toEqual({ x: 100, y: 100, w: 400, h: 200 });
    const smaller = resizeImageBox(origin, { x: 200, y: 120 }, 2);
    expect(smaller.w).toBe(100);
    expect(smaller.h).toBe(50);
    const floored = resizeImageBox(origin, { x: 150, y: 120 }, 2);
    expect(floored.w).toBe(80);
    expect(floored.h).toBe(40);
    expect(smaller.x).toBe(100);
    expect(smaller.y).toBe(100);
  });

  it('keeps a resized box inside the board and above the minimum size', () => {
    const origin = { x: 900, y: 500, w: 200, h: 100 };
    const max = resizeImageBox(origin, { x: 5000, y: 5000 }, 2, 1200, 720, 40);
    expect(max.x + max.w).toBeLessThanOrEqual(1200);
    expect(max.y + max.h).toBeLessThanOrEqual(720);

    const min = resizeImageBox({ x: 100, y: 100, w: 200, h: 100 }, { x: 0, y: 0 }, 2, 1200, 720, 40);
    expect(min.w).toBeGreaterThanOrEqual(40);
    expect(min.h).toBeGreaterThanOrEqual(20);
  });
});
