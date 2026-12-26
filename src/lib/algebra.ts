import * as math from 'mathjs';
import type { MathNode } from 'mathjs';
import { expressionToTex, formatValue, mathErrorMessage, normalizeMath, parseMath, rationalString, valueToTex } from './coreMath';

export interface SolutionStep {
  title: string;
  note: string;
  tex: string;
  equation: string;
  kind: string;
}

export interface Solution {
  kind: 'linear' | 'quadratic' | 'identity' | 'contradiction';
  variable: string;
  original: string;
  steps: SolutionStep[];
  answer: string;
  answerTex: string;
  roots: number[];
  discriminant?: number;
}

type Poly = number[];

const CONSTANT_SYMBOLS = new Set(['pi', 'e', 'i', 'tau', 'phi', 'Infinity', 'NaN']);

function trimPoly(p: Poly): Poly {
  const out = [...p];
  while (out.length > 1 && Math.abs(out[out.length - 1]) < 1e-12) out.pop();
  return out;
}

function polyAdd(a: Poly, b: Poly): Poly {
  const out = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? 0) + (b[i] ?? 0));
  return trimPoly(out);
}

function polySub(a: Poly, b: Poly): Poly {
  const out = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? 0) - (b[i] ?? 0));
  return trimPoly(out);
}

function polyMul(a: Poly, b: Poly): Poly {
  const out = Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
  return trimPoly(out);
}

function polyScale(a: Poly, k: number): Poly {
  return trimPoly(a.map((v) => v * k));
}

/** Parse a node as a univariate polynomial with degree <= maxDegree. */
export function nodeToPoly(node: MathNode, variable: string, maxDegree = 2): Poly | null {
  switch (node.type) {
    case 'ConstantNode': {
      const v = Number((node as unknown as { value: unknown }).value);
      return Number.isFinite(v) ? [v] : null;
    }
    case 'SymbolNode': {
      const name = (node as unknown as { name: string }).name;
      if (name === variable) return [0, 1];
      if (name === 'pi') return [Math.PI];
      if (name === 'e') return [Math.E];
      return null;
    }
    case 'ParenthesisNode': {
      return nodeToPoly((node as unknown as { content: MathNode }).content, variable, maxDegree);
    }
    case 'OperatorNode': {
      const op = node as unknown as { op: string; fn: string; args: MathNode[] };
      if (op.args.length === 1) {
        const inner = nodeToPoly(op.args[0], variable, maxDegree);
        if (!inner) return null;
        if (op.fn === 'unaryMinus' || op.op === '-') return polyScale(inner, -1);
        if (op.fn === 'unaryPlus' || op.op === '+') return inner;
        return null;
      }
      if (op.args.length !== 2) return null;
      const left = nodeToPoly(op.args[0], variable, maxDegree);
      const right = nodeToPoly(op.args[1], variable, maxDegree);
      if (!left || !right) return null;
      let result: Poly | null = null;
      if (op.op === '+') result = polyAdd(left, right);
      else if (op.op === '-') result = polySub(left, right);
      else if (op.op === '*') result = polyMul(left, right);
      else if (op.op === '/') {
        if (right.length !== 1 || Math.abs(right[0]) < 1e-15) return null;
        result = polyScale(left, 1 / right[0]);
      } else if (op.op === '^') {
        if (right.length !== 1) return null;
        const power = right[0];
        if (!Number.isInteger(power) || power < 0 || power > maxDegree) return null;
        result = [1];
        for (let i = 0; i < power; i++) result = polyMul(result, left);
      }
      if (!result) return null;
      if (result.length - 1 > maxDegree) return null;
      return trimPoly(result);
    }
    default:
      return null;
  }
}

export function variablesInNode(node: MathNode): string[] {
  const names = new Set<string>();
  node.traverse((n: MathNode, path: string, parent: MathNode | null) => {
    if (n.type === 'SymbolNode') {
      // Function names such as sqrt and det are stored as SymbolNode children of FunctionNode.
      if (parent && parent.type === 'FunctionNode' && path === 'fn') return;
      const name = (n as unknown as { name: string }).name;
      if (!CONSTANT_SYMBOLS.has(name)) names.add(name);
    }
  });
  return [...names];
}

