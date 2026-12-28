/**
 * Offline handwriting recognizer for simple mathematical symbols and digits.
 * It uses a template matcher (resampling + centroid/scale normalization + point distance).
 * It is intentionally limited to single-stroke symbols (plus a few two-stroke rules)
 * and states its uncertainty through a confidence value. Results are always editable.
 */

export interface Stroke {
  x: number;
  y: number;
}

type Pt = { x: number; y: number };

const NUM_POINTS = 32;

function resample(points: Pt[], n: number): Pt[] {
  if (points.length === 0) return [];
  if (points.length === 1) return Array.from({ length: n }, () => ({ ...points[0] }));
  const pts = points.map((p) => ({ ...p }));
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  if (total < 1e-9) return Array.from({ length: n }, () => ({ ...pts[0] }));
  const interval = total / (n - 1);
  const out: Pt[] = [{ ...pts[0] }];
  let accum = 0;
  let i = 1;
  while (i < pts.length) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (accum + d >= interval) {
      const ratio = (interval - accum) / (d || 1);
      const next = { x: pts[i - 1].x + ratio * (pts[i].x - pts[i - 1].x), y: pts[i - 1].y + ratio * (pts[i].y - pts[i - 1].y) };
      out.push(next);
      pts.splice(i, 0, next);
      accum = 0;
    } else {
      accum += d;
    }
    i++;
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out.slice(0, n);
}

function normalize(points: Pt[]): Pt[] {
  const pts = points.map((p) => ({ ...p }));
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const size = Math.max(maxX - minX, maxY - minY) || 1;
  return pts.map((p) => ({ x: (p.x - cx) / size, y: (p.y - cy) / size }));
}

function strokeDistance(stroke: Pt[], template: Pt[]): number {
  let direct = 0;
  let reversed = 0;
  for (let i = 0; i < stroke.length; i++) {
    const j = stroke.length - 1 - i;
    direct += Math.hypot(stroke[i].x - template[i].x, stroke[i].y - template[i].y);
    reversed += Math.hypot(stroke[j].x - template[i].x, stroke[j].y - template[i].y);
  }
  return Math.min(direct, reversed) / stroke.length;
}

/** Prepare strokes into a fixed-length normalized form. */
export function prepareStroke(stroke: Stroke[]): Pt[] {
  return normalize(resample(stroke, NUM_POINTS));
}

function line(a: Pt, b: Pt, steps = 6): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) pts.push({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps });
  return pts;
}

function arc(cx: number, cy: number, rx: number, ry: number, fromDeg: number, toDeg: number, steps = 20): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  }
  return pts;
}

interface RawTemplate { label: string; strokes: Pt[][] }

