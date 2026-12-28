export interface Point {
  x: number;
  y: number;
}

/** Parameters of the interactive geometric transformations. */
export interface TransformParams {
  angle: number;
  cx: number;
  cy: number;
  dx: number;
  dy: number;
  scale: number;
  axis: number;
}

export const DEFAULT_TRANSFORM_PARAMS: TransformParams = { angle: 90, cx: 4, cy: 2, dx: 2, dy: 1, scale: 1.5, axis: 5 };

export type ExtendedTransformKind =
  | 'none' | 'reflectX' | 'reflectY' | 'origin' | 'rotate90' | 'rotate180' | 'translate'
  | 'rotateAny' | 'central' | 'reflectAxis' | 'translateVec' | 'scale';

/** Reflection of p in the vertical line x = k. */
export function reflectVerticalLine(p: Point, k: number): Point {
  return { x: 2 * k - p.x, y: p.y };
}

/** Homothety (enlargement / reduction) of p with ratio k about center. */
export function scalePoint(p: Point, k: number, center: Point = { x: 0, y: 0 }): Point {
  return { x: center.x + (p.x - center.x) * k, y: center.y + (p.y - center.y) * k };
}

/** Final image of p under a transformation. */
export function applyTransform(p: Point, kind: ExtendedTransformKind, params: TransformParams): Point {
  switch (kind) {
    case 'reflectX': return reflectXAxis(p);
    case 'reflectY': return reflectYAxis(p);
    case 'origin': return reflectOrigin(p);
    case 'rotate90': return rotatePoint(p, 90);
    case 'rotate180': return rotatePoint(p, 180);
    case 'translate': return translatePoint(p, 2, 1);
    case 'rotateAny': return rotatePoint(p, params.angle, { x: params.cx, y: params.cy });
    case 'central': return rotatePoint(p, 180, { x: params.cx, y: params.cy });
    case 'reflectAxis': return reflectVerticalLine(p, params.axis);
    case 'translateVec': return translatePoint(p, params.dx, params.dy);
    case 'scale': return scalePoint(p, params.scale, { x: params.cx, y: params.cy });
    default: return p;
  }
}

/**
 * Position of p at animation time t in [0, 1].
 * Rotations grow their angle, translations and scaling grow their vector / ratio;
 * reflections move along the straight segment to the mirrored point.
 */
export function transformPartial(p: Point, kind: ExtendedTransformKind, t: number, params: TransformParams): Point {
  const k = Math.max(0, Math.min(1, t));
  switch (kind) {
    case 'reflectX': case 'reflectY': case 'origin': case 'reflectAxis': {
      const target = applyTransform(p, kind, params);
      return { x: p.x + (target.x - p.x) * k, y: p.y + (target.y - p.y) * k };
    }
    case 'rotate90': return rotatePoint(p, 90 * k);
    case 'rotate180': return rotatePoint(p, 180 * k);
    case 'rotateAny': return rotatePoint(p, params.angle * k, { x: params.cx, y: params.cy });
    case 'central': return rotatePoint(p, 180 * k, { x: params.cx, y: params.cy });
    case 'translate': return translatePoint(p, 2 * k, 1 * k);
    case 'translateVec': return translatePoint(p, params.dx * k, params.dy * k);
    case 'scale': return scalePoint(p, 1 + (params.scale - 1) * k, { x: params.cx, y: params.cy });
    default: return p;
  }
}

/** True when the transformation keeps all lengths and angles (an isometry). */
export function isRigidTransform(kind: ExtendedTransformKind): boolean {
  return kind !== 'scale' && kind !== 'none';
}

export const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

export const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export const degToRad = (deg: number): number => (deg * Math.PI) / 180;
export const radToDeg = (rad: number): number => (rad * 180) / Math.PI;

/** Interior angle ABC in degrees, in [0, 180]. */
export function angleDeg(a: Point, b: Point, c: Point): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const m1 = Math.hypot(v1.x, v1.y);
  const m2 = Math.hypot(v2.x, v2.y);
  if (m1 < 1e-12 || m2 < 1e-12) return NaN;
  const cos = Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / (m1 * m2)));
  return radToDeg(Math.acos(cos));
}

export function triangleFromPoints(a: Point, b: Point, c: Point) {
  return {
    sides: { AB: distance(a, b), BC: distance(b, c), CA: distance(c, a) },
    angles: { A: angleDeg(b, a, c), B: angleDeg(a, b, c), C: angleDeg(a, c, b) },
    area: triangleArea(a, b, c),
    perimeter: trianglePerimeter(a, b, c)
  };
}

/** Signed area of a polygon using the shoelace formula. Positive = counter-clockwise. */
export function polygonSignedArea(points: Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return sum / 2;
}

export function polygonArea(points: Point[]): number {
  return Math.abs(polygonSignedArea(points));
}

export function polygonPerimeter(points: Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) sum += distance(points[i], points[(i + 1) % points.length]);
  return sum;
}

export function triangleArea(a: Point, b: Point, c: Point): number {
  return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
}

export function trianglePerimeter(a: Point, b: Point, c: Point): number {
  return distance(a, b) + distance(b, c) + distance(c, a);
}

export function reflectXAxis(p: Point): Point {
  return { x: p.x, y: -p.y };
}
export function reflectYAxis(p: Point): Point {
  return { x: -p.x, y: p.y };
}
export function reflectOrigin(p: Point): Point {
  return { x: -p.x, y: -p.y };
}

/** Rotate counter-clockwise by deg degrees around center. */
export function rotatePoint(p: Point, deg: number, center: Point = { x: 0, y: 0 }): Point {
  const r = degToRad(deg);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * Math.cos(r) - dy * Math.sin(r),
    y: center.y + dx * Math.sin(r) + dy * Math.cos(r)
  };
}

export function translatePoint(p: Point, dx: number, dy: number): Point {
  return { x: p.x + dx, y: p.y + dy };
}

export function lineIntersection(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
  const d = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  if (Math.abs(d) < 1e-12) return null;
  const a = p1.x * p2.y - p1.y * p2.x;
  const b = p3.x * p4.y - p3.y * p4.x;
  return {
    x: (a * (p3.x - p4.x) - (p1.x - p2.x) * b) / d,
    y: (a * (p3.y - p4.y) - (p1.y - p2.y) * b) / d
  };
}

/** Point on a circle: center + radius * (cos θ, sin θ). */
export function pointOnCircle(center: Point, radius: number, angleDeg: number): Point {
  const r = degToRad(angleDeg);
  return { x: center.x + radius * Math.cos(r), y: center.y + radius * Math.sin(r) };
}

/** Distance from a point to an infinite line through a and b. */
export function distancePointToLine(p: Point, a: Point, b: Point): number {
  const len = distance(a, b);
  if (len < 1e-12) return distance(p, a);
  return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len;
}

/** Foot of the perpendicular from p to line ab. */
export function perpendicularFoot(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return { ...a };
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  return { x: a.x + t * dx, y: a.y + t * dy };
}

export function snapValue(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

export function snapPoint(p: Point, step: number): Point {
  return { x: snapValue(p.x, step), y: snapValue(p.y, step) };
}

export function circleArea(radius: number): number {
  return Math.PI * radius * radius;
}
export function circleCircumference(radius: number): number {
  return 2 * Math.PI * radius;
}