/** Long division of two coefficient arrays. Remainder is trimmed. */
function polyDivide(numerator: Poly, denominator: Poly): { quotient: Poly; remainder: Poly } | null {
  const num = trimPoly(numerator);
  const den = trimPoly(denominator);
  if (den.length === 1 && Math.abs(den[0]) < 1e-15) return null;
  if (num.length < den.length) return { quotient: [0], remainder: num };
  const rem = [...num];
  const quotient = Array<number>(num.length - den.length + 1).fill(0);
  const denLead = den[den.length - 1];
  for (let k = num.length - den.length; k >= 0; k--) {
    const coef = rem[den.length - 1 + k] / denLead;
    quotient[k] = coef;
    for (let j = 0; j < den.length; j++) rem[j + k] -= coef * den[j];
  }
  for (let i = 0; i < rem.length; i++) if (Math.abs(rem[i]) < 1e-9) rem[i] = 0;
  return { quotient: trimPoly(quotient), remainder: trimPoly(rem) };
}

/**
 * Cancel a common polynomial factor in a univariate fraction.
 * Example: (x^2 - 1)/(x - 1) -> x + 1. Returns null when cancellation does not apply.
 */
export function cancelPolynomialFraction(node: MathNode): string | null {
  let current: MathNode = node;
  while (current.type === 'ParenthesisNode') current = (current as unknown as { content: MathNode }).content;
  if (current.type !== 'OperatorNode') return null;
  const op = current as unknown as { op: string; args: MathNode[] };
  if (op.op !== '/' || op.args.length !== 2) return null;
  const vars = variablesInNode(current);
  if (vars.length !== 1) return null;
  const variable = vars[0];
  const numerator = nodeToPoly(op.args[0], variable, 8);
  const denominator = nodeToPoly(op.args[1], variable, 8);
  if (!numerator || !denominator) return null;
  const divided = polyDivide(numerator, denominator);
  if (!divided) return null;
  const remainderIsZero = divided.remainder.every((v) => Math.abs(v) < 1e-8);
  if (!remainderIsZero) return null;
  return polyToString(divided.quotient, variable);
}

export function splitEquation(input: string): [string, string] {
  const text = input.trim();
  const parts = text.split('=');
  if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
    throw new Error('معادله را به شکل «طرف چپ = طرف راست» بنویسید. برای نمونه: 2x + 3 = 11');
  }
  return [parts[0].trim(), parts[1].trim()];
}

export function coeffText(v: number): string {
  if (!Number.isFinite(v)) return '0';
  const rational = rationalString(v, 100000, 1e-9);
  if (rational) return rational;
  return String(Number(v.toPrecision(12)));
}

/** Text form of a polynomial, e.g. [3, -2, 1] -> x^2 - 2*x + 3. */
export function polyToString(coeffs: Poly, variable = 'x'): string {
  const c = trimPoly(coeffs);
  const parts: string[] = [];
  for (let deg = c.length - 1; deg >= 0; deg--) {
    const coef = c[deg];
    if (Math.abs(coef) < 1e-12) continue;
    const abs = Math.abs(coef);
    const sign = coef < 0 ? '-' : '+';
    let body: string;
    if (deg === 0) body = coeffText(abs);
    else {
      const coefPart = Math.abs(abs - 1) < 1e-12 ? '' : `${coeffText(abs)}*`;
      body = deg === 1 ? `${coefPart}${variable}` : `${coefPart}${variable}^${deg}`;
    }
    if (!parts.length) parts.push(coef < 0 ? `-${body}` : body);
    else parts.push(`${sign} ${body}`);
  }
  return parts.length ? parts.join(' ') : '0';
}

export function polyToTex(coeffs: Poly, variable = 'x'): string {
  return expressionToTex(polyToString(coeffs, variable));
}