function buildTemplates(): RawTemplate[] {
  const t: RawTemplate[] = [];
  const single = (label: string, pts: Pt[]) => t.push({ label, strokes: [pts] });

  // Digits (English shapes). y grows downwards, matching canvas coordinates.
  single('0', arc(50, 50, 28, 42, 0, 360, 36));
  single('0', arc(50, 50, 30, 44, -90, 270, 36));
  single('1', line({ x: 55, y: 8 }, { x: 55, y: 92 }));
  single('1', line({ x: 40, y: 22 }, { x: 55, y: 8 }).concat(line({ x: 55, y: 8 }, { x: 55, y: 92 })));
  single('2', arc(50, 32, 26, 26, 190, 420, 18).concat(line({ x: 24, y: 55 }, { x: 78, y: 92 })));
  single('2', arc(50, 30, 25, 24, 200, 390, 14).concat(line({ x: 72, y: 46 }, { x: 26, y: 92 })));
  single('3', arc(50, 28, 24, 22, 220, 450, 14).concat(arc(50, 70, 28, 24, 270, 520, 14)));
  single('3', arc(48, 27, 25, 22, 200, 90, 14).concat(arc(48, 71, 27, 24, -90, 160, 14)));
  single('4', [...line({ x: 60, y: 8 }, { x: 22, y: 66 }), ...line({ x: 22, y: 66 }, { x: 82, y: 66 }), ...line({ x: 62, y: 38 }, { x: 62, y: 94 })]);
  single('4', line({ x: 60, y: 8 }, { x: 60, y: 94 }).concat(line({ x: 60, y: 8 }, { x: 20, y: 65 }), line({ x: 20, y: 65 }, { x: 84, y: 65 })));
  single('5', [...line({ x: 76, y: 10 }, { x: 34, y: 10 }), ...line({ x: 34, y: 10 }, { x: 30, y: 46 }), ...arc(50, 66, 28, 26, 215, 500, 18)]);
  single('5', line({ x: 76, y: 12 }, { x: 34, y: 12 }).concat(line({ x: 34, y: 12 }, { x: 32, y: 44 }), arc(52, 66, 26, 24, -150, 150, 18)));
  single('6', arc(62, 50, 34, 42, -80, -270, 16).concat(arc(52, 66, 24, 24, 0, 360, 24)));
  single('6', arc(58, 52, 32, 40, -70, -260, 14).concat(arc(54, 68, 23, 22, 180, 540, 24)));
  single('7', line({ x: 22, y: 12 }, { x: 80, y: 12 }).concat(line({ x: 80, y: 12 }, { x: 44, y: 94 })));
  single('7', line({ x: 20, y: 14 }, { x: 82, y: 14 }).concat(line({ x: 82, y: 14 }, { x: 48, y: 94 })));
  single('8', arc(50, 30, 22, 21, 0, 360, 24).concat(arc(50, 70, 27, 24, 0, 360, 26)));
  single('8', arc(50, 70, 27, 24, 0, 360, 22).concat(arc(50, 30, 22, 21, 0, 360, 20)));
  single('9', arc(50, 34, 24, 24, 0, 360, 24).concat(line({ x: 74, y: 34 }, { x: 70, y: 92 })));
  single('9', arc(48, 32, 23, 22, 0, 360, 22).concat(line({ x: 72, y: 34 }, { x: 62, y: 94 })));

  // Operators and common letters.
  single('+', [...line({ x: 50, y: 16 }, { x: 50, y: 84 }), ...line({ x: 16, y: 50 }, { x: 84, y: 50 })]);
  single('-', line({ x: 18, y: 50 }, { x: 82, y: 50 }));
  single('^', [...line({ x: 24, y: 70 }, { x: 50, y: 26 }), ...line({ x: 50, y: 26 }, { x: 76, y: 70 })]);
  single('/', line({ x: 74, y: 10 }, { x: 26, y: 90 }));
  single('(', arc(70, 50, 34, 44, 125, 235, 20));
  single(')', arc(30, 50, 34, 44, -55, 55, 20));
  single('x', [...line({ x: 24, y: 24 }, { x: 76, y: 78 }), ...line({ x: 76, y: 24 }, { x: 24, y: 78 })]);
  single('x', line({ x: 24, y: 24 }, { x: 76, y: 78 }));
  single('y', line({ x: 26, y: 22 }, { x: 52, y: 62 }).concat(line({ x: 78, y: 22 }, { x: 40, y: 94 })));
  single('.', [{ x: 50, y: 50 }, { x: 50, y: 52 }, { x: 52, y: 52 }]);
  single('=', [...line({ x: 18, y: 38 }, { x: 82, y: 38 }), ...line({ x: 18, y: 64 }, { x: 82, y: 64 })]);
  single('√', [...line({ x: 14, y: 56 }, { x: 28, y: 52 }), ...line({ x: 28, y: 52 }, { x: 42, y: 86 }), ...line({ x: 42, y: 86 }, { x: 64, y: 14 }), ...line({ x: 64, y: 14 }, { x: 90, y: 14 })]);
  return t;
}

const TEMPLATES = buildTemplates().map((tpl) => ({ label: tpl.label, strokes: tpl.strokes.map((s) => prepareStroke(s)) }));

interface Bounds { minX: number; maxX: number; minY: number; maxY: number }

