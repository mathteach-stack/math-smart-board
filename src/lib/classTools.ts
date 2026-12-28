/**
 * Pure helpers behind the classroom toolbox: fractions, number line, hundreds chart,
 * probability, clock, geoboard and patterns. No DOM access, so every function is unit-testable.
 */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Persian digits for Persian sentences and clock readings. */
export function fa(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export interface FractionInfo {
  part: number;
  total: number;
  simplified: [number, number];
  decimal: number;
  percent: number;
  isWhole: boolean;
}

/** Fraction information for k coloured parts out of n equal parts. */
export function fractionInfo(part: number, total: number): FractionInfo {
  const n = Math.max(1, Math.round(total));
  const k = Math.max(0, Math.min(n, Math.round(part)));
  const g = gcd(k, n);
  return {
    part: k,
    total: n,
    simplified: [k / g, n / g],
    decimal: k / n,
    percent: (k / n) * 100,
    isWhole: k === n
  };
}

/** Round a step to a friendly value (1, 2, 5 times a power of ten) near the target. */
export function niceStep(target: number): number {
  const value = Math.abs(target);
  if (!Number.isFinite(value) || value === 0) return 1;
  const power = Math.pow(10, Math.floor(Math.log10(value)));
  const scaled = value / power;
  const factor = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  const step = factor * power;
  return step >= 1 ? step : Number(step.toFixed(3));
}

export interface NumberLineTicks {
  ticks: number[];
  step: number;
}

/** Evenly spaced tick values from start to end (inclusive) with a friendly step. */
export function numberLineTicks(start: number, end: number, maxTicks = 12): NumberLineTicks {
  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  const span = hi - lo;
  if (span <= 0) return { ticks: [lo], step: 1 };
  const step = niceStep(span / Math.max(1, maxTicks));
  const ticks: number[] = [];
  const first = Math.ceil((lo - 1e-9) / step) * step;
  for (let v = first, guard = 0; v <= hi + 1e-9 && guard < 1000; v += step, guard++) {
    ticks.push(Number((Math.abs(v) < 1e-9 ? 0 : v).toFixed(6)));
  }
  return { ticks, step };
}

/** Landing points of repeated jumps: start, start + jump, start + 2·jump, … */
export function numberLineJumps(start: number, jump: number, count: number, end?: number): number[] {
  const size = Math.abs(jump) < 1e-9 ? 0 : jump;
  const limit = end ?? Infinity;
  const points = [start];
  for (let i = 1; i <= Math.max(0, Math.round(count)); i++) {
    const next = start + size * i;
    if (next > limit + 1e-9) break;
    points.push(Number(next.toFixed(6)));
  }
  return points;
}

/** Numbers from 1 to 100 that are multiples of `n`. */
export function hundredsHighlights(n: number): number[] {
  const m = Math.abs(Math.round(n));
  if (!m) return [];
  const list: number[] = [];
  for (let v = m; v <= 100; v += m) list.push(v);
  return list;
}

export type CoinSide = 'شیر' | 'خط';

/** Roll `count` dice with `sides` faces. `rng` is injectable for tests. */
export function rollDice(count: number, sides = 6, rng: () => number = Math.random): { values: number[]; sum: number } {
  const n = Math.max(1, Math.min(6, Math.round(count)));
  const faceCount = Math.max(2, Math.round(sides));
  const values: number[] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.min(0.999999, Math.max(0, rng()));
    values.push(Math.floor(r * faceCount) + 1);
  }
  return { values, sum: values.reduce((a, b) => a + b, 0) };
}

export function flipCoins(count: number, rng: () => number = Math.random): CoinSide[] {
  const n = Math.max(1, Math.min(6, Math.round(count)));
  const sides: CoinSide[] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.min(0.999999, Math.max(0, rng()));
    sides.push(r < 0.5 ? 'شیر' : 'خط');
  }
  return sides;
}

/** Pick a wheel slice index in [0, options.length). */
export function spinWheelSize(options: string[], rng: () => number = Math.random): number {
  if (!options.length) return -1;
  const r = Math.min(0.999999, Math.max(0, rng()));
  return Math.floor(r * options.length);
}

export function parseWheelOptions(text: string): string[] {
  return text.split(/\r?\n|،|,/).map((item) => item.trim()).filter(Boolean).slice(0, 12);
}

