import * as math from 'mathjs';
import { cancelPolynomialFraction, factorExpression, variablesInNode } from './algebra';
import {
  expressionToTex, formatValue, mathErrorMessage, normalizeMath, parseMath, valueToTex
} from './coreMath';

export { expressionToTex, formatValue, mathErrorMessage, normalizeMath, parseMath, valueToTex } from './coreMath';
export { equationToTex } from './algebra';

export interface Calculation {
  input: string;
  value: unknown;
  text: string;
  tex: string;
}

function hasVariables(input: string): boolean {
  return variablesInNode(parseMath(input)).length > 0;
}

/** Evaluate an expression with no free variables, as exact-looking fractions when possible. */
export function calculate(input: string): Calculation {
  const node = parseMath(input);
  const vars = variablesInNode(node);
  if (vars.length > 0) {
    throw new Error('برای محاسبه عددی، عبارت نباید متغیر آزاد داشته باشد. می‌توانید از «ساده‌سازی» یا «بسط» استفاده کنید.');
  }
  const value = math.evaluate(node.toString());
  return { input, value, text: formatValue(value), tex: valueToTex(value) };
}

export function simplifyExpression(input: string): Calculation {
  const node = parseMath(input);
  if (variablesInNode(node).length === 0) return calculate(input);
  const fromAlgebra = (text: string): Calculation => ({ input, value: text, text, tex: expressionToTex(text) });

  // Cancel common polynomial factors first: (x^2 - 1)/(x - 1) -> x + 1.
  const cancelled = cancelPolynomialFraction(node);
  if (cancelled) return fromAlgebra(cancelled);

  // rationalize() combines and expands polynomial and rational expressions in mathjs 15,
  // while simplify() alone leaves forms such as (x+1)^2 - x^2 unchanged.
  const normalized = normalizeMath(input);
  try {
    const rationalized = math.rationalize(normalized).toString();
    const simplified = math.simplify(rationalized).toString();
    return fromAlgebra(simplified);
  } catch {
    const simplified = math.simplify(node.toString()).toString();
    return fromAlgebra(simplified);
  }
}

export function expandExpression(input: string): Calculation {
  const normalized = normalizeMath(input);
  parseMath(input);
  let text: string;
  try {
    const rationalized = math.rationalize(normalized);
    text = rationalized.toString();
  } catch {
    const simplified = math.simplify(normalized);
    text = simplified.toString();
  }
  return { input, value: text, text, tex: expressionToTex(text) };
}

export function derivativeExpression(input: string, variable = 'x'): Calculation {
  const normalized = normalizeMath(input);
  parseMath(input);
  const derivative = math.derivative(normalized, variable);
  const simplified = math.simplify(derivative);
  const text = simplified.toString();
  return { input, value: simplified, text, tex: expressionToTex(text) };
}

export function factorExpressionResult(input: string): Calculation {
  const result = factorExpression(input);
  if (!result) {
    throw new Error('تجزیه خودکار برای این عبارت پیدا نشد. این ابزار چندجمله‌ای‌های یک‌متغیره درجه یک و دو با ریشه‌های گویا را تجزیه می‌کند.');
  }
  return { input, value: result, text: result, tex: expressionToTex(result, { parenthesis: 'keep' }) };
}

export function substituteExpression(input: string, scope: Record<string, number>): Calculation {
  const node = parseMath(input);
  const value = math.evaluate(node.toString(), scope);
  return { input, value, text: formatValue(value), tex: valueToTex(value) };
}

export function valueTex(c: Calculation): string {
  return c.tex;
}