function boundsOf(points: Stroke[]): Bounds {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

export interface RecognizedSymbol {
  label: string;
  confidence: number;
  x: number;
}

export interface RecognitionResult {
  text: string;
  symbols: RecognizedSymbol[];
}

function isHorizontal(stroke: Stroke[]): boolean {
  const b = boundsOf(stroke);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  return w > 0 && h / w < 0.5;
}

function isVertical(stroke: Stroke[]): boolean {
  const b = boundsOf(stroke);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  return h > 0 && w / h < 0.5;
}

/** Mean distance of a group of strokes to a single-stroke template. */
function matchTemplate(group: Stroke[][], template: Pt[]): { distance: number; used: number } {
  let best = Infinity;
  let used = 0;
  group.forEach((stroke, index) => {
    const prepared = prepareStroke(stroke);
    const d = strokeDistance(prepared, template);
    if (d < best) { best = d; used = index; }
  });
  return { distance: best, used };
}

function classifyGroup(group: Stroke[][]): { label: string; confidence: number } {
  // Two-stroke symbols: "=", "+", "x" and "4".
  if (group.length === 2) {
    const [a, b] = group;
    if (isHorizontal(a) && isHorizontal(b) && premultipliedAreaOk(a, b)) return { label: '=', confidence: 0.92 };
    if (isVertical(a) && isHorizontal(b)) return { label: '+', confidence: 0.88 };
    if (isVertical(b) && isHorizontal(a)) return { label: '+', confidence: 0.88 };
    if (!isHorizontal(a) && !isHorizontal(b) && !isVertical(a) && !isVertical(b)) return { label: 'x', confidence: 0.8 };
  }
  let best: { label: string; distance: number } = { label: '?', distance: Infinity };
  const candidates: { label: string; distance: number; strokeIndex: number }[] = [];
  for (const template of TEMPLATES) {
    const { distance, used } = matchTemplate(group, template.strokes[0]);
    candidates.push({ label: template.label, distance, strokeIndex: used });
  }
  candidates.sort((x, y) => x.distance - y.distance);
  // For multi-stroke groups such as a hand-written "4" (diagonal, horizontal, vertical)
  // or a Persian "۴", check whether one stroke is a clear horizontal bar with a slanted stroke.
  if (group.length >= 2) {
    const horizontalIndex = group.findIndex(isHorizontal);
    const verticalIndex = group.findIndex(isVertical);
    if (horizontalIndex >= 0 && verticalIndex >= 0 && candidates[0].label !== '=') {
      return { label: '4', confidence: 0.7 };
    }
  }
  if (candidates.length) {
    best = { label: candidates[0].label, distance: candidates[0].distance };
  }
  if (!best.label || best.distance > 0.42) {
    // Fall back to the closest candidate but with low confidence.
    if (best.distance > 0.62 || !candidates.length) return { label: '?', confidence: 0 };
    return { label: best.label, confidence: Math.max(0.2, 1 - best.distance / 0.62) };
  }
  return { label: best.label, confidence: Math.max(0.2, 1 - best.distance / 0.62) };
}

/** Two horizontal strokes stacked vertically with a clear gap form "=". */
function premultipliedAreaOk(a: Stroke[], b: Stroke[]): boolean {
  const ba = boundsOf(a);
  const bb = boundsOf(b);
  const gap = Math.max(bb.minY - ba.maxY, ba.minY - bb.maxY);
  const minH = Math.min(ba.maxY - ba.minY, bb.maxY - bb.minY);
  return gap > minH * 0.6;
}

/** Group strokes that overlap horizontally into symbols, ordered from left to right. */
export function groupStrokes(strokes: Stroke[][]): Stroke[][][] {
  const entries = strokes
    .filter((s) => s.length > 0)
    .map((s) => ({ s, b: boundsOf(s) }))
    .sort((p, q) => (p.b.minX + p.b.maxX) / 2 - (q.b.minX + q.b.maxX) / 2 || p.b.minY - q.b.minY);
  const groups: { strokes: Stroke[][]; minX: number; maxX: number }[] = [];
  for (const entry of entries) {
    const width = Math.max(1, entry.b.maxX - entry.b.minX);
    let target: { strokes: Stroke[][]; minX: number; maxX: number } | null = null;
    for (const g of groups) {
      const overlap = Math.min(g.maxX, entry.b.maxX) - Math.max(g.minX, entry.b.minX);
      const narrowest = Math.min(width, Math.max(1, g.maxX - g.minX));
      // A zero-width vertical stroke inside a horizontal bar belongs to the same symbol.
      if (overlap >= 0 && (narrowest < 6 || overlap > narrowest * 0.45)) { target = g; break; }
    }
    if (target) {
      target.strokes.push(entry.s);
      target.minX = Math.min(target.minX, entry.b.minX);
      target.maxX = Math.max(target.maxX, entry.b.maxX);
    } else {
      groups.push({ strokes: [entry.s], minX: entry.b.minX, maxX: entry.b.maxX });
    }
  }
  return groups.map((g) => g.strokes);
}

/** Recognize a handwritten expression from a list of strokes (each stroke = list of points). */
export function recognizeStrokes(strokes: Stroke[][]): RecognitionResult {
  const groups = groupStrokes(strokes);
  const symbols: RecognizedSymbol[] = groups.map((group) => {
    const result = classifyGroup(group);
    const b = boundsOf(group.flat());
    return { label: result.label, confidence: result.confidence, x: (b.minX + b.maxX) / 2 };
  });
  const text = symbols.map((s) => s.label).join('');
  return { text, symbols };
}

/** Convert English digits in a string to Persian digits when requested. */
export function numeralsToPersian(text: string): string {
  return text.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}
