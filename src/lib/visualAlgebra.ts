import * as math from 'mathjs';
import type { MathNode } from 'mathjs';
import { expressionToTex, parseMath } from './coreMath';
import { coeffText, equationToTex, nodeToPoly, polyToString, solveEquation, splitEquation, variablesInNode } from './algebra';

export type Poly = number[];

const EPS = 1e-9;

/** Remove floating point noise and tiny coefficients from a polynomial. */
export function cleanPoly(poly: Poly): Poly {
  const out = poly.map((v) => (Math.abs(v) < 1e-10 ? 0 : Number(v.toPrecision(12))));
  while (out.length > 1 && Math.abs(out[out.length - 1]) < 1e-12) out.pop();
  return out;
}

export function polyValue(poly: Poly, x: number): number {
  let sum = 0;
  for (let i = poly.length - 1; i >= 0; i--) sum = sum * x + (poly[i] ?? 0);
  return sum;
}

/** Counts of x², x and unit tiles needed for a polynomial (negative = opposite colour). */
export function polyTiles(poly: Poly): { x2: number; x: number; unit: number } {
  const p = cleanPoly(poly);
  return { x2: p[2] ?? 0, x: p[1] ?? 0, unit: p[0] ?? 0 };
}

export function isIntegerTiles(poly: Poly): boolean {
  return cleanPoly(poly).every((v) => Math.abs(v - Math.round(v)) < 1e-9);
}

export interface GroupSpec {
  factor: number;
  inner: Poly;
}

export interface BalanceStep {
  title: string;
  note: string;
  kind: string;
  left: Poly;
  right: Poly;
  equation: string;
  tex: string;
  highlight: 'distribute' | 'constants' | 'variables' | 'divide' | 'answer' | null;
}

export interface BalanceSolution {
  original: string;
  variable: string;
  mode: 'linear' | 'quadratic' | 'identity' | 'contradiction';
  degree: number;
  steps: BalanceStep[];
  answer: string;
  answerTex: string;
  roots: number[];
  /** When the left side starts as factor × (inner), the first step shows it as groups. */
  groupedLeft: GroupSpec | null;
  groupedRight: GroupSpec | null;
  /** Substitution check of the (single) answer in the original equation. */
  check: { value: number; leftValue: number; rightValue: number } | null;
}

function step(
  title: string, note: string, left: Poly, right: Poly,
  highlight: BalanceStep['highlight'], variable: string, equationOverride?: string
): BalanceStep {
  const equation = equationOverride ?? `${polyToString(cleanPoly(left), variable)} = ${polyToString(cleanPoly(right), variable)}`;
  return { title, note, kind: highlight ?? 'step', left: cleanPoly(left), right: cleanPoly(right), equation, tex: equationToTex(equation), highlight };
}

function detectGroup(raw: string, poly: Poly): GroupSpec | null {
  // Match forms such as "2(x + 3)" or "2*(x+3)".
  const match = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*\*?\s*\(([^()]+)\)\s*$/);
  if (!match) return null;
  const factor = Number(match[1]);
  if (!Number.isFinite(factor) || factor === 0) return null;
  try {
    const innerPoly = nodeToPoly(parseMath(match[2]), 'x', 2);
    if (!innerPoly) return null;
    if (innerPoly.length - 1 > 1) return null;
    const product = innerPoly.map((v) => v * factor);
    const target = cleanPoly(poly);
    const check = [...product];
    while (check.length < target.length) check.push(0);
    if (check.length !== target.length || check.some((v, i) => Math.abs(v - target[i]) > 1e-9)) return null;
    return { factor, inner: cleanPoly(innerPoly) };
  } catch {
    return null;
  }
}

/**
 * Build a visual, balance-scale solution for an equation.
 * Linear equations get concrete steps (distribute, remove constants, remove variables, divide, check);
 * quadratic equations reuse the step-by-step symbolic solver and are shown in standard form.
 */
