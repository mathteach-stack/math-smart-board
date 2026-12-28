import { describe, expect, it } from 'vitest';
import { analyzeExpression, buildBalanceSolution, polyValue, polyTiles } from '../lib/visualAlgebra';
import {
  DEFAULT_TRANSFORM_PARAMS, applyTransform, distance, isRigidTransform, scalePoint, transformPartial
} from '../lib/geometry';
import { recognizeStrokes, type Stroke } from '../lib/handwriting';
import { BUILTIN_TEMPLATES, makeTemplateFromState, parseTemplatesImport, exportTemplatesJson, TEMPLATE_CATEGORIES } from '../lib/templates';
import { createDefaultState } from '../lib/defaults';

describe('visual algebra laboratory', () => {
  it('builds a balance-scale solution with a distribution step', () => {
    const result = buildBalanceSolution('2(x + 3) = 14');
    expect(result.mode).toBe('linear');
    expect(result.roots[0]).toBeCloseTo(4, 9);
    expect(result.answer).toBe('x = 4');
    expect(result.groupedLeft?.factor).toBe(2);
    expect(result.steps[0].highlight).toBe('distribute');
    expect(result.steps.some((s) => s.highlight === 'constants')).toBe(true);
    expect(result.steps.some((s) => s.highlight === 'divide')).toBe(true);
    const last = result.steps[result.steps.length - 1];
    expect(last.highlight).toBe('answer');
    expect(last.equation).toBe('x = 4');
    expect(result.check?.leftValue).toBeCloseTo(14, 9);
    expect(result.check?.rightValue).toBeCloseTo(14, 9);
    // Balance is kept at every step: both sides are equal at the root.
    for (const s of result.steps) {
      expect(polyValue(s.left, 4)).toBeCloseTo(polyValue(s.right, 4), 8);
    }
  });

  it('moves variables from both sides and handles fractions', () => {
    const result = buildBalanceSolution('5x - 2 = 3x + 8');
    expect(result.roots[0]).toBeCloseTo(5, 9);
    expect(result.steps.some((s) => s.highlight === 'variables')).toBe(true);
    const fractional = buildBalanceSolution('0.5x + 1 = 3');
    expect(fractional.roots[0]).toBeCloseTo(4, 9);
    const negative = buildBalanceSolution('-x + 4 = 1');
    expect(negative.roots[0]).toBeCloseTo(3, 9);
  });

  it('detects contradictions and identities without inventing answers', () => {
    const contradiction = buildBalanceSolution('2x + 3 = 2x + 5');
    expect(contradiction.mode).toBe('contradiction');
    expect(contradiction.roots).toHaveLength(0);
    const identity = buildBalanceSolution('2(x + 1) = 2x + 2');
    expect(identity.mode).toBe('identity');
  });

  it('handles quadratic equations with the symbolic solver steps', () => {
    const result = buildBalanceSolution('x^2 - 5x + 6 = 0');
    expect(result.mode).toBe('quadratic');
    expect(result.roots.slice().sort((a, b) => a - b)[0]).toBeCloseTo(2, 9);
    expect(result.roots.slice().sort((a, b) => a - b)[1]).toBeCloseTo(3, 9);
    expect(result.steps.length).toBeGreaterThan(2);
    const standard = result.steps.find((s) => s.title === 'شکل استاندارد');
    expect(standard?.equation).toBe('x^2 - 5*x + 6 = 0');
  });

  it('analyses expressions for tiles and area models', () => {
    const product = analyzeExpression('(x + 2)(x + 3)');
    expect(product.poly).toEqual([6, 5, 1]);
    expect(product.product).toEqual({ p: 1, a: 2, q: 1, b: 3 });
    expect(product.tilesPossible).toBe(true);
    expect(polyTiles(product.poly!)).toEqual({ x2: 1, x: 5, unit: 6 });
    expect(product.values.find((v) => v.x === 1)?.value).toBe(12);
    const identity = analyzeExpression('(2x + 1)(x + 3)');
    expect(identity.product).toEqual({ p: 2, a: 1, q: 1, b: 3 });
    expect(identity.poly).toEqual([3, 7, 2]);
    const fraction = analyzeExpression('x/2 + 1');
    expect(fraction.tilesPossible).toBe(false);
    expect(() => analyzeExpression('x + y')).toThrow();
  });
});

