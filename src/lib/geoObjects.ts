import { distance, triangleArea, trianglePerimeter, type Point } from './geometry';

/** Kinds of objects that can sit together on the multi-shape geometry board. */
export type GeoObjectKind = 'triangle' | 'rectangle' | 'circle' | 'segment' | 'vector';

/**
 * One geometric object on the board. `points` keeps its mathematical definition:
 * - triangle: the three vertices A, B, C
 * - rectangle: two opposite corners (axis-parallel rectangle)
 * - circle: center and one point on the circle (radius = distance of the two)
 * - segment: the two end points
 * - vector: start P and end Q
 */
export interface GeoObject {
  id: string;
  kind: GeoObjectKind;
  points: Point[];
}

export interface WorldRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export const OBJECT_KINDS: GeoObjectKind[] = ['triangle', 'rectangle', 'circle', 'segment', 'vector'];

export const OBJECT_KIND_LABELS: Record<GeoObjectKind, string> = {
  triangle: 'مثلث',
  rectangle: 'مستطیل',
  circle: 'دایره',
  segment: 'پاره‌خط',
  vector: 'بردار'
};

const shift = (p: Point, dx: number, dy: number): Point => ({ x: p.x + dx, y: p.y + dy });

/** Create an object of the given kind around a world centre. */
export function makeObject(kind: GeoObjectKind, id: string, center: Point): GeoObject {
  const { x, y } = center;
  switch (kind) {
    case 'triangle':
      return { id, kind, points: [{ x: x - 2, y: y - 1.5 }, { x: x + 2, y: y - 1.5 }, { x, y: y + 1.5 }] };
    case 'rectangle':
      return { id, kind, points: [{ x: x - 2, y: y - 1.5 }, { x: x + 2, y: y + 1.5 }] };
    case 'circle':
      return { id, kind, points: [{ x, y }, { x: x + 2, y }] };
    case 'segment':
      return { id, kind, points: [{ x: x - 2, y }, { x: x + 2, y }] };
    case 'vector':
    default:
      return { id, kind, points: [{ x: x - 1.5, y: y - 1 }, { x: x + 1.5, y: y + 1 }] };
  }
}

export function cloneObject(obj: GeoObject, nextId = obj.id, dx = 0, dy = 0): GeoObject {
  return { id: nextId, kind: obj.kind, points: obj.points.map((p) => shift(p, dx, dy)) };
}

/** Translate an object rigidly; shapes and lengths do not change. */
export function translateObject(obj: GeoObject, dx: number, dy: number): GeoObject {
  return cloneObject(obj, obj.id, dx, dy);
}

/** Four corners of an axis-parallel rectangle object, in order. */
export function rectangleCorners(obj: GeoObject): Point[] {
  const [a, b] = obj.points;
  return [{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }];
}

export function circleRadius(obj: GeoObject): number {
  return distance(obj.points[0], obj.points[1]);
}

/** Points whose bounding box covers the whole object (used for fit and marquee selection). */
export function objectOutlinePoints(obj: GeoObject): Point[] {
  switch (obj.kind) {
    case 'rectangle': return rectangleCorners(obj);
    case 'circle': {
      const r = circleRadius(obj);
      const c = obj.points[0];
      return [{ x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y - r }, { x: c.x + r, y: c.y + r }, { x: c.x - r, y: c.y + r }];
    }
    default: return obj.points;
  }
}

export function objectBounds(obj: GeoObject): WorldRect {
  const pts = objectOutlinePoints(obj);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

export function boundsOfObjects(objects: GeoObject[]): WorldRect | null {
  if (!objects.length) return null;
  const boxes = objects.map(objectBounds);
  return {
    x1: Math.min(...boxes.map((b) => b.x1)),
    y1: Math.min(...boxes.map((b) => b.y1)),
    x2: Math.max(...boxes.map((b) => b.x2)),
    y2: Math.max(...boxes.map((b) => b.y2))
  };
}

export function normalizeRect(a: Point, b: Point): WorldRect {
  return { x1: Math.min(a.x, b.x), y1: Math.min(a.y, b.y), x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y) };
}

/** True when p is inside triangle abc (boundary included). */
export function pointInTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
  const s = (u: Point, v: Point, w: Point) => (v.x - u.x) * (w.y - u.y) - (w.x - u.x) * (v.y - u.y);
  const d1 = s(a, b, p);
  const d2 = s(b, c, p);
  const d3 = s(c, a, p);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/** Distance from p to the segment ab. */
