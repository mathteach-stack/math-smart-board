import type { Point } from './geometry';

/** Components, length and signed direction (degrees, counter-clockwise from +x) of a vector. */
export interface VectorInfo {
  dx: number;
  dy: number;
  magnitude: number;
  /** Signed angle in (-180, 180]; 0 when the vector is zero. */
  direction: number;
}

const EPS = 1e-9;

/** Normalise an angle in degrees to (-180, 180]. */
export function normalizeAngle(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let a = ((deg % 360) + 360) % 360;
  if (a > 180) a -= 360;
  return Math.abs(a) < EPS ? 0 : a;
}

/**
 * Vector from `from` to `to`: components (positive, zero or negative), magnitude and
 * direction. Direction is the signed angle from the positive x-axis and is 0 for the zero vector.
 */
export function vectorInfo(from: Point, to: Point): VectorInfo {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const magnitude = Math.hypot(dx, dy);
  const direction = magnitude < EPS ? 0 : normalizeAngle((Math.atan2(dy, dx) * 180) / Math.PI);
  return { dx, dy, magnitude, direction };
}

/** End point of a vector with the given length and signed direction, starting at `origin`. */
export function pointFromVector(origin: Point, magnitude: number, directionDeg: number): Point {
  const m = Number.isFinite(magnitude) ? Math.max(0, magnitude) : 0;
  const r = (directionDeg * Math.PI) / 180;
  return {
    x: origin.x + m * Math.cos(r),
    y: origin.y + m * Math.sin(r)
  };
}

/** Persian description of the direction (axis or quadrant) for the vector panel. */
export function describeDirection(dx: number, dy: number, magnitude: number): string {
  if (!(magnitude >= EPS) || Math.hypot(dx, dy) < EPS) return 'بردار صفر؛ جهت ندارد';
  if (Math.abs(dy) < EPS) return dx > 0 ? 'در راستای مثبت محور xها (به راست)' : 'در راستای منفی محور xها (به چپ)';
  if (Math.abs(dx) < EPS) return dy > 0 ? 'در راستای مثبت محور yها (به بالا)' : 'در راستای منفی محور yها (به پایین)';
  if (dx > 0 && dy > 0) return 'ربع اول';
  if (dx < 0 && dy > 0) return 'ربع دوم';
  if (dx < 0 && dy < 0) return 'ربع سوم';
  return 'ربع چهارم';
}

/** Whether two vectors have the same components (equal vectors). */
export function vectorsEqual(a: VectorInfo, b: VectorInfo, tolerance = 1e-9): boolean {
  return Math.abs(a.dx - b.dx) <= tolerance && Math.abs(a.dy - b.dy) <= tolerance;
}
