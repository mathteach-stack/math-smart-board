import * as math from 'mathjs';
import type { MathNode } from 'mathjs';
import katex from 'katex';
import { normalizeDigits } from './digits';

const KNOWN_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'asin', 'acos', 'atan', 'atan2', 'sinh', 'cosh', 'tanh',
  'asinh', 'acosh', 'atanh', 'log', 'ln', 'log10', 'log2', 'sqrt', 'cbrt', 'nthRoot', 'nthroot', 'abs',
  'exp', 'floor', 'ceil', 'round', 'fix', 'sign', 'det', 'inv', 'transpose', 'trace', 'conj', 're', 'im',
  'arg', 'min', 'max', 'gcd', 'lcm', 'mod', 'pow', 'factorial', 'sum', 'mean', 'median', 'std', 'variance',
  'combinations', 'permutations', 'rationalize', 'simplify', 'max', 'number', 'fraction', 'format', 'matrix',
  'size', 'dot', 'cross', 'norm', 'distance', 'hypot'
]);

/**
 * Convert classroom notation (2x + 3, 2(x+1), Persian digits, ×, ÷, π) into
 * mathjs syntax. Scientific notation such as 2e3 is preserved.
 */
export function normalizeMath(input: string): string {
  let s = normalizeDigits(input).trim();
  if (!s) return s;

  // Convert simple absolute-value bars: |-7| -> abs(-7). Nested bars are not supported.
  if (s.includes('|')) {
    let open = false;
    let converted = '';
    for (const ch of s) {
      if (ch === '|') {
        converted += open ? ')' : 'abs(';
        open = !open;
      } else converted += ch;
    }
    s = converted;
  }

  // Protect scientific notation while adding implicit multiplication.
  s = s.replace(/(\d(?:\.\d+)?)[eE]([+-]?\d+)/g, '$1\u0001$2');

  // number followed by a variable, function name, or "("
  s = s.replace(/(\d)(\s*)([A-Za-z(])/g, (_m, d: string, _sp: string, next: string) => `${d}*${next}`);

  // ")" followed by number, letter, or "("
  s = s.replace(/\)(\s*)([A-Za-z0-9(])/g, (_m, _sp, next: string) => `)*${next}`);

  // identifier or ")" followed by "(" — keep known function calls intact
  s = s.replace(/([A-Za-z]+|\))(\s*)\(/g, (m, name: string, _sp: string, offset: number, full: string) => {
    if (name === ')') return ')*(';
    if (KNOWN_FUNCTIONS.has(name)) return m;
    return `${name}*(`;
  });

  // "2 x" covered above; also allow "x y" when separated only by space? No:
  // that would break function-free names, so it stays explicit.

  s = s.replace(/\u0001/g, 'e');
  return s;
}

export function parseMath(input: string): MathNode {
  const normalized = normalizeMath(input);
  if (!normalized) throw new Error('عبارت خالی است.');
  const node = math.parse(normalized);
  // mathjs allows assignments; they are not needed in the expression editor.
  let hasAssignment = false;
  node.traverse((n: MathNode) => {
    if (n.type === 'AssignmentNode' || n.type === 'FunctionAssignmentNode') hasAssignment = true;
  });
  if (hasAssignment) throw new Error('علامت تساوی را در بخش معادله وارد کنید، نه در عبارت.');
  return node;
}

export function mathErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (/empty|خالی/i.test(raw)) return 'عبارت خالی است. یک عبارت ریاضی بنویسید.';
  if (/Undefined symbol/i.test(raw)) return 'نماد تعریف‌نشده در عبارت وجود دارد. برای محاسبه، مقدار متغیرها را مشخص کنید.';
  if (/Unexpected end/i.test(raw)) return 'عبارت کامل نیست. ادامه عبارت را بنویسید.';
  if (/Parenthesis|expected \)/i.test(raw)) return 'پرانتزها درست بسته نشده‌اند.';
  if (/Value expected|Unexpected part|SyntaxError|Unexpected type/i.test(raw)) return 'ساختار عبارت ریاضی درست نیست. نوشته را بررسی کنید.';
  if (/Division by zero/i.test(raw)) return 'تقسیم بر صفر تعریف نشده است.';
  if (/Infinity|infinite/i.test(raw)) return 'حاصل عبارت بی‌نهایت می‌شود.';
  return 'عبارت ریاضی معتبر نیست. ورودی را بررسی کنید.';
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/**
 * Best small-denominator rational representation of a floating point result.
 * Returns null for irrational-looking values such as sqrt(2).
 */
