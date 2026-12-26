import * as math from 'mathjs';
import { mathErrorMessage, normalizeMath, parseMath } from './coreMath';

export interface GraphView {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface Mapper {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  plotWidth: number;
  plotHeight: number;
  toPx: (p: { x: number; y: number }) => { x: number; y: number };
  toWorld: (px: number, py: number) => { x: number; y: number };
  xToPx: (x: number) => number;
  yToPx: (y: number) => number;
}

export const GRAPH_MARGIN = { top: 20, right: 24, bottom: 38, left: 52 };

export function createMapper(view: GraphView, width: number, height: number, margin = GRAPH_MARGIN): Mapper {
  const plotWidth = Math.max(10, width - margin.left - margin.right);
  const plotHeight = Math.max(10, height - margin.top - margin.bottom);
  const xToPx = (x: number) => margin.left + ((x - view.xMin) / (view.xMax - view.xMin)) * plotWidth;
  const yToPx = (y: number) => margin.top + ((view.yMax - y) / (view.yMax - view.yMin)) * plotHeight;
  return {
    width, height, margin, plotWidth, plotHeight,
    xToPx, yToPx,
    toPx: (p) => ({ x: xToPx(p.x), y: yToPx(p.y) }),
    toWorld: (px, py) => ({
      x: view.xMin + ((px - margin.left) / plotWidth) * (view.xMax - view.xMin),
      y: view.yMax - ((py - margin.top) / plotHeight) * (view.yMax - view.yMin)
    })
  };
}

export interface CompiledFunction {
  expression: string;
  evaluate: (x: number) => number;
}

/** Compile a function of x. Optional constants are used for slider coefficients a، b and c. */
export function compileFunction(expression: string, constants: Record<string, number> = {}): CompiledFunction {
  const normalized = normalizeMath(expression);
  if (!normalized) throw new Error('عبارت تابع را وارد کنید. مثلاً x^2 - 1');
  const node = parseMath(expression);
  const compiled = node.compile();
  return {
    expression,
    evaluate: (x: number) => {
      const value = compiled.evaluate({ ...constants, x });
      if (typeof value !== 'number' && typeof value !== 'boolean') return NaN;
      return Number(value);
    }
  };
}

/** Try to compile; return the error text for the UI. */
export function tryCompile(expression: string): { fn: CompiledFunction | null; error: string | null } {
  try {
    return { fn: compileFunction(expression), error: null };
  } catch (error) {
    return { fn: null, error: mathErrorMessage(error) };
  }
}

export interface PathSegment {
  move: boolean;
  x: number;
  y: number;
}

export interface FunctionPath {
  d: string;
  segments: number;
  points: { x: number; y: number; px: number; py: number }[];
}

/**
 * Sample a function over the visible x-range and build an SVG path.
 * The function is sampled at every 2 CSS pixels for smooth curves.
 * Infinite values and discontinuities break the path instead of drawing a false line.
 */
export function buildFunctionPath(fn: (x: number) => number, view: GraphView, mapper: Mapper): FunctionPath {
  const parts: PathSegment[] = [];
  const points: FunctionPath['points'] = [];
  const steps = Math.max(80, Math.round(mapper.plotWidth / 2));
  const yRange = view.yMax - view.yMin;
  const jumpLimit = yRange * 4;
  let previousWorldY: number | null = null;
  let previousPx: number | null = null;
  let segmentStarted = false;
  let segmentCount = 0;

  for (let i = 0; i <= steps; i++) {
    const px = mapper.margin.left + (i / steps) * mapper.plotWidth;
    const x = mapper.toWorld(px, mapper.margin.top + mapper.plotHeight / 2).x;
    let y: number;
    try {
      y = fn(x);
    } catch {
      y = NaN;
    }
    if (!Number.isFinite(y) || Math.abs(y) > 1e7) {
      previousWorldY = null;
      previousPx = null;
      segmentStarted = false;
      continue;
    }
    const py = mapper.yToPx(y);
    if (previousWorldY !== null && previousPx !== null && Math.abs(y - previousWorldY) > jumpLimit) {
      // Discontinuity such as tan(x) or 1/x: start a new path segment.
      previousWorldY = null;
      previousPx = null;
      segmentStarted = false;
    }
    const shouldMove = !segmentStarted || previousPx === null || Math.abs(px - previousPx) > 6;
    if (shouldMove) {
      parts.push({ move: true, x: px, y: py });
      segmentCount++;
      segmentStarted = true;
    } else {
      parts.push({ move: false, x: px, y: py });
    }
    if (points.length === 0 || px - points[points.length - 1].px >= 3) {
      points.push({ x, y, px, py });
    }
    previousWorldY = y;
    previousPx = px;
  }
  const d = parts.map((p) => `${p.move ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
  return { d, segments: segmentCount, points };
}

/** Nice tick positions covering [min,max]. */
export function niceTicks(min: number, max: number, target = 8): number[] {
  if (!(max > min) || !Number.isFinite(min) || !Number.isFinite(max)) return [];
  const rawStep = (max - min) / target;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  const step = nice * magnitude;
  const start = Math.ceil(min / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) {
    ticks.push(Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(12)));
    if (ticks.length > 200) break;
  }
  return ticks;
}

export function tickLabel(value: number): string {
  if (Math.abs(value) < 1e-12) return '0';
  const abs = Math.abs(value);
  if (abs >= 100000 || abs < 0.0001) {
    const exp = value.toExponential(1).replace('e+', '×10^').replace('e-', '×10^-');
    return exp.replace(/\.0×/, '×');
  }
  return String(Number(value.toPrecision(6)));
}

export interface GraphFeatures {
  yIntercept: number | null;
  xIntercepts: number[];
  slope: number | null;
  isLinear: boolean;
}

/** Intercepts and a simple linearity check from values of the compiled function. */
export function analyzeFunction(fn: (x: number) => number, view: GraphView): GraphFeatures {
  let yIntercept: number | null = null;
  try {
    const y0 = fn(0);
    if (Number.isFinite(y0) && y0 >= view.yMin - 1e3 && y0 <= view.yMax + 1e3) yIntercept = y0;
  } catch {
    yIntercept = null;
  }
  const xIntercepts: number[] = [];
  const steps = 800;
  let prevX = view.xMin;
  let prevY = safeEval(fn, prevX);
  for (let i = 1; i <= steps; i++) {
    const x = view.xMin + ((view.xMax - view.xMin) * i) / steps;
    const y = safeEval(fn, x);
    if (Number.isFinite(prevY) && Number.isFinite(y)) {
      if (Math.abs(y) < 1e-9) {
        addUniqueRoot(xIntercepts, x);
      } else if (prevY === 0 || prevY * y < 0) {
        // Bisection for a clean root estimate.
        let lo = prevX;
        let hi = x;
        let flo = prevY;
        for (let k = 0; k < 50; k++) {
          const mid = (lo + hi) / 2;
          const fm = safeEval(fn, mid);
          if (!Number.isFinite(fm)) break;
          if (flo * fm <= 0) hi = mid;
          else {
            lo = mid;
            flo = fm;
          }
        }
        const root = (lo + hi) / 2;
        addUniqueRoot(xIntercepts, root);
      }
    }
    prevX = x;
    prevY = y;
  }
  xIntercepts.sort((a, b) => a - b);
  const fp = safeEval(fn, 1);
  const fm = safeEval(fn, -1);
  const slope = (fp - fm) / 2;
  // Compare slopes on two unequal intervals so symmetric curves such as sin(x)
  // are not mistaken for lines (a symmetric sample around 0 hides their curvature).
  const xRange = view.xMax - view.xMin;
  const x1 = view.xMin + xRange * 0.17;
  const x2 = view.xMin + xRange * 0.46;
  const x3 = view.xMin + xRange * 0.85;
  const f1 = safeEval(fn, x1);
  const f2 = safeEval(fn, x2);
  const f3 = safeEval(fn, x3);
  const slope1 = (f2 - f1) / (x2 - x1);
  const slope2 = (f3 - f2) / (x3 - x2);
  const isLinear = Number.isFinite(f1) && Number.isFinite(f2) && Number.isFinite(f3) &&
    Number.isFinite(slope1) && Number.isFinite(slope2) &&
    Math.abs(slope1 - slope2) < 1e-6 * Math.max(1, Math.abs(slope1), Math.abs(slope2));
  return { yIntercept, xIntercepts, slope: isLinear ? slope : null, isLinear };
}

function safeEval(fn: (x: number) => number, x: number): number {
  try {
    return fn(x);
  } catch {
    return NaN;
  }
}

function addUniqueRoot(roots: number[], root: number): void {
  if (!Number.isFinite(root)) return;
  if (roots.some((r) => Math.abs(r - root) < 1e-6)) return;
  roots.push(root);
}

/** Approximate visible intersections of two functions by sign changes and bisection. */
export function findIntersections(fnA: (x: number) => number, fnB: (x: number) => number, view: GraphView): { x: number; y: number }[] {
  const result: { x: number; y: number }[] = [];
  const steps = 1000;
  let prevX = view.xMin;
  let prevDiff = safeEval(fnA, prevX) - safeEval(fnB, prevX);
  for (let i = 1; i <= steps; i++) {
    const x = view.xMin + ((view.xMax - view.xMin) * i) / steps;
    const diff = safeEval(fnA, x) - safeEval(fnB, x);
    if (Number.isFinite(prevDiff) && Number.isFinite(diff)) {
      if (Math.abs(diff) < 1e-9) {
        addIntersection(result, fnA, fnB, x, view);
      } else if (prevDiff * diff < 0) {
        let lo = prevX;
        let hi = x;
        let flo = prevDiff;
        for (let k = 0; k < 50; k++) {
          const mid = (lo + hi) / 2;
          const fm = safeEval(fnA, mid) - safeEval(fnB, mid);
          if (!Number.isFinite(fm)) break;
          if (flo * fm <= 0) hi = mid;
          else {
            lo = mid;
            flo = fm;
          }
        }
        addIntersection(result, fnA, fnB, (lo + hi) / 2, view);
      }
    }
    prevX = x;
    prevDiff = diff;
  }
  return result;
}

function addIntersection(result: { x: number; y: number }[], fnA: (x: number) => number, fnB: (x: number) => number, x: number, view: GraphView): void {
  const yA = safeEval(fnA, x);
  const yB = safeEval(fnB, x);
  if (!Number.isFinite(yA) || !Number.isFinite(yB)) return;
  if (yA < view.yMin || yA > view.yMax) return;
  if (result.some((p) => Math.abs(p.x - x) < 1e-5)) return;
  result.push({ x, y: (yA + yB) / 2 });
}

export interface InequalityInfo {
  operator: '<' | '<=' | '>' | '>=';
  fn: (x: number) => number;
  expression: string;
  strict: boolean;
}

/** Parse "y >= 2x + 1" style inequalities. */
export function parseInequality(input: string, constants: Record<string, number> = {}): InequalityInfo {
  const match = input.trim().match(/^y\s*(<=|>=|<|>)\s*(.+)$/i);
  if (!match) {
    throw new Error('ناحیه نامساوی را به شکل y > x^2 - 1 یا y <= 2x + 1 بنویسید.');
  }
  const operator = match[1] as InequalityInfo['operator'];
  const expression = match[2].trim();
  const fn = compileFunction(expression, constants).evaluate;
  return { operator, fn, expression, strict: operator === '<' || operator === '>' };
}

/** SVG path of the shaded half-plane inside the plot rectangle. */
export function buildInequalityArea(info: InequalityInfo, view: GraphView, mapper: Mapper): string {
  const samples = 160;
  const curve: { x: number; py: number }[] = [];
  for (let i = 0; i <= samples; i++) {
    const x = view.xMin + ((view.xMax - view.xMin) * i) / samples;
    const y = safeEval(info.fn, x);
    if (!Number.isFinite(y)) continue;
    curve.push({ x: mapper.xToPx(x), py: mapper.yToPx(y) });
  }
  if (curve.length < 2) return '';
  const left = mapper.margin.left;
  const right = mapper.margin.left + mapper.plotWidth;
  const top = mapper.margin.top;
  const bottom = mapper.margin.top + mapper.plotHeight;
  const clampY = (py: number) => Math.max(top, Math.min(bottom, py));
  const first = curve[0];
  const last = curve[curve.length - 1];
  const baseParts = curve.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${clampY(p.py).toFixed(2)}`).join(' ');
  // Above: close through the top corners. Below: close through the bottom corners.
  const closeY = info.operator === '>' || info.operator === '>=' ? top : bottom;
  return `${baseParts} L${right.toFixed(2)},${closeY} L${left.toFixed(2)},${closeY} Z`;
}

/** Simple check that an inequality's boundary passes through (x, y). */
export function boundaryMatches(info: InequalityInfo, x: number, y: number, tolerance = 1e-8): boolean {
  const fy = safeEval(info.fn, x);
  return Number.isFinite(fy) && Math.abs(fy - y) <= tolerance * Math.max(1, Math.abs(y));
}

export { math };