export function equationToTex(equation: string): string {
  const [left, right] = splitEquation(equation);
  return `${expressionToTex(left)} = ${expressionToTex(right)}`;
}

export function linearToString(a: number, b: number, variable = 'x'): string {
  return polyToString([b, a], variable);
}

function makeStep(title: string, note: string, equation: string, kind: string): SolutionStep {
  return { title, note, equation, tex: equationToTex(equation), kind };
}

function makeLinearSolution(left: string, right: string, variable: string): Solution {
  const polyL = nodeToPoly(parseMath(left), variable, 1);
  const polyR = nodeToPoly(parseMath(right), variable, 1);
  if (!polyL || !polyR) throw new Error('فقط معادله‌های خطی و درجه دوم با یک متغیر پشتیبانی می‌شوند.');
  let [bL, aL] = polyL;
  let [bR, aR] = polyR;
  if (aL === undefined) aL = 0;
  if (aR === undefined) aR = 0;
  if (bL === undefined) bL = 0;
  if (bR === undefined) bR = 0;

  const steps: SolutionStep[] = [];
  const origEq = `${linearToString(aL, bL, variable)} = ${linearToString(aR, bR, variable)}`;
  steps.push(makeStep('معادله اصلی', 'دو طرف معادله را ساده می‌نویسیم.', origEq, 'original'));

  // Remove redundant brackets in the starting point (the displayed sides are already simplified).
  if (Math.abs(aL - aR) < 1e-12) {
    const eq = `${linearToString(0, bL - bR, variable)} = 0`;
    steps.push(makeStep('جمع‌آوری جملات', 'جملات متغیر از دو طرف حذف می‌شوند و فقط عددها می‌مانند.', eq, 'simplify'));
    if (Math.abs(bL - bR) < 1e-12) {
      return {
        kind: 'identity', variable, original: `${left} = ${right}`, steps,
        answer: 'هر عدد حقیقی جواب معادله است.', answerTex: '\\text{هر عدد حقیقی جواب است}', roots: []
      };
    }
    return {
      kind: 'contradiction', variable, original: `${left} = ${right}`, steps,
      answer: 'معادله جواب ندارد.', answerTex: '\\text{معادله جواب ندارد}', roots: []
    };
  }

  let currentBL = bL;
  let currentAR = aR;
  if (Math.abs(currentBL) > 1e-12) {
    const newBR = bR - currentBL;
    const eq = `${linearToString(aL, 0, variable)} = ${linearToString(currentAR, newBR, variable)}`;
    const action = currentBL > 0
      ? `عدد ${coeffText(currentBL)} را از دو طرف کم می‌کنیم.`
      : `عدد ${coeffText(Math.abs(currentBL))} را به دو طرف اضافه می‌کنیم.`;
    steps.push(makeStep('حذف عدد ثابت از طرف چپ', action, eq, 'moveConstant'));
    currentBL = 0;
    bR = newBR;
  }

  if (Math.abs(currentAR) > 1e-12) {
    const netA = aL - currentAR;
    const netB = bR;
    const eq = `${linearToString(netA, 0, variable)} = ${linearToString(0, netB, variable)}`;
    const action = currentAR > 0
      ? `${coeffText(currentAR)}${variable} را از دو طرف کم می‌کنیم تا متغیر فقط در یک طرف بماند.`
      : `${coeffText(Math.abs(currentAR))}${variable} را به دو طرف اضافه می‌کنیم تا متغیر فقط در یک طرف بماند.`;
    steps.push(makeStep('جمع‌آوری جملات متغیر', action, eq, 'moveVariable'));
    currentAR = 0;
    aL = aL - aR;
    aR = 0;
  } else {
    aL = aL - aR;
  }

  const netA = aL - aR;
  const netB = bR;
  const root = netB / netA;
  if (Math.abs(netA - 1) > 1e-12) {
    const eq = `${variable} = ${coeffText(root)}`;
    const action = Math.abs(netA + 1) < 1e-12
      ? 'دو طرف را در ۱− ضرب می‌کنیم (بر −۱ تقسیم می‌کنیم).'
      : `دو طرف را بر ${coeffText(netA)} تقسیم می‌کنیم.`;
    steps.push(makeStep('تقسیم بر ضریب متغیر', action, eq, 'divide'));
  }
  const finalEq = `${variable} = ${coeffText(root)}`;
  steps.push(makeStep('جواب معادله', 'با جای‌گذاری در معادله اصلی می‌توان درستی جواب را بررسی کرد.', finalEq, 'answer'));

  return {
    kind: 'linear', variable, original: `${left} = ${right}`, steps,
    answer: finalEq, answerTex: equationToTex(finalEq), roots: [root]
  };
}