export function buildBalanceSolution(input: string): BalanceSolution {
  const [rawLeft, rawRight] = splitEquation(input);
  const nodeL = parseMath(rawLeft);
  const nodeR = parseMath(rawRight);
  const vars = [...new Set([...variablesInNode(nodeL), ...variablesInNode(nodeR)])];
  if (vars.length > 1) throw new Error('آزمایشگاه جبر بصری فقط معادله‌های یک‌متغیره (مثل معادله‌های بر حسب x) را نمایش می‌دهد.');
  const variable = vars[0] ?? 'x';
  const polyL = nodeToPoly(nodeL, variable, 2);
  const polyR = nodeToPoly(nodeR, variable, 2);
  if (!polyL || !polyR) throw new Error('این معادله چندجمله‌ای درجه یک یا دو نیست. عبارت‌هایی مانند کسر دارای x در مخرج یا رادیکال را ساده کنید.');

  const L = cleanPoly(polyL);
  const R = cleanPoly(polyR);
  const diff = cleanPoly(L.map((v, i) => v - (R[i] ?? 0)));
  const degree = diff.length - 1;
  const hasParens = /(?:\d|\)|[A-Za-z])\s*\(/.test(rawLeft) || /(?:\d|\)|[A-Za-z])\s*\(/.test(rawRight);
  const groupedLeft = hasParens ? detectGroup(rawLeft, L) : null;
  const groupedRight = hasParens ? detectGroup(rawRight, R) : null;

  if (degree === 2) {
    const symbolic = solveEquation(input);
    const steps: BalanceStep[] = [];
    if (groupedLeft || groupedRight) {
      steps.push(step(
        'خاصیت توزیع‌پذیری',
        'ضریب بیرون پرانتز در هر جمله داخل پرانتز ضرب می‌شود.',
        L, R, 'distribute', variable, `${rawLeft} = ${rawRight}`
      ));
    }
    const standardLeft = diff;
    const standardRight: Poly = [0];
    steps.push({
      title: 'شکل استاندارد', note: 'همه جمله‌ها را به یک طرف می‌بریم تا معادله به شکل a x² + b x + c = 0 درآید.',
      kind: 'standard', left: standardLeft, right: standardRight,
      equation: `${polyToString(standardLeft, variable)} = 0`,
      tex: equationToTex(`${polyToString(standardLeft, variable)} = 0`), highlight: null
    });
    for (const s of symbolic.steps) {
      if (s.kind === 'original' || s.kind === 'standard') continue;
      steps.push({
        title: s.title, note: s.note, kind: s.kind, left: standardLeft, right: standardRight,
        equation: s.equation || `${polyToString(standardLeft, variable)} = 0`, tex: s.tex,
        highlight: s.kind === 'answer' ? 'answer' : null
      });
    }
    if (steps.length === 1) {
      steps.push({
        title: 'جواب معادله', note: symbolic.steps[symbolic.steps.length - 1]?.note ?? '', kind: 'answer',
        left: standardLeft, right: standardRight, equation: symbolic.answer, tex: symbolic.answerTex, highlight: 'answer'
      });
    }
    return {
      original: `${rawLeft} = ${rawRight}`, variable, mode: symbolic.kind === 'quadratic' ? 'quadratic' : 'linear', degree,
      steps, answer: symbolic.answer, answerTex: symbolic.answerTex, roots: symbolic.roots,
      groupedLeft, groupedRight, check: null
    };
  }

  // ----- Linear equations (degree 0 or 1) -----
  let aL = L[1] ?? 0;
  let bL = L[0] ?? 0;
  let aR = R[1] ?? 0;
  let bR = R[0] ?? 0;

  if (groupedLeft || groupedRight) {
    // Step 0 keeps the original grouped form for the tile animation.
    const steps: BalanceStep[] = [step(
      'خاصیت توزیع‌پذیری',
      groupedLeft
        ? `عدد ${coeffText(groupedLeft.factor)} را در هر جمله داخل پرانتز ضرب می‌کنیم؛ یعنی ${coeffText(groupedLeft.factor)} پرانتز از تکرار می‌شود.`
        : 'ضریب بیرون پرانتز را در هر جمله داخل پرانتز ضرب می‌کنیم.',
      L, R, 'distribute', variable, `${rawLeft} = ${rawRight}`
    )];
    return finishLinear(input, rawLeft, rawRight, variable, steps, L, R, groupedLeft, groupedRight);
  }

  const steps: BalanceStep[] = [];
  const first = step('معادله اصلی', 'دو طرف معادله را همان‌طور که هست روی ترازو می‌گذاریم؛ ترازو در تعادل است.', L, R, null, variable);
  steps.push(first);

  if (Math.abs(aL - aR) < EPS) {
    if (Math.abs(bL - bR) < EPS) {
      steps.push({
        title: 'جواب معادله', note: 'دو طرف همیشه با هم برابرند؛ پس هر عدد حقیقی جواب معادله است.', kind: 'answer',
        left: [0], right: [0], equation: '0 = 0', tex: equationToTex('0 = 0'), highlight: 'answer'
      });
      return {
        original: `${rawLeft} = ${rawRight}`, variable, mode: 'identity', degree, steps,
        answer: 'هر عدد حقیقی جواب معادله است.', answerTex: '\\text{هر عدد حقیقی جواب است}', roots: [],
        groupedLeft: null, groupedRight: null, check: null
      };
    }
    steps.push({
      title: 'جواب معادله', note: 'جمله‌های متغیر از دو طرف حذف می‌شوند و عددهای دو طرف برابر نیستند؛ پس معادله جواب ندارد.', kind: 'answer',
      left: [0], right: [bR - bL], equation: `${polyToString([0, 0], variable)} = ${polyToString([bR - bL], variable)}`,
      tex: equationToTex(`0 = ${coeffText(bR - bL)}`), highlight: 'answer'
    });
    return {
      original: `${rawLeft} = ${rawRight}`, variable, mode: 'contradiction', degree, steps,
      answer: 'معادله جواب ندارد.', answerTex: '\\text{معادله جواب ندارد}', roots: [],
      groupedLeft: null, groupedRight: null, check: null
    };
  }

  return finishLinear(input, rawLeft, rawRight, variable, steps, L, R, null, null);
}

