import { describe, expect, it } from 'vitest';
import { normalizeMath, evaluateMath } from '../lib/coreMath';
import {
  calculate, derivativeExpression, expandExpression, factorExpressionResult, simplifyExpression, substituteExpression
} from '../lib/mathEngine';
import { factorExpression, solveEquation, verifyProposedSolution } from '../lib/algebra';
import {
  angleDeg, distance, polygonArea, polygonPerimeter, reflectXAxis, rotatePoint, triangleArea, triangleFromPoints, translatePoint
} from '../lib/geometry';
import {
  analyzeFunction, boundaryMatches, buildFunctionPath, buildInequalityArea, compileFunction, createMapper,
  findIntersections, niceTicks, parseInequality, tickLabel
} from '../lib/graphing';
import { checkAnswer, countBankQuestions, generateQuestions, parseVerificationCommand } from '../lib/worksheetGen';
import { answerLocally } from '../lib/assistant';

const close = (a: number, b: number, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);
const compact = (s: string) => s.replace(/\s+/g, '');

describe('input normalization and arithmetic', () => {
  it('adds implicit multiplication without breaking functions or scientific notation', () => {
    expect(compact(normalizeMath('2x + 3'))).toBe('2*x+3');
    expect(compact(normalizeMath('2(x+1)'))).toBe('2*(x+1)');
    expect(compact(normalizeMath('(x+1)(x-1)'))).toBe('(x+1)*(x-1)');
    expect(compact(normalizeMath('sin(x) + 2x'))).toBe('sin(x)+2*x');
    expect(compact(normalizeMath('2e3 + 1'))).toBe('2e3+1');
  });

  it('accepts Persian digits and signs', () => {
    expect(compact(normalizeMath('۲x + ۳ = ۱۱'))).toBe('2*x+3=11');
    expect(calculate('۲/۳ + ۱/۶').text).toBe('5/6');
  });

  it('returns vertical fraction TeX and accurate arithmetic', () => {
    const result = calculate('2/3 + 1/6');
    expect(result.text).toBe('5/6');
    expect(result.tex).toContain('\\frac{5}{6}');
    expect(calculate('2 + 3 * 4').text).toBe('14');
    expect(calculate('2^10').text).toBe('1024');
    expect(calculate('|-7| + 3').text).toBe('10');
    const sqrt2 = calculate('sqrt(2)');
    expect(sqrt2.text).toBe('1.41421356237');
    close(Number(sqrt2.text), Math.SQRT2, 1e-9);
  });

  it('handles matrices, determinants, vectors and factorials', () => {
    expect(compact(calculate('det([[1,2],[3,4]])').text)).toBe('-2');
    expect(calculate('[[1,2],[3,4]]').tex).toContain('bmatrix');
    expect(compact(calculate('[1,2,3] + [4,5,6]').text)).toBe('[5,7,9]');
    expect(calculate('5!').text).toBe('120');
    expect(calculate('sqrt(81)').text).toBe('9');
  });
});

describe('symbolic operations', () => {
  it('simplifies, expands and differentiates without changing values', () => {
    const simplified = simplifyExpression('(x^2 - 1)/(x - 1)');
    expect(compact(simplified.text)).toBe('x+1');
    const expanded = expandExpression('(x + 1)^2');
    close(Number(evaluateMath(expanded.text, { x: 3 })), 16);
    const derivative = derivativeExpression('x^3 + 2x');
    expect(compact(derivative.text)).toBe('3*x^2+2');
    close(Number(evaluateMath(derivative.text, { x: 2 })), 14);
  });

  it('factors linear and quadratic polynomials and preserves value', () => {
    for (const [expr, x, expected] of [['x^2 - 1', 3, 8], ['3x + 6', 5, 21], ['2x^2 + 5x + 2', 3, 35]] as const) {
      const factored = factorExpression(expr);
      expect(factored).not.toBeNull();
      close(Number(evaluateMath(factored!, { x })), expected);
    }
    expect(factorExpression('x^2 - 1')).toContain('(x - 1)');
    expect(factorExpression('x^2 + 2x + 1')).toContain('^2');
    expect(factorExpression('x^2 + y')).toBeNull();
    expect(factorExpression('x^2 + 1')).toBeNull();
    const factorTex = compact(factorExpressionResult('x^2 - 9').tex);
    expect(factorTex).toContain('x-3');
    expect(factorTex).toContain('x+3');
  });

  it('substitutes values accurately', () => {
    expect(substituteExpression('2x^2 + 1', { x: 3 }).text).toBe('19');
  });
});