export function rationalString(value: number, maxDenominator = 10000, tolerance = 1e-10): string | null {
  if (!Number.isFinite(value)) return null;
  if (Math.abs(value) > 1e9) return null;
  if (Math.abs(value - Math.round(value)) < tolerance * Math.max(1, Math.abs(value))) {
    return String(Math.round(value) || 0);
  }
  let bestNum = 0;
  let bestDen = 1;
  let bestError = Infinity;
  for (let den = 2; den <= maxDenominator; den++) {
    const num = Math.round(value * den);
    const err = Math.abs(value - num / den);
    if (err < bestError) {
      bestError = err;
      bestNum = num;
      bestDen = den;
      if (err < 1e-15) break;
    }
  }
  const limit = tolerance * Math.max(1, Math.abs(value));
  if (bestError > limit) return null;
  const g = gcdInt(bestNum, bestDen);
  const p = bestNum / g;
  const q = bestDen / g;
  return q === 1 ? String(p) : `${p}/${q}`;
}

/** Text form used for result cards and for feeding back into mathjs. */
export function formatValue(value: unknown, depth = 0): string {
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'NaN';
    if (!Number.isFinite(value)) return value > 0 ? '∞' : '-∞';
    const rational = rationalString(value);
    return rational ?? String(Number(value.toPrecision(12)));
  }
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'boolean') return value ? 'درست' : 'نادرست';
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'toArray' in value && typeof (value as { toArray: () => unknown }).toArray === 'function') {
    return formatValue((value as { toArray: () => unknown }).toArray(), depth);
  }
  if (Array.isArray(value)) {
    if (depth > 4) return '[…]';
    return `[${value.map((v) => formatValue(v, depth + 1)).join(', ')}]`;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if ('re' in obj && 'im' in obj) {
      const re = Number(obj.re);
      const im = Number(obj.im);
      if (Math.abs(im) < 1e-12) return formatValue(re);
      return `${formatValue(re)} ${im >= 0 ? '+' : '-'} ${formatValue(Math.abs(im))}i`;
    }
  }
  return String(value);
}

/** Convert a computed value to TeX. Fractions become vertical \frac. */
export function valueToTex(value: unknown): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return value > 0 ? '\\infty' : '-\\infty';
    const rational = rationalString(value);
    if (rational) return math.parse(rational).toTex({ implicit: 'hide' });
    return String(Number(value.toPrecision(10)));
  }
  const text = formatValue(value);
  if (text === 'درست') return '\\text{درست}';
  if (text === 'نادرست') return '\\text{نادرست}';
  if (text === 'NaN' || text === '∞' || text === '-∞') {
    return text.replace('NaN', '\\text{تعریف‌نشده}').replace('∞', '\\infty');
  }
  try {
    return math.parse(text.replace(/∞/g, 'Infinity')).toTex({ implicit: 'hide', parenthesis: 'auto' });
  } catch {
    return `\\text{${escapeTex(text)}}`;
  }
}

export function escapeTex(text: string): string {
  return text.replace(/\\/g, '\\textbackslash{}').replace(/[{}%$#&_]/g, (c) => `\\${c}`).replace(/\^/g, '\\^{}').replace(/~/g, '\\~{}');
}

/** TeX for an expression entered by the user. Throws on invalid input. */
export function expressionToTex(input: string, options: { implicit?: 'hide' | 'show'; parenthesis?: 'auto' | 'keep' | 'all' } = {}): string {
  const node = parseMath(input);
  return node.toTex({ implicit: options.implicit ?? 'hide', parenthesis: options.parenthesis ?? 'auto' });
}

/** TeX for one side of an equation or for a raw TeX preview. */
export function rawTex(tex: string): string {
  return tex;
}

export function renderKatex(tex: string, displayMode = true): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      output: 'htmlAndMathml',
      macros: {
        '\\RR': '\\mathbb{R}',
        '\\NN': '\\mathbb{N}',
        '\\ZZ': '\\mathbb{Z}',
        '\\QQ': '\\mathbb{Q}'
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطای نمایش';
    return `<span class="math-error" dir="ltr">${message.replace(/</g, '&lt;')}</span>`;
  }
}

export function evaluateMath(input: string, scope?: Record<string, unknown>): unknown {
  return math.evaluate(normalizeMath(input), scope);
}

export function texToDisplay(tex: string): string {
  // Some mathjs TeX outputs use \frac with spaces; KaTeX handles them.
  return tex.replace(/\\cdot/g, '\\times');
}