function squareFreePart(n: number): { outside: number; inside: number } {
  let inside = Math.round(Math.abs(n));
  let outside = 1;
  for (let k = 2; k * k <= inside; k++) {
    while (inside % (k * k) === 0) {
      outside *= k;
      inside /= k * k;
    }
  }
  return { outside, inside };
}

function surdTex(numerator: number, coeffUnderRoot: number, inside: number, denominator: number): string {
  // (numerator ± coeffUnderRoot * sqrt(inside)) / denominator, with integer inputs.
  let g = Math.abs(denominator);
  const nums = [Math.abs(numerator), Math.abs(coeffUnderRoot)];
  for (const v of nums) {
    let a = g;
    let b = v;
    while (b) [a, b] = [b, a % b];
    g = a || g;
  }
  if (g > 1) {
    numerator /= g;
    coeffUnderRoot /= g;
    denominator /= g;
  }
  if (denominator < 0) {
    numerator = -numerator;
    coeffUnderRoot = -coeffUnderRoot;
    denominator = -denominator;
  }
  const radicalBody = inside === 1 ? '' : `\\sqrt{${inside}}`;
  const coeffAbs = Math.abs(coeffUnderRoot);
  const coeffPart = coeffAbs === 1 ? '' : `${coeffAbs}`;
  const term = `${coeffPart}${radicalBody}`;
  let top: string;
  if (numerator === 0) top = `${coeffUnderRoot < 0 ? '-' : ''}${term}`;
  else if (inside === 1) top = `${numerator} \\pm ${coeffAbs}`;
  else top = coeffUnderRoot < 0
    ? `${numerator} \\mp ${coeffPart}${radicalBody}`
    : `${numerator} \\pm ${coeffPart}${radicalBody}`;
  if (denominator === 1) return top;
  return `\\frac{${top}}{${denominator}}`;
}