describe('equation solver', () => {
  it('solves linear equations step by step', () => {
    const s = solveEquation('2x + 3 = 11');
    expect(s.kind).toBe('linear');
    expect(s.roots).toEqual([4]);
    expect(s.answer).toBe('x = 4');
    expect(s.steps.map((x) => x.kind)).toEqual(['original', 'moveConstant', 'divide', 'answer']);
    expect(s.steps.every((step) => step.title.length > 2 && step.note.length > 5)).toBe(true);
  });

  it('handles brackets, negative coefficients and fractions', () => {
    expect(solveEquation('3(x - 1) = 12').roots[0]).toBe(5);
    expect(solveEquation('-x + 5 = 2').roots[0]).toBe(3);
    expect(solveEquation('x/2 + 1 = 3').roots[0]).toBe(4);
    expect(solveEquation('5 - 2x = x + 2').roots[0]).toBe(1);
    expect(solveEquation('3x + 2 = 5x - 8').roots[0]).toBe(5);
  });

  it('detects identities and contradictions', () => {
    const identity = solveEquation('2(x + 1) = 2x + 2');
    expect(identity.kind).toBe('identity');
    expect(identity.roots).toEqual([]);
    const contradiction = solveEquation('2x + 3 = 2x + 5');
    expect(contradiction.kind).toBe('contradiction');
    expect(contradiction.roots).toEqual([]);
  });

  it('solves quadratic equations with two, one and no real roots', () => {
    const two = solveEquation('x^2 - 5x + 6 = 0');
    expect(two.kind).toBe('quadratic');
    expect(two.roots.slice().sort((a, b) => a - b)).toEqual([2, 3]);
    expect(two.discriminant).toBe(1);
    expect(two.steps.map((x) => x.kind)).toContain('discriminant');
    expect(two.steps.map((x) => x.kind)).toContain('formula');

    const repeated = solveEquation('x^2 + 2x + 1 = 0');
    expect(repeated.roots).toEqual([-1]);

    const none = solveEquation('x^2 + 1 = 0');
    expect(none.kind).toBe('quadratic');
    expect(none.roots).toEqual([]);
    expect(none.answer).toContain('جواب ندارد');
  });

  it('keeps exact radicals for irrational roots', () => {
    const s = solveEquation('x^2 - 2 = 0');
    expect(s.roots.slice().sort((a, b) => a - b)[0]).toBeCloseTo(-Math.SQRT2, 10);
    expect(s.roots.slice().sort((a, b) => a - b)[1]).toBeCloseTo(Math.SQRT2, 10);
    const answer = s.steps[s.steps.length - 1].tex;
    expect(answer).toContain('\\sqrt{2}');
    expect(answer).toContain('-\\sqrt{2}');
    expect(answer).not.toContain('1.414');
  });

  it('rejects equations that are not univariate polynomials', () => {
    expect(() => solveEquation('x + y = 3')).toThrow(/یک‌متغیره/);
    expect(() => solveEquation('1/x + 2 = 3')).toThrow();
    expect(() => solveEquation('x^3 - 1 = 0')).toThrow(/درجه/);
    expect(() => solveEquation('2x + 3')).toThrow(/عبارت اول/);
  });

  it('writes the textbook algebraic steps with the operation on both parts', () => {
    const s = solveEquation('2x + 3 = 11');
    const constant = s.steps.find((x) => x.kind === 'moveConstant')!;
    expect(constant.from).toBe('2x + 3 = 11');
    expect(constant.withOp).toBe('2x + 3 - 3 = 11 - 3');
    expect(constant.leftOp).toBe('− ۳');
    expect(constant.rightOp).toBe('− ۳');
    expect(constant.operation).toContain('از هر دو سمت');
    expect(constant.to).toBe('2x = 8');
    const divide = s.steps.find((x) => x.kind === 'divide')!;
    expect(divide.from).toBe('2x = 8');
    expect(divide.withOp).toBe('(2x) / (2) = (8) / (2)');
    expect(divide.to).toBe('x = 4');
    expect(s.steps.some((x) => /طرف چپ|طرف راست|سمت چپ|سمت راست/.test(x.note + x.title + (x.operation ?? '')))).toBe(false);

    const brackets = solveEquation('3(x - 1) = 12');
    expect(brackets.steps.map((x) => x.kind)).toEqual(['original', 'simplify', 'moveConstant', 'divide', 'answer']);
    expect(brackets.steps[1].equation).toBe('3x - 3 = 12');
    expect(brackets.steps[2].withOp).toBe('3x - 3 + 3 = 12 + 3');

    const fraction = solveEquation('x/2 + 1 = 3');
    expect(fraction.roots[0]).toBe(4);
    expect(fraction.steps.some((x) => x.kind === 'multiply' && x.withOp === 'x/2 * 2 = 2 * 2')).toBe(true);

    const bothSides = solveEquation('3x + 2 = 5x - 8');
    expect(bothSides.steps.some((x) => x.kind === 'moveVariable' && x.withOp === '3x - 5x = 5x - 10 - 5x')).toBe(true);
  });

  it('checks proposed answers, including wrong reasoning', () => {
    expect(verifyProposedSolution('2x + 3 = 11', 'x = 4').correct).toBe(true);
    const wrong = verifyProposedSolution('2x + 3 = 11', 'x = 6');
    expect(wrong.correct).toBe(false);
    expect(wrong.leftValue).toBe(15);
    expect(wrong.rightValue).toBe(11);
    expect(verifyProposedSolution('x/2 + 1 = 3', '4').correct).toBe(true);
    expect(verifyProposedSolution('x^2 - 5x + 6 = 0', 'x = 2').correct).toBe(true);
    expect(verifyProposedSolution('x^2 - 5x + 6 = 0', 'x = 4').correct).toBe(false);
  });
});

