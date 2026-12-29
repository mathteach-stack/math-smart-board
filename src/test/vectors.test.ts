import { describe, expect, it } from 'vitest';
import { describeDirection, normalizeAngle, pointFromVector, vectorInfo, vectorsEqual } from '../lib/vectors';

describe('vector tool math', () => {
  it('reads positive, zero and negative components', () => {
    expect(vectorInfo({ x: 2, y: 2 }, { x: 5, y: 4 })).toMatchObject({ dx: 3, dy: 2 });
    const negative = vectorInfo({ x: 4, y: 1 }, { x: 1, y: 5 });
    expect(negative.dx).toBe(-3);
    expect(negative.dy).toBe(4);
    expect(negative.magnitude).toBeCloseTo(5, 9);
    const zero = vectorInfo({ x: 1, y: 1 }, { x: 1, y: 1 });
    expect(zero).toEqual({ dx: 0, dy: 0, magnitude: 0, direction: 0 });
  });

  it('computes the signed direction from the positive x-axis', () => {
    expect(vectorInfo({ x: 0, y: 0 }, { x: 1, y: 1 }).direction).toBeCloseTo(45, 9);
    expect(vectorInfo({ x: 0, y: 0 }, { x: 0, y: 3 }).direction).toBeCloseTo(90, 9);
    expect(vectorInfo({ x: 0, y: 0 }, { x: -1, y: 0 }).direction).toBeCloseTo(180, 9);
    expect(vectorInfo({ x: 0, y: 0 }, { x: 0, y: -2 }).direction).toBeCloseTo(-90, 9);
    expect(vectorInfo({ x: 0, y: 0 }, { x: 1, y: -1 }).direction).toBeCloseTo(-45, 9);
    expect(vectorInfo({ x: 0, y: 0 }, { x: -2, y: -2 }).direction).toBeCloseTo(-135, 9);
    expect(normalizeAngle(360)).toBe(0);
    expect(normalizeAngle(-180)).toBe(180);
    expect(normalizeAngle(270)).toBe(-90);
    expect(normalizeAngle(540)).toBe(180);
  });

  it('rebuilds the end point from length and direction, including negative angles', () => {
    const end = pointFromVector({ x: -1, y: 2 }, 5, -90);
    expect(end.x).toBeCloseTo(-1, 9);
    expect(end.y).toBeCloseTo(-3, 9);
    const back = vectorInfo({ x: 1, y: 1 }, pointFromVector({ x: 1, y: 1 }, 7.5, 213));
    expect(back.magnitude).toBeCloseTo(7.5, 9);
    expect(back.direction).toBeCloseTo(-147, 6);
    expect(pointFromVector({ x: 2, y: 3 }, 0, 45)).toEqual({ x: 2, y: 3 });
    expect(pointFromVector({ x: 2, y: 3 }, -4, 45)).toEqual({ x: 2, y: 3 });
  });

  it('describes the direction in Persian and compares equal vectors', () => {
    expect(describeDirection(3, 2, Math.hypot(3, 2))).toBe('ربع اول');
    expect(describeDirection(-3, 2, Math.hypot(3, 2))).toBe('ربع دوم');
    expect(describeDirection(-3, -2, Math.hypot(3, 2))).toBe('ربع سوم');
    expect(describeDirection(3, -2, Math.hypot(3, 2))).toBe('ربع چهارم');
    expect(describeDirection(4, 0, 4)).toContain('مثبت محور xها');
    expect(describeDirection(-4, 0, 4)).toContain('منفی محور xها');
    expect(describeDirection(0, 4, 4)).toContain('مثبت محور yها');
    expect(describeDirection(0, -4, 4)).toContain('منفی محور yها');
    expect(describeDirection(0, 0, 0)).toContain('بردار صفر');
    expect(vectorsEqual(vectorInfo({ x: 0, y: 0 }, { x: 2, y: -1 }), vectorInfo({ x: 5, y: 5 }, { x: 7, y: 4 }))).toBe(true);
    expect(vectorsEqual(vectorInfo({ x: 0, y: 0 }, { x: 2, y: -1 }), vectorInfo({ x: 0, y: 0 }, { x: -2, y: 1 }))).toBe(false);
  });
});