function makeQuadraticSolution(left: string, right: string, variable: string, polyL: Poly, polyR: Poly): Solution {
  const p = trimPoly(polySub(polyL, polyR));
  if (p.length - 1 < 2) return makeLinearSolution(left, right, variable);
  const [c, b, a] = [p[0], p[1] ?? 0, p[2] ?? 0];
  const steps: SolutionStep[] = [];
  const origEq = `${polyToString(polyL, variable).replace(/\*/g, '')} = ${polyToString(polyR, variable).replace(/\*/g, '')}`;
  steps.push(makeStep('معادله اصلی', 'دو طرف معادله را می‌نویسیم.', origEq, 'original'));
  const standard = `${polyToString(p, variable)} = 0`;
  steps.push(makeStep('شکل استاندارد', 'همه جمله‌ها را به یک طرف می‌بریم تا معادله به شکل a x² + b x + c = 0 درآید.', standard, 'standard'));

  const D = b * b - 4 * a * c;
  const correctD = Math.abs(D - Math.round(D)) < 1e-9 ? Math.round(D) : D;
  const discTex = `\\Delta = b^2 - 4ac = (${valueToTex(b)})^2 - 4(${valueToTex(a)})(${valueToTex(c)}) = ${valueToTex(correctD)}`;
  steps.push({
    title: 'محاسبه مبیّن', note: 'مبیّن نشان می‌دهد معادله چند جواب حقیقی دارد.',
    tex: discTex, equation: '', kind: 'discriminant'
  });

  if (Math.abs(D) < 1e-12) {
    const root = -b / (2 * a);
    const eq = `${variable} = ${coeffText(root)}`;
    steps.push({
      title: 'جواب تکراری', note: 'چون مبیّن صفر است، معادله فقط یک جواب حقیقی دارد.',
      tex: `${variable} = \\frac{-b}{2a} = ${valueToTex(root)}`, equation: eq, kind: 'answer'
    });
    return {
      kind: 'quadratic', variable, original: `${left} = ${right}`, steps,
      answer: eq, answerTex: `${variable} = ${valueToTex(root)}`, roots: [root], discriminant: D
    };
  }

  if (D < 0) {
    steps.push({
      title: 'بدون جواب حقیقی', note: 'چون مبیّن منفی است، ریشه حقیقی وجود ندارد؛ در پایه نهم می‌گوییم معادله جواب ندارد.',
      tex: '\\Delta < 0 \\;\\Rightarrow\\; \\text{معادله در اعداد حقیقی جواب ندارد}',
      equation: '', kind: 'answer'
    });
    return {
      kind: 'quadratic', variable, original: `${left} = ${right}`, steps,
      answer: 'معادله در اعداد حقیقی جواب ندارد.', answerTex: '\\text{معادله در اعداد حقیقی جواب ندارد}',
      roots: [], discriminant: D
    };
  }

  const sqrtD = Math.sqrt(D);
  const r1 = (-b + sqrtD) / (2 * a);
  const r2 = (-b - sqrtD) / (2 * a);
  const formulaTex = `${variable} = \\frac{-b \\pm \\sqrt{\\Delta}}{2a} = \\frac{-(${valueToTex(b)}) \\pm \\sqrt{${valueToTex(correctD)}}}{2(${valueToTex(a)})}`;
  steps.push({
    title: 'فرمول ریشه‌های دوم', note: 'چون مبیّن مثبت است، دو جواب حقیقی داریم و از فرمول استفاده می‌کنیم.',
    tex: formulaTex, equation: '', kind: 'formula'
  });

  // Prefer an exact radical answer when the coefficients are small integers.
  const intCoeffs = [a, b, c].every((v) => Math.abs(v - Math.round(v)) < 1e-9);
  let exactPossible = false;
  let exactTex = '';
  let ans1: number;
  let ans2: number;
  if (intCoeffs) {
    const A = Math.round(a);
    const B = Math.round(b);
    const C = Math.round(c);
    const DI = B * B - 4 * A * C;
    const { outside, inside } = squareFreePart(DI);
    const den = 2 * A;
    ans1 = (-B + outside * Math.sqrt(inside)) / den;
    ans2 = (-B - outside * Math.sqrt(inside)) / den;
    if (inside === 1) {
      exactTex = `${variable}_1 = ${valueToTex(ans1)}, \\quad ${variable}_2 = ${valueToTex(ans2)}`;
      exactPossible = true;
    } else {
      const first = surdTex(-B, outside, inside, den);
      // The second root uses the opposite sign; build it independently to keep the sign correct.
      const second = surdTex(-B, -outside, inside, den);
      exactTex = `${variable}_1 = ${first}, \\quad ${variable}_2 = ${second}`;
      exactPossible = true;
    }
  } else {
    ans1 = r1;
    ans2 = r2;
  }

  let finalTex: string;
  let answer: string;
  const answerTex: string = exactPossible ? exactTex : `${variable}_1 = ${valueToTex(ans1)}, \\quad ${variable}_2 = ${valueToTex(ans2)}`;
  finalTex = answerTex;
  if (exactPossible) {
    answer = `${variable}1 = ${coeffText(ans1)}, ${variable}2 = ${coeffText(ans2)}`;
  } else {
    answer = `${variable}1 = ${coeffText(ans1)}, ${variable}2 = ${coeffText(ans2)}`;
  }
  steps.push({
    title: 'دو جواب معادله', note: 'دو جواب را می‌توان در معادله اصلی جای‌گذاری کرد و درستی آن‌ها را دید.',
    tex: finalTex, equation: answer, kind: 'answer'
  });

  return {
    kind: 'quadratic', variable, original: `${left} = ${right}`, steps,
    answer, answerTex, roots: [ans1, ans2], discriminant: D
  };
}