describe('geometry engine', () => {
  it('computes lengths, angles, area and perimeter of a triangle', () => {
    const A = { x: 0, y: 0 }, B = { x: 4, y: 0 }, C = { x: 0, y: 3 };
    const t = triangleFromPoints(A, B, C);
    close(t.sides.AB, 4); close(t.sides.BC, 5); close(t.sides.CA, 3);
    close(t.angles.A, 90); close(t.angles.B, 36.8698976458, 1e-6); close(t.angles.C, 53.1301023542, 1e-6);
    close(t.area, 6); close(t.perimeter, 12);
    close(angleDeg(A, B, C), t.angles.B);
    close(distance(A, C), 3);
  });

  it('keeps triangles valid while a vertex moves', () => {
    const A = { x: 0, y: 0 }, B = { x: 4, y: 0 };
    const C1 = { x: 2, y: 3 }, C2 = { x: 2, y: 6 };
    const sum1 = angleDeg(B, A, C1) + angleDeg(A, B, C1) + angleDeg(A, C1, B);
    const sum2 = angleDeg(B, A, C2) + angleDeg(A, B, C2) + angleDeg(A, C2, B);
    close(sum1, 180, 1e-8); close(sum2, 180, 1e-8);
    expect(triangleArea(A, B, C2)).toBeGreaterThan(triangleArea(A, B, C1));
  });

  it('handles polygon area and rigid transformations', () => {
    const square = [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }];
    close(polygonArea(square), 9); close(polygonPerimeter(square), 12);
    const rotated = rotatePoint({ x: 1, y: 0 }, 90);
    close(rotated.x, 0, 1e-12); close(rotated.y, 1, 1e-12);
    const r180 = rotatePoint({ x: 2, y: -5 }, 180);
    close(r180.x, -2, 1e-12); close(r180.y, 5, 1e-12);
    expect(reflectXAxis({ x: 3, y: 4 })).toEqual({ x: 3, y: -4 });
    expect(translatePoint({ x: 3, y: 4 }, 2, -1)).toEqual({ x: 5, y: 3 });
    const perimeter = polygonPerimeter(square.map((p) => rotatePoint(p, 90)));
    close(perimeter, 12, 1e-9);
  });
});

