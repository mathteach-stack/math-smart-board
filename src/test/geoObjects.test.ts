import { describe, expect, it } from 'vitest';
import {
  boundsOfObjects, circleRadius, cloneObjects, findObjectAt, findVertexAt, hitObject, makeObject,
  normalizeRect, objectBounds, objectMetrics, objectOutlinePoints, objectsInRect, rectangleCorners,
  summarizeObjects, translateObject, type GeoObject
} from '../lib/geoObjects';

const tri = makeObject('triangle', 't1', { x: 0, y: 0 });
const rect = makeObject('rectangle', 'r1', { x: 6, y: 0 });
const circ = makeObject('circle', 'c1', { x: 0, y: 6 });
const seg = makeObject('segment', 's1', { x: 6, y: 6 });
const vec = makeObject('vector', 'v1', { x: 12, y: 0 });
const all = [tri, rect, circ, seg, vec];

describe('multi-shape geometry objects', () => {
  it('builds every object kind with a fixed mathematical definition', () => {
    expect(tri.points).toEqual([{ x: -2, y: -1.5 }, { x: 2, y: -1.5 }, { x: 0, y: 1.5 }]);
    expect(rectangleCorners(rect)).toEqual([{ x: 4, y: -1.5 }, { x: 8, y: -1.5 }, { x: 8, y: 1.5 }, { x: 4, y: 1.5 }]);
    expect(circleRadius(circ)).toBe(2);
    expect(objectMetrics(tri).area).toBeCloseTo(6, 6);
    expect(objectMetrics(rect).area).toBeCloseTo(12, 6);
    expect(objectMetrics(circ).area).toBeCloseTo(Math.PI * 4, 6);
    expect(objectMetrics(seg).perimeter).toBeCloseTo(4, 6);
    expect(objectMetrics(vec).perimeter).toBeCloseTo(Math.hypot(3, 2), 6);
    expect(objectMetrics(vec).area).toBeUndefined();
  });

  it('translates rigidly without changing lengths or area', () => {
    const moved = translateObject(tri, 3, -2);
    expect(moved.id).toBe('t1');
    expect(moved.points[0]).toEqual({ x: 1, y: -3.5 });
    expect(objectMetrics(moved).area).toBeCloseTo(objectMetrics(tri).area!, 9);
    expect(objectMetrics(moved).perimeter).toBeCloseTo(objectMetrics(tri).perimeter, 9);
  });

  it('hits shapes and vertices for selection', () => {
    expect(hitObject(tri, { x: 0, y: 0 }, 0.2)).toBe(true);
    expect(hitObject(tri, { x: 3, y: 3 }, 0.2)).toBe(false);
    expect(hitObject(rect, { x: 6, y: 0 }, 0.2)).toBe(true);
    expect(hitObject(circ, { x: 0, y: 6 }, 0.2)).toBe(true);
    expect(hitObject(circ, { x: 0, y: 3 }, 0.2)).toBe(false);
    expect(hitObject(seg, { x: 6, y: 6.05 }, 0.2)).toBe(true);
    expect(findObjectAt(all, { x: 6, y: 0 }, 0.2)?.id).toBe('r1');
    expect(findObjectAt(all, { x: -50, y: -50 }, 0.2)).toBeNull();
    expect(findVertexAt(all, { x: 2.05, y: -1.45 }, 0.3)).toEqual({ id: 't1', index: 1 });
    expect(findVertexAt(all, { x: 100, y: 100 }, 0.3)).toBeNull();
  });

  it('selects several shapes together with a marquee rectangle', () => {
    const band = normalizeRect({ x: -3, y: -3 }, { x: 8, y: 8 });
    const picked = objectsInRect(all, band);
    expect(picked).toContain('t1');
    expect(picked).toContain('r1');
    expect(picked).toContain('c1');
    expect(picked).toContain('s1');
    expect(picked).not.toContain('v1');
    expect(objectsInRect(all, normalizeRect({ x: 40, y: 40 }, { x: 50, y: 50 }))).toEqual([]);
  });

  it('clones a group with new ids and an offset (copy / cut / paste)', () => {
    const group: GeoObject[] = [tri, rect];
    const clones = cloneObjects(group, 1, -1, (i) => `copy_${i}`);
    expect(clones.map((c) => c.id)).toEqual(['copy_0', 'copy_1']);
    expect(clones[0].points[0]).toEqual({ x: -1, y: -2.5 });
    expect(clones[0].points).not.toBe(tri.points);
    expect(objectMetrics(clones[1]).area).toBeCloseTo(12, 6);
  });

  it('computes bounds and summary of several shapes', () => {
    const b = boundsOfObjects(all)!;
    // vector spans x 10.5..13.5, circle spans y 4..8; segment spans y 6..6 with x 4..8
    expect(b.x1).toBe(-2);
    expect(b.x2).toBe(13.5);
    expect(b.y1).toBe(-1.5);
    expect(b.y2).toBe(8);
    expect(boundsOfObjects([])).toBeNull();
    expect(objectOutlinePoints(circ).length).toBe(4);
    expect(objectBounds(vec).x1).toBeCloseTo(10.5, 6);
    const summary = summarizeObjects([tri, rect]);
    expect(summary.count).toBe(2);
    expect(summary.area).toBeCloseTo(18, 6);
    expect(summary.perimeter).toBeGreaterThan(0);
  });
});