function finishLinear(
  input: string, rawLeft: string, rawRight: string, variable: string,
  steps: BalanceStep[], L: Poly, R: Poly, groupedLeft: GroupSpec | null, groupedRight: GroupSpec | null
): BalanceSolution {
  let aL = L[1] ?? 0;
  let bL = L[0] ?? 0;
  let aR = R[1] ?? 0;
  let bR = R[0] ?? 0;
  const degree = cleanPoly(L.map((v, i) => v - (R[i] ?? 0))).length - 1;

  if (Math.abs(aL - aR) < EPS) {
    if (Math.abs(bL - bR) < EPS) {
      steps.push({
        title: 'جواب معادله', note: 'دو طرف همیشه با هم برابرند؛ پس هر عدد حقیقی جواب معادله است.', kind: 'answer',
        left: [0], right: [0], equation: '0 = 0', tex: equationToTex('0 = 0'), highlight: 'answer'
      });
      return {
        original: `${rawLeft} = ${rawRight}`, variable, mode: 'identity', degree, steps,
        answer: 'هر عدد حقیقی جواب معادله است.', answerTex: '\\text{هر عدد حقیقی جواب است}', roots: [],
        groupedLeft, groupedRight, check: null
      };
    }
    steps.push({
      title: 'مقایسه دو طرف', note: 'عددها با هم برابر نیستند؛ پس معادله جواب ندارد.', kind: 'answer',
      left: [0], right: [bR - bL], equation: `0 = ${coeffText(bR - bL)}`, tex: equationToTex(`0 = ${coeffText(bR - bL)}`), highlight: 'answer'
    });
    return {
      original: `${rawLeft} = ${rawRight}`, variable, mode: 'contradiction', degree, steps,
      answer: 'معادله جواب ندارد.', answerTex: '\\text{معادله جواب ندارد}', roots: [],
      groupedLeft, groupedRight, check: null
    };
  }

  // 1) Remove the constant from the left side (or wherever it is).
  if (Math.abs(bL) > EPS) {
    const newBR = bR - bL;
    const note = bL > 0
      ? `عدد ${coeffText(bL)} را از هر دو کفه ترازو کم می‌کنیم تا در طرف چپ فقط جمله متغیر بماند.`
      : `عدد ${coeffText(Math.abs(bL))} را به هر دو کفه ترازو اضافه می‌کنیم تا در طرف چپ فقط جمله متغیر بماند.`;
    steps.push(step('حذف عدد ثابت', note, [0, aL], [newBR, aR], 'constants', variable));
    bL = 0;
    bR = newBR;
  }

  // 2) Remove the variable term from the right side.
  if (Math.abs(aR) > EPS) {
    const netA = aL - aR;
    const note = aR > 0
      ? `${coeffText(aR)}${variable} را از هر دو طرف کم می‌کنیم تا متغیر فقط در یک طرف بماند.`
      : `${coeffText(Math.abs(aR))}${variable} را به هر دو طرف اضافه می‌کنیم تا متغیر فقط در یک طرف بماند.`;
    steps.push(step('حذف متغیر از یک طرف', note, [bL, netA], [bR, 0], 'variables', variable));
    aR = 0;
    aL = netA;
  }

  if (Math.abs(aL) < EPS) {
    steps.push({
      title: 'جواب معادله', note: 'ضریب متغیر صفر شد و دو طرف برابر نیستند؛ پس معادله جواب ندارد.', kind: 'answer',
      left: [0], right: [bR], equation: `0 = ${coeffText(bR)}`, tex: equationToTex(`0 = ${coeffText(bR)}`), highlight: 'answer'
    });
    return {
      original: `${rawLeft} = ${rawRight}`, variable, mode: 'contradiction', degree, steps,
      answer: 'معادله جواب ندارد.', answerTex: '\\text{معادله جواب ندارد}', roots: [],
      groupedLeft, groupedRight, check: null
    };
  }

  const root = bR / aL;
  // 3) Divide both sides by the coefficient of the variable.
  if (Math.abs(aL - 1) > EPS) {
    const note = Math.abs(aL + 1) < EPS
      ? 'دو طرف را در ۱− ضرب می‌کنیم (بر ۱− تقسیم می‌کنیم).'
      : `دو طرف را بر ${coeffText(aL)} تقسیم می‌کنیم تا ضریب ${variable} برابر ۱ شود.`;
    steps.push(step('تقسیم دو طرف بر ضریب متغیر', note, [0, 1], [root], 'divide', variable));
  }

  // 4) Final answer with a substitution check.
  const leftValue = evaluateSafe(rawLeft, variable, root);
  const rightValue = evaluateSafe(rawRight, variable, root);
  const checkNote = leftValue !== null && rightValue !== null
    ? `با جای‌گذاری ${variable} = ${coeffText(root)}: طرف چپ = ${coeffText(leftValue)} و طرف راست = ${coeffText(rightValue)}؛ دو طرف برابرند.`
    : 'با جای‌گذاری جواب در معادله اصلی می‌توان درستی آن را بررسی کرد.';
  steps.push({
    title: 'جواب معادله', note: checkNote, kind: 'answer',
    left: [0, 1], right: [root], equation: `${variable} = ${coeffText(root)}`,
    tex: equationToTex(`${variable} = ${coeffText(root)}`), highlight: 'answer'
  });

  return {
    original: `${rawLeft} = ${rawRight}`, variable, mode: 'linear', degree, steps,
    answer: `${variable} = ${coeffText(root)}`, answerTex: equationToTex(`${variable} = ${coeffText(root)}`),
    roots: [root], groupedLeft, groupedRight,
    check: leftValue !== null && rightValue !== null ? { value: root, leftValue, rightValue } : null
  };
}