export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return distance(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}

/** True when world point p hits the body of obj; tol is in world units. */
export function hitObject(obj: GeoObject, p: Point, tol: number): boolean {
  switch (obj.kind) {
    case 'triangle': {
      const [a, b, c] = obj.points;
      return pointInTriangle(p, a, b, c) || distanceToSegment(p, a, b) <= tol || distanceToSegment(p, b, c) <= tol || distanceToSegment(p, c, a) <= tol;
    }
    case 'rectangle': {
      const b = objectBounds(obj);
      return p.x >= b.x1 - tol && p.x <= b.x2 + tol && p.y >= b.y1 - tol && p.y <= b.y2 + tol;
    }
    case 'circle': {
      const r = circleRadius(obj);
      const d = distance(p, obj.points[0]);
      return d <= r + tol && d >= Math.max(0, r - tol) ? true : d <= r; // inside circle or near its outline
    }
    case 'segment':
    case 'vector':
    default:
      return distanceToSegment(p, obj.points[0], obj.points[1]) <= tol;
  }
}

/** Top-most object under p (later objects are drawn on top). */
export function findObjectAt(objects: GeoObject[], p: Point, tol: number): GeoObject | null {
  for (let i = objects.length - 1; i >= 0; i--) {
    if (hitObject(objects[i], p, tol)) return objects[i];
  }
  return null;
}

/** Closest draggable vertex under p, if any. */
export function findVertexAt(objects: GeoObject[], p: Point, tol: number): { id: string; index: number } | null {
  let best: { id: string; index: number; d: number } | null = null;
  for (let i = objects.length - 1; i >= 0; i--) {
    const obj = objects[i];
    for (let index = 0; index < obj.points.length; index++) {
      const d = distance(p, obj.points[index]);
      if (d <= tol && (best === null || d < best.d)) best = { id: obj.id, index, d };
    }
    if (best !== null) break;
  }
  return best ? { id: best.id, index: best.index } : null;
}

/** Ids of objects whose bounding box intersects the rectangle (marquee selection). */
export function objectsInRect(objects: GeoObject[], rect: WorldRect): string[] {
  return objects.filter((obj) => {
    const b = objectBounds(obj);
    return b.x1 <= rect.x2 && b.x2 >= rect.x1 && b.y1 <= rect.y2 && b.y2 >= rect.y1;
  }).map((obj) => obj.id);
}

/** Clone a group of objects with new ids, moved by (dx, dy). */
export function cloneObjects(objects: GeoObject[], dx: number, dy: number, newId: (index: number) => string): GeoObject[] {
  return objects.map((obj, i) => cloneObject(obj, newId(i), dx, dy));
}

export interface ObjectMetrics {
  /** Enclosed area for closed shapes (triangle, rectangle, circle). */
  area?: number;
  /** Outline length: perimeter for closed shapes, length for segment and vector. */
  perimeter: number;
  /** Number of draggable vertices. */
  vertices: number;
}

export function objectMetrics(obj: GeoObject): ObjectMetrics {
  switch (obj.kind) {
    case 'triangle': {
      const [a, b, c] = obj.points;
      return { area: triangleArea(a, b, c), perimeter: trianglePerimeter(a, b, c), vertices: 3 };
    }
    case 'rectangle': {
      const w = Math.abs(obj.points[1].x - obj.points[0].x);
      const h = Math.abs(obj.points[1].y - obj.points[0].y);
      return { area: w * h, perimeter: 2 * (w + h), vertices: 2 };
    }
    case 'circle': {
      const r = circleRadius(obj);
      return { area: Math.PI * r * r, perimeter: 2 * Math.PI * r, vertices: 2 };
    }
    case 'segment':
      return { perimeter: distance(obj.points[0], obj.points[1]), vertices: 2 };
    case 'vector':
    default:
      return { perimeter: distance(obj.points[0], obj.points[1]), vertices: 2 };
  }
}

/** Totals for a set of objects: count, total area and total outline length. */
export function summarizeObjects(objects: GeoObject[]): { count: number; area: number; perimeter: number } {
  let area = 0;
  let perimeter = 0;
  for (const obj of objects) {
    const m = objectMetrics(obj);
    area += m.area ?? 0;
    perimeter += m.perimeter;
  }
  return { count: objects.length, area, perimeter };
}