describe('extended geometric transformations', () => {
  const params = { ...DEFAULT_TRANSFORM_PARAMS, angle: 90, cx: 4, cy: 2, dx: 3, dy: -1, scale: 2, axis: 5 };

  it('rotates around an arbitrary centre and preserves distances', () => {
    const p = { x: 5, y: 2 };
    const image = applyTransform(p, 'rotateAny', params);
    expect(image.x).toBeCloseTo(4, 9);
    expect(image.y).toBeCloseTo(3, 9);
    const q = { x: 6, y: 5 };
    const qImage = applyTransform(q, 'rotateAny', params);
    expect(distance(image, qImage)).toBeCloseTo(distance(p, q), 9);
    // Half-way animation is a 45 degree rotation.
    const mid = transformPartial(p, 'rotateAny', 0.5, params);
    expect(distance(mid, { x: 4, y: 2 })).toBeCloseTo(1, 9);
  });

  it('applies central symmetry about an arbitrary centre', () => {
    const image = applyTransform({ x: 2, y: 1 }, 'central', params);
    expect(image.x).toBeCloseTo(6, 9);
    expect(image.y).toBeCloseTo(3, 9);
  });

  it('reflects in a vertical axis x = k', () => {
    expect(applyTransform({ x: 2, y: 3 }, 'reflectAxis', params)).toEqual({ x: 8, y: 3 });
    expect(applyTransform({ x: 8, y: 3 }, 'reflectAxis', params)).toEqual({ x: 2, y: 3 });
  });

  it('translates by a vector and scales about a centre', () => {
    expect(applyTransform({ x: 1, y: 1 }, 'translateVec', params)).toEqual({ x: 4, y: 0 });
    expect(scalePoint({ x: 6, y: 2 }, 2, { x: 4, y: 2 })).toEqual({ x: 8, y: 2 });
    expect(transformPartial({ x: 6, y: 2 }, 'scale', 0, params)).toEqual({ x: 6, y: 2 });
    expect(transformPartial({ x: 6, y: 2 }, 'scale', 1, params)).toEqual({ x: 8, y: 2 });
    expect(isRigidTransform('rotateAny')).toBe(true);
    expect(isRigidTransform('scale')).toBe(false);
  });
});

describe('handwriting recognition (offline template matcher)', () => {
  const ellipse = (cx: number, cy: number, rx: number, ry: number): Stroke[] => {
    const pts: Stroke[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
    }
    return pts;
  };
  const line = (x1: number, y1: number, x2: number, y2: number): Stroke[] => {
    const pts: Stroke[] = [];
    for (let i = 0; i <= 12; i++) pts.push({ x: x1 + ((x2 - x1) * i) / 12, y: y1 + ((y2 - y1) * i) / 12 });
    return pts;
  };

  it('recognizes a zero, a minus and a plus', () => {
    expect(recognizeStrokes([ellipse(100, 100, 25, 38)]).text).toBe('0');
    expect(recognizeStrokes([line(20, 100, 90, 100)]).text).toBe('-');
    const plus = recognizeStrokes([line(20, 100, 90, 100), line(55, 65, 55, 135)]);
    expect(plus.text).toBe('+');
  });

  it('recognizes an equals sign from two stacked horizontal strokes', () => {
    const result = recognizeStrokes([line(20, 80, 90, 82), line(20, 115, 90, 113)]);
    expect(result.text).toBe('=');
  });

  it('keeps left-to-right order for several symbols', () => {
    const result = recognizeStrokes([
      line(10, 100, 50, 100), line(35, 65, 35, 135), // +
      ellipse(150, 100, 24, 36) // 0
    ]);
    expect(result.text).toBe('+0');
    expect(result.symbols).toHaveLength(2);
  });
});

describe('reusable template library', () => {
  it('offers a built-in template for every category', () => {
    const categories = new Set(BUILTIN_TEMPLATES.map((t) => t.category));
    for (const c of TEMPLATE_CATEGORIES) {
      if (c.id === 'other') continue;
      expect(categories.has(c.id)).toBe(true);
    }
  });

  it('creates, exports and re-imports templates', () => {
    const state = createDefaultState();
    state.algebra.left = '3x + 1';
    const template = makeTemplateFromState('الگوی من', state, { category: 'equation', grade: '8', subject: 'جبر', description: 'نمونه' });
    expect(template.data.algebra.left).toBe('3x + 1');
    const json = exportTemplatesJson([template]);
    const imported = parseTemplatesImport(json);
    expect(imported).toHaveLength(1);
    expect(imported[0].name).toBe('الگوی من');
    expect(imported[0].data.algebra.left).toBe('3x + 1');
    expect(() => parseTemplatesImport('{"templates": []}')).toThrow();
    expect(() => parseTemplatesImport('not json')).toThrow();
  });
});