function evaluateSafe(expr: string, variable: string, value: number): number | null {
  try {
    const result = Number(math.evaluate(parseMath(expr).toString(), { [variable]: value }));
    return Number.isFinite(result) ? Number(result.toPrecision(12)) : null;
  } catch {
    return null;
  }
}

export interface AreaProduct {
  p: number;
  a: number;
  q: number;
  b: number;
}

export interface ExpressionAnalysis {
  input: string;
  variable: string;
  poly: Poly | null;
  degree: number | null;
  simplified: string;
  expandedTex: string;
  product: AreaProduct | null;
  values: { x: number; value: number }[];
  tilesPossible: boolean;
}

function nodeLinear(node: MathNode, variable: string): [number, number] | null {
  let current = node;
  while (current.type === 'ParenthesisNode') current = (current as unknown as { content: MathNode }).content;
  const poly = nodeToPoly(current, variable, 1);
  if (!poly) return null;
  return [poly[1] ?? 0, poly[0] ?? 0];
}

function detectAreaProduct(node: MathNode, variable: string): AreaProduct | null {
  let current = node;
  while (current.type === 'ParenthesisNode') current = (current as unknown as { content: MathNode }).content;
  if (current.type !== 'OperatorNode') return null;
  const op = current as unknown as { op: string; args: MathNode[] };
  if (op.op !== '*' || op.args.length !== 2) return null;
  const left = nodeLinear(op.args[0], variable);
  const right = nodeLinear(op.args[1], variable);
  if (!left || !right) return null;
  if (Math.abs(left[0]) < EPS || Math.abs(right[0]) < EPS) return null;
  return { p: left[0], a: left[1], q: right[0], b: right[1] };
}

/** Analyse an expression for the algebra-tile and area-model laboratory. */
export function analyzeExpression(input: string): ExpressionAnalysis {
  const node = parseMath(input);
  const vars = variablesInNode(node);
  if (vars.length > 1) throw new Error('آزمایشگاه کاشی‌های جبری فقط عبارت‌های یک‌متغیره (مثل x) را نمایش می‌دهد.');
  const variable = vars[0] ?? 'x';
  const polyRaw = nodeToPoly(node, variable, 2);
  const poly = polyRaw ? cleanPoly(polyRaw) : null;
  let simplified = node.toString();
  try {
    simplified = math.simplify(node).toString();
  } catch {
    // Keep the plain string form when mathjs cannot simplify it.
  }
  const product = detectAreaProduct(node, variable);
  const values: { x: number; value: number }[] = [];
  for (const x of [0, 1, 2, 3]) {
    try {
      const value = Number(math.evaluate(node.toString(), { [variable]: x }));
      if (Number.isFinite(value)) values.push({ x, value: Number(value.toPrecision(12)) });
    } catch {
      // Non-numeric evaluation (for example a free variable) is skipped.
    }
  }
  let expandedTex = '';
  try {
    expandedTex = expressionToTex(simplified);
  } catch {
    expandedTex = '';
  }
  return {
    input, variable, poly, degree: poly ? poly.length - 1 : null,
    simplified, expandedTex, product, values,
    tilesPossible: Boolean(poly && poly.length - 1 <= 2 && isIntegerTiles(poly))
  };
}