/** Solve a univariate linear or quadratic equation with Persian explanation steps. */
export function solveEquation(input: string): Solution {
  let left: string;
  let right: string;
  try {
    [left, right] = splitEquation(input);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'ساختار معادله درست نیست.');
  }
  let nodeL: MathNode;
  let nodeR: MathNode;
  try {
    nodeL = parseMath(left);
    nodeR = parseMath(right);
  } catch (error) {
    throw new Error(mathErrorMessage(error));
  }
  const vars = [...new Set([...variablesInNode(nodeL), ...variablesInNode(nodeR)])];
  if (vars.length > 1) {
    throw new Error('این حل‌کننده فقط معادله‌های یک‌متغیره (مثل معادله‌های بر حسب x) را حل می‌کند.');
  }
  const variable = vars[0] ?? 'x';
  const polyL = nodeToPoly(nodeL, variable, 2);
  const polyR = nodeToPoly(nodeR, variable, 2);
  if (!polyL || !polyR) {
    throw new Error('این معادله چندجمله‌ای درجه یک یا دو نیست. عبارت‌هایی مانند کسر دارای x در مخرج یا رادیکال را ساده کنید.');
  }
  const p = trimPoly(polySub(polyL, polyR));
  const degree = p.length - 1;
  if (degree === 0) {
    return makeLinearSolution(left, right, variable);
  }
  if (degree === 1) return makeLinearSolution(left, right, variable);
  if (degree === 2) return makeQuadraticSolution(left, right, variable, polyL, polyR);
  throw new Error('در این نسخه معادله‌های درجه یک و دو به‌صورت مرحله‌به‌مرحله حل می‌شوند.');
}

export interface Verification {
  correct: boolean;
  variable: string;
  value: number;
  leftValue: number;
  rightValue: number;
  leftTex: string;
  rightTex: string;
}

/** Check a proposed answer such as "x = 4" against the original equation. */
export function verifyProposedSolution(equation: string, proposed: string): Verification {
  let left: string;
  let right: string;
  try {
    [left, right] = splitEquation(equation);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'ساختار معادله درست نیست.');
  }
  const nodeL = parseMath(left);
  const nodeR = parseMath(right);
  const vars = [...new Set([...variablesInNode(nodeL), ...variablesInNode(nodeR)])];
  if (vars.length > 1) throw new Error('بررسی پاسخ برای معادله‌های یک‌متغیره انجام می‌شود.');
  const variable = vars[0] ?? 'x';
  const cleaned = normalizeMath(proposed).trim();
  const afterEq = cleaned.includes('=') ? cleaned.split('=').pop()!.trim() : cleaned;
  let value: number;
  try {
    value = Number(math.evaluate(afterEq));
  } catch {
    throw new Error('پاسخ پیشنهادی را به شکل یک عدد یا عبارت عددی بنویسید؛ مثلاً x = 4 یا x = 1/2.');
  }
  if (!Number.isFinite(value)) throw new Error('پاسخ پیشنهادی عدد حقیقی نیست.');
  const scope: Record<string, number> = { [variable]: value };
  const lVal = Number(math.evaluate(nodeL.toString(), scope));
  const rVal = Number(math.evaluate(nodeR.toString(), scope));
  const correct = Math.abs(lVal - rVal) < 1e-8 * Math.max(1, Math.abs(lVal), Math.abs(rVal));
  return {
    correct, variable, value, leftValue: lVal, rightValue: rVal,
    leftTex: valueToTex(lVal), rightTex: valueToTex(rVal)
  };
}