describe('graphing engine', () => {
  const view = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 };
  const mapper = createMapper(view, 600, 400);

  it('maps between world and pixel coordinates consistently', () => {
    const p = mapper.toPx({ x: 1, y: 2 });
    const w = mapper.toWorld(p.x, p.y);
    close(w.x, 1, 1e-9); close(w.y, 2, 1e-9);
  });

  it('builds paths and breaks them at discontinuities', () => {
    const parabola = compileFunction('x^2');
    const path = buildFunctionPath(parabola.evaluate, view, mapper);
    expect(path.d.startsWith('M')).toBe(true);
    expect(path.segments).toBe(1);
    const hyperbola = compileFunction('1/x');
    const broken = buildFunctionPath(hyperbola.evaluate, view, mapper);
    expect(broken.segments).toBeGreaterThanOrEqual(1);
    const tangent = compileFunction('tan(x)');
    expect(buildFunctionPath(tangent.evaluate, view, mapper).segments).toBeGreaterThan(2);
  });

  it('finds intercepts, slope and linearity', () => {
    const line = analyzeFunction(compileFunction('2x + 1').evaluate, view);
    expect(line.isLinear).toBe(true);
    close(line.slope!, 2);
    close(line.yIntercept!, 1);
    close(line.xIntercepts[0], -0.5, 1e-5);
    const quadratic = analyzeFunction(compileFunction('x^2 - 4').evaluate, view);
    expect(quadratic.isLinear).toBe(false);
    expect(quadratic.xIntercepts.slice().sort((a, b) => a - b)).toEqual([-2, 2]);
    close(quadratic.yIntercept!, -4);
    expect(analyzeFunction(compileFunction('sin(x)').evaluate, view).isLinear).toBe(false);
    expect(analyzeFunction(compileFunction('x^3 - 3x').evaluate, view).isLinear).toBe(false);
    expect(analyzeFunction(compileFunction('-3x + 2').evaluate, view).isLinear).toBe(true);
  });

  it('finds intersections of two graphs', () => {
    const a = compileFunction('x^2').evaluate;
    const b = compileFunction('2x + 1').evaluate;
    const points = findIntersections(a, b, { ...view, yMax: 10 });
    expect(points.length).toBe(2);
    const xs = points.map((p) => p.x).sort((p, q) => p - q);
    close(xs[0], 1 - Math.SQRT2, 1e-5);
    close(xs[1], 1 + Math.SQRT2, 1e-5);
    for (const p of points) close(p.y, p.x * p.x, 1e-4);
  });

  it('parses and shades inequalities with an accurate boundary', () => {
    const info = parseInequality('y >= x^2 - 2');
    expect(info.operator).toBe('>=');
    expect(info.strict).toBe(false);
    expect(boundaryMatches(info, 2, 2)).toBe(true);
    expect(boundaryMatches(info, 2, 3)).toBe(false);
    expect(buildInequalityArea(info, view, mapper).startsWith('M')).toBe(true);
    expect(() => parseInequality('x + 1')).toThrow();
  });

  it('creates nice ticks and readable labels', () => {
    expect(niceTicks(-5, 5, 10)).toContain(0);
    expect(niceTicks(-5, 5, 10).length).toBeGreaterThan(4);
    expect(tickLabel(0)).toBe('0');
    expect(tickLabel(-2.5)).toBe('-2.5');
  });
});