/** Normalize hour to 1..12 (12 stays 12, 0 becomes 12). */
export function hour12(hour: number): number {
  const h = Math.round(hour);
  return ((h % 12) + 12) % 12 === 0 ? 12 : ((h % 12) + 12) % 12;
}

/** Persian reading of an analogue clock time, e.g. «ساعت ۳ و ربع». */
export function clockText(hour: number, minute: number): string {
  const h = hour12(hour);
  const m = ((Math.round(minute) % 60) + 60) % 60;
  if (m === 0) return `ساعت ${fa(h)} تمام`;
  if (m === 15) return `ساعت ${fa(h)} و ربع`;
  if (m === 30) return `ساعت ${fa(h)} و نیم`;
  if (m === 45) return `ساعت ${fa(h)} و سه‌ربع`;
  return `ساعت ${fa(h)} و ${fa(m)} دقیقه`;
}

/** Hand angles in degrees, measured clockwise from 12 o'clock. */
export function clockAngles(hour: number, minute: number): { hour: number; minute: number } {
  const m = ((Math.round(minute) % 60) + 60) % 60;
  const h = ((Math.round(hour) % 12) + 12) % 12;
  return { minute: m * 6, hour: (h + m / 60) * 30 };
}

/** Add a number of minutes to a clock time and wrap around 24 hours. */
export function addMinutes(hour: number, minute: number, delta: number): { hour: number; minute: number } {
  const total = ((Math.round(hour) * 60 + Math.round(minute) + Math.round(delta)) % 1440 + 1440) % 1440;
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  return { hour: h24 % 12 === 0 ? 12 : h24 % 12, minute: m };
}

export interface GridPoint {
  x: number;
  y: number;
}

export interface GeoboardMeasure {
  closed: boolean;
  area: number;
  perimeter: number;
}

/** Area (shoelace formula) and perimeter of a polygon whose vertices sit on unit-grid nails. */
export function geoboardMeasure(points: GridPoint[], closed = true): GeoboardMeasure {
  if (!points.length) return { closed: false, area: 0, perimeter: 0 };
  let perimeter = 0;
  for (let i = 1; i < points.length; i++) {
    perimeter += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  const canClose = closed && points.length >= 3;
  if (canClose) {
    perimeter += Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y);
  }
  let area = 0;
  if (canClose) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      sum += a.x * b.y - b.x * a.y;
    }
    area = Math.abs(sum) / 2;
  }
  return { closed: canClose, area: Number(area.toFixed(4)), perimeter: Number(perimeter.toFixed(4)) };
}

export type PatternKind = 'arithmetic' | 'geometric';

export interface NumberPattern {
  kind: PatternKind;
  first: number;
  step: number;
  terms: number[];
  /** Persian sentence that describes the rule. */
  rule: string;
}

/** Build a number pattern. For geometric patterns `step` is the ratio (from -4 to 4, not 0 or 1). */
export function buildNumberPattern(kind: PatternKind, first: number, step: number, count: number): NumberPattern {
  const n = Math.max(2, Math.min(12, Math.round(count)));
  const terms: number[] = [];
  if (kind === 'geometric') {
    let ratio = Math.round(step);
    if (ratio === 0) ratio = 2;
    if (ratio === 1) ratio = 2;
    ratio = Math.max(-4, Math.min(4, ratio));
    let value = Math.round(first);
    for (let i = 0; i < n; i++) {
      terms.push(value);
      value *= ratio;
    }
    const word = ratio > 0
      ? `هر عدد ${fa(ratio)} برابر عدد قبلی است`
      : `هر عدد ${fa(Math.abs(ratio))} برابر عدد قبلی است و علامتش عوض می‌شود`;
    return { kind, first: Math.round(first), step: ratio, terms, rule: word };
  }
  const d = Math.round(step);
  for (let i = 0; i < n; i++) terms.push(Math.round(first) + d * i);
  const rule = d === 0 ? 'همه عددها برابرند' : d > 0 ? `هر بار ${fa(d)} تا اضافه می‌شود` : `هر بار ${fa(Math.abs(d))} تا کم می‌شود`;
  return { kind, first: Math.round(first), step: d, terms, rule };
}

/** Multiples shown in the multiplication row r × c (1-based). */
export function productCell(row: number, col: number): number {
  return row * col;
}