function fractionPair(v: number, maxDen = 10000): { p: number; q: number } | null {
  const s = rationalString(v, maxDen, 1e-9);
  if (!s) return null;
  const [p, q] = s.includes('/') ? s.split('/').map(Number) : [Number(s), 1];
  if (!Number.isFinite(p) || !Number.isFinite(q) || q === 0) return null;
  return { p, q };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b) || 1;
}

/**
 * Factor a univariate polynomial of degree 1 or 2 over the rationals.
 * Returns null when a clean rational factorization is not available.
 */
export function factorExpression(input: string): string | null {
  let node: MathNode;
  try {
    node = parseMath(input);
  } catch {
    return null;
  }
  const vars = variablesInNode(node);
  if (vars.length > 1) return null;
  if (vars.length === 0) return null;
  const variable = vars[0];
  const poly = nodeToPoly(node, variable, 2);
  if (!poly) return null;
  const coeffs = trimPoly(poly);
  const degree = coeffs.length - 1;
  if (degree < 1) return null;

  if (degree === 1) {
    const [b, a] = coeffs;
    const fa = fractionPair(a);
    const fb = fractionPair(b);
    if (!fa || !fb) return null;
    const L = lcm(fa.q, fb.q);
    const A = fa.p * (L / fa.q);
    const B = fb.p * (L / fb.q);
    const g = gcd(A, B);
    let lead = A / g;
    let constant = B / g;
    let factorNum = g;
    let factorDen = L;
    if (lead < 0) {
      lead = -lead;
      constant = -constant;
      factorNum = -factorNum;
    }
    const factorG = gcd(factorNum, factorDen);
    factorNum /= factorG;
    factorDen /= factorG;
    const factorAbs = Math.abs(factorNum / factorDen);
    if (Math.abs(factorAbs - 1) < 1e-12 && factorDen === 1) {
      return `(${polyToString([constant, lead], variable)})`;
    }
    const factorStr = factorDen === 1 ? `${factorNum}` : `${factorNum}/${factorDen}`;
    return `${factorStr}*(${polyToString([constant, lead], variable)})`;
  }

  const [c, b, a] = coeffs;
  const D = b * b - 4 * a * c;
  if (D < -1e-12) return null;
  const sqrtD = Math.sqrt(Math.max(0, D));
  const sr = fractionPair(sqrtD, 1000);
  if (!sr) return null;
  const r1 = (-b + sqrtD) / (2 * a);
  const r2 = (-b - sqrtD) / (2 * a);
  const f1 = fractionPair(r1);
  const f2 = fractionPair(r2);
  if (!f1 || !f2) return null;
  // Verify the rational roots to avoid returning a rounded factorization.
  for (const [root, frac] of [[r1, f1], [r2, f2]] as const) {
    const check = a * (frac.p / frac.q) ** 2 + b * (frac.p / frac.q) + c;
    if (Math.abs(check) > 1e-7 * Math.max(1, Math.abs(a), Math.abs(c))) return null;
    if (Math.abs(root - frac.p / frac.q) > 1e-7) return null;
  }
  const factor1 = polyToString([-f1.p, f1.q], variable);
  const factor2 = polyToString([-f2.p, f2.q], variable);
  const leadProduct = f1.q * f2.q;
  const mult = a / leadProduct;
  const multStr = coeffText(mult);
  if (Math.abs(mult - 1) < 1e-12) {
    if (f1.p === f2.p && f1.q === f2.q) return `(${factor1})^2`;
    return `(${factor1})*(${factor2})`;
  }
  if (f1.p === f2.p && f1.q === f2.q) return `${multStr}*(${factor1})^2`;
  return `${multStr}*(${factor1})*(${factor2})`;
}

/** Small human-readable check for an expression's domain (division by zero, etc.). */
export function evaluateAt(input: string, variable: string, value: number): number {
  const node = parseMath(input);
  return Number(math.evaluate(node.toString(), { [variable]: value }));
}

export { formatValue, valueToTex };