describe('worksheet bank and answer checking', () => {
  it('generates grade-tagged questions with answers and hints', () => {
    const qs = generateQuestions('8', 'همه مباحث', 6);
    expect(qs).toHaveLength(6);
    expect(new Set(qs.map((q) => q.id)).size).toBe(6);
    for (const q of qs) {
      expect(q.prompt.length).toBeGreaterThan(5);
      expect(q.answer.length).toBeGreaterThan(0);
      expect(q.options.length === 0 || q.options.length >= 2).toBe(true);
    }
  });

  it('includes every question of the loaded textbooks and filters by book', () => {
    expect(countBankQuestions('7', 'همه مباحث')).toBeGreaterThanOrEqual(33 + 14);
    expect(countBankQuestions('8', 'همه مباحث')).toBeGreaterThanOrEqual(24 + 16);
    expect(countBankQuestions('9', 'همه مباحث')).toBeGreaterThanOrEqual(26 + 19);
    const all7 = generateQuestions('7', 'همه مباحث', 0);
    expect(all7.length).toBe(countBankQuestions('7', 'همه مباحث'));
    expect(all7.some((q) => q.source?.includes('ریاضی هفتم'))).toBe(true);
    expect(all7.some((q) => q.source?.includes('بانک مکمل'))).toBe(true);
    const onlyMain = generateQuestions('8', 'همه مباحث', 0, { bookId: 'C805' });
    expect(onlyMain.length).toBe(countBankQuestions('8', 'همه مباحث', { bookId: 'C805' }));
    expect(onlyMain.every((q) => q.source?.includes('ریاضی هشتم'))).toBe(true);
    const onlyEnrichment = generateQuestions('9', 'همه مباحث', 0, { bookId: 'C923' });
    expect(onlyEnrichment.length).toBeGreaterThan(0);
    expect(onlyEnrichment.every((q) => q.source?.includes('تکمیلی'))).toBe(true);
    const withoutDuplicates = generateQuestions('7', 'همه مباحث', 0, { excludePrompts: all7.map((q) => q.prompt) });
    expect(withoutDuplicates.every((q) => !all7.some((x) => x.prompt === q.prompt))).toBe(true);
  });

  it('accepts Persian/English digits, fractions and equivalent forms', () => {
    const qs = generateQuestions('9', 'اعداد', 0, { bookId: 'legacy' });
    const negativePower = qs.find((q) => q.prompt.includes('۳−'))!;
    expect(checkAnswer(negativePower, '۱/۸')).toBe(true);
    expect(checkAnswer(negativePower, '1/8')).toBe(true);
    expect(checkAnswer(negativePower, '0.125')).toBe(true);
    expect(checkAnswer(negativePower, '8')).toBe(false);
    const setQuestion = qs.find((q) => q.prompt.includes('طبیعی'))!;
    expect(checkAnswer(setQuestion, '{۱، ۲، ۳، ۴}')).toBe(true);
    expect(checkAnswer(setQuestion, '{1,2,3}')).toBe(false);
    expect(checkAnswer(setQuestion, '')).toBe(false);
  });

  it('parses the verification command format', () => {
    const parsed = parseVerificationCommand('بررسی پاسخ: 2x+3=11 ، x=4');
    expect(parsed).toEqual({ equation: '2x+3=11', proposed: 'x=4' });
    expect(parseVerificationCommand('بررسی پاسخ: 2x + 5 = 13 ، 4')).toEqual({ equation: '2x + 5 = 13', proposed: '4' });
    expect(parseVerificationCommand('بررسی پاسخ: 2x+3=11 ، ۶')).toEqual({ equation: '2x+3=11', proposed: '۶' });
    const reply = answerLocally('بررسی پاسخ: 2x + 5 = 13 ، 4');
    expect(reply.error).toBeFalsy();
    expect(reply.text).toContain('درست است');
    expect(answerLocally('بررسی پاسخ: 2x + 5 = 13 ، 6').text).toContain('درست نیست');
    expect(parseVerificationCommand('2x+3=11 را حل کن')).toBeNull();
  });
});

describe('offline teaching assistant', () => {
  it('solves an equation and offers an animation action', () => {
    const reply = answerLocally('معادله 2x + 3 = 11 را حل کن');
    expect(reply.error).toBeUndefined();
    expect(reply.text).toContain('جواب: x = 4');
    expect(reply.formulas?.length).toBeGreaterThanOrEqual(3);
    expect(reply.actions?.some((a) => a.type === 'animateEquation')).toBe(true);
  });

  it('distinguishes correct and incorrect proposed answers', () => {
    const good = answerLocally('بررسی پاسخ: 2x+3=11 ، x=4');
    expect(good.text).toContain('درست است');
    expect(good.text).not.toContain('درست نیست');
    const bad = answerLocally('بررسی پاسخ: 2x+3=11 ، x=6');
    expect(bad.text).toContain('درست نیست');
    expect(bad.text).toContain('15');
    expect(bad.text).toContain('11');
  });

  it('simplifies expressions and gives geometry calculations', () => {
    const simplified = answerLocally('(x+1)^2 - x^2 را ساده کن');
    const simplifiedTex = compact(simplified.formulas?.[1]?.tex ?? '');
    expect(simplifiedTex).toContain('2');
    expect(simplifiedTex).toContain('x+1');
    const circle = answerLocally('مساحت دایره‌ای به شعاع 5 چقدر است؟');
    expect(circle.text).toContain('78.54');
    expect(circle.formulas?.[0]?.tex).toContain('\\pi r^2');
    const volume = answerLocally('حجم کره به شعاع 3');
    expect(volume.text).toContain('113.10');
  });

  it('gives practice questions without revealing answers, then reveals them on request', () => {
    const first = answerLocally('برای پایه هشتم تمرین بده');
    expect(first.practice).toHaveLength(3);
    for (const p of first.practice!) expect(first.text).not.toContain(`پاسخ: ${p.answer}`);
    const second = answerLocally('پاسخ تمرین‌ها', first.practice);
    expect(second.text).toContain('پاسخ:');
    expect(second.text).toContain(first.practice![0].answer);
  });

  it('reports invalid input instead of inventing a result', () => {
    const bad = answerLocally('2x + = 5 را حل کن');
    expect(bad.error).toBe(true);
    const badExpr = answerLocally('2 + * 3 را حساب کن');
    expect(badExpr.error).toBe(true);
  });
});
