import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator, Undo2, Redo2, Trash2, Copy, Plus, Sigma, Clock, Sparkles, AlertCircle, CheckCircle2, ChevronLeft
} from 'lucide-react';
import { useApp } from '../../context';
import type { ExpressionResult, ExpressionSnapshot, ExpressionsState, ExpressionHistoryItem } from '../../types';
import { uid } from '../../lib/defaults';
import { mathErrorMessage, parseMath } from '../../lib/coreMath';
import {
  calculate, derivativeExpression, expandExpression, factorExpressionResult, simplifyExpression, type Calculation
} from '../../lib/mathEngine';
import { MathText } from '../../components/MathText';

type KeyDef = {
  label: string;
  title?: string;
  math?: string;
  latex?: string;
  back?: number;
  wide?: boolean;
  accent?: 'primary' | 'teal' | 'amber' | 'violet';
};

const KEY_GROUPS: { id: string; label: string; mathOnly?: boolean; latexOnly?: boolean; keys: KeyDef[] }[] = [
  {
    id: 'basic', label: 'پایه',
    keys: [
      { label: '7', math: '7', latex: '7' }, { label: '8', math: '8', latex: '8' }, { label: '9', math: '9', latex: '9' },
      { label: '×', title: 'ضرب', math: '*', latex: '\\times ', accent: 'amber' }, { label: '÷', title: 'تقسیم', math: '/', latex: '\\div ', accent: 'amber' },
      { label: '4', math: '4', latex: '4' }, { label: '5', math: '5', latex: '5' }, { label: '6', math: '6', latex: '6' },
      { label: '−', title: 'منها', math: '-', latex: '-', accent: 'amber' }, { label: '=', title: 'مساوی (فقط نمایش)', latex: '=', accent: 'amber' },
      { label: '1', math: '1', latex: '1' }, { label: '2', math: '2', latex: '2' }, { label: '3', math: '3', latex: '3' },
      { label: '+', title: 'جمع', math: '+', latex: '+', accent: 'amber' }, { label: '≠', title: 'نامساوی', latex: '\\neq ', accent: 'amber' },
      { label: '0', math: '0', latex: '0' }, { label: '.', title: 'اعشار', math: '.', latex: '.' }, { label: '( )', title: 'پرانتز', math: '()', latex: '\\left(\\right)', back: 7 },
      { label: '≤', title: 'کوچک‌تر یا مساوی', latex: '\\leq ', accent: 'amber' }, { label: '≥', title: 'بزرگ‌تر یا مساوی', latex: '\\geq ', accent: 'amber' },
      { label: 'a/b', title: 'کسر (صورت و مخرج)', math: '( )/( )', latex: '\\frac{}{}', back: 4, wide: true, accent: 'primary' },
      { label: 'x²', title: 'توان دو', math: '^2', latex: '^2', accent: 'primary' },
      { label: 'xⁿ', title: 'توان n', math: '^()', latex: '^{}', back: 1, accent: 'primary' },
      { label: '√', title: 'جذر', math: 'sqrt()', latex: '\\sqrt{}', back: 1, accent: 'teal' },
      { label: '|x|', title: 'قدر مطلق', math: 'abs()', latex: '\\left|\\ \\right|', back: 9, accent: 'teal' },
      { label: '!', title: 'فاکتوریل', math: '!', latex: '!', accent: 'violet' }
    ]
  },
  {
    id: 'algebra', label: 'جبر',
    keys: [
      { label: 'x', math: 'x', latex: 'x', accent: 'primary' }, { label: 'y', math: 'y', latex: 'y', accent: 'primary' },
      { label: 'z', math: 'z', latex: 'z', accent: 'primary' }, { label: 'a', math: 'a', latex: 'a' },
      { label: 'b', math: 'b', latex: 'b' }, { label: 'c', math: 'c', latex: 'c' },
      { label: 'n', math: 'n', latex: 'n' }, { label: 'x²', math: '^2', latex: '^2' }, { label: 'x³', math: '^3', latex: '^3' },
      { label: 'xₙ', title: 'زیرنویس', latex: 'x_{n}' },
      { label: '(x+1)', title: 'عبارت دوجمله‌ای', math: '(x+1)', latex: '\\left(x+1\\right)', wide: true },
      { label: '(a+b)²', title: 'اتحاد مربع', math: '(a+b)^2', latex: '\\left(a+b\\right)^2', wide: true },
      { label: '(a−b)(a+b)', title: 'اتحاد مزدوج', math: '(a-b)*(a+b)', latex: '\\left(a-b\\right)\\left(a+b\\right)', wide: true }
    ]
  },
  {
    id: 'functions', label: 'توابع',
    keys: [
      { label: 'sin', math: 'sin()', latex: '\\sin\\left(\\right)', back: 7 }, { label: 'cos', math: 'cos()', latex: '\\cos\\left(\\right)', back: 7 },
      { label: 'tan', math: 'tan()', latex: '\\tan\\left(\\right)', back: 7 }, { label: 'cot', math: 'cot()', latex: '\\cot\\left(\\right)', back: 7 },
      { label: 'log', math: 'log()', latex: '\\log\\left(\\right)', back: 7 }, { label: 'ln', math: 'ln()', latex: '\\ln\\left(\\right)', back: 7 },
      { label: 'exp', math: 'exp()', latex: 'e^{}', back: 1 }, { label: '√', math: 'sqrt()', latex: '\\sqrt{}', back: 1 },
      { label: 'ⁿ√', title: 'ریشه nام: nthRoot(مقدار, ریشه)', math: 'nthRoot(,)', latex: '\\sqrt[]{}', back: 3 },
      { label: '|x|', math: 'abs()', latex: '\\left|\\ \\right|', back: 9 }, { label: 'round', math: 'round()', latex: '\\operatorname{round}\\left(\\right)', back: 7 },
      { label: 'min', math: 'min(,)', latex: '\\min\\left(,\\right)', back: 7 }, { label: 'max', math: 'max(,)', latex: '\\max\\left(,\\right)', back: 7 }
    ]
  },
  {
    id: 'matrix', label: 'ماتریس و بردار',
    keys: [
      { label: 'ماتریس ۲×۲', math: '[[1,2],[3,4]]', latex: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}', wide: true },
      { label: 'ماتریس ۳×۳', math: '[[1,2,3],[4,5,6],[7,8,9]]', latex: '\\begin{bmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{bmatrix}', wide: true },
      { label: 'دترمینان', math: 'det([[1,2],[3,4]])', latex: '\\det\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', wide: true },
      { label: 'بردار', math: '[1,2,3]', latex: '\\begin{bmatrix} x \\\\ y \\\\ z \\end{bmatrix}' },
      { label: 'ضرب داخلی', math: 'dot([1,2],[3,4])', latex: '\\vec{a}\\cdot\\vec{b}', wide: true },
      { label: 'وارون', math: 'inv([[1,2],[3,4]])', latex: 'A^{-1}' },
      { label: 'ترانهاده', math: 'transpose([[1,2],[3,4]])', latex: 'A^{T}', wide: true },
      { label: 'اندازه بردار', math: 'norm([3,4])', latex: '\\left\\|\\vec{v}\\right\\|', wide: true },
      { label: 'مختصات', latex: 'A\\left(x_1, y_1\\right)', wide: true }
    ]
  },
  {
    id: 'greek', label: 'حروف یونانی',
    keys: [
      { label: 'α', math: 'alpha', latex: '\\alpha ' }, { label: 'β', math: 'beta', latex: '\\beta ' },
      { label: 'γ', math: 'gamma', latex: '\\gamma ' }, { label: 'δ', math: 'delta', latex: '\\delta ' },
      { label: 'θ', math: 'theta', latex: '\\theta ' }, { label: 'λ', math: 'lambda', latex: '\\lambda ' },
      { label: 'μ', math: 'mu', latex: '\\mu ' }, { label: 'π', math: 'pi', latex: '\\pi ' },
      { label: 'σ', math: 'sigma', latex: '\\sigma ' }, { label: 'ω', math: 'omega', latex: '\\omega ' },
      { label: 'φ', math: 'phi', latex: '\\varphi ' }, { label: 'Δ', latex: '\\Delta ' }
    ]
  },
  {
    id: 'sets', label: 'مجموعه و بازه', latexOnly: true,
    keys: [
      { label: '∈', latex: '\\in ' }, { label: '∉', latex: '\\notin ' }, { label: '⊂', latex: '\\subset ' },
      { label: '⊆', latex: '\\subseteq ' }, { label: '∪', latex: '\\cup ' }, { label: '∩', latex: '\\cap ' },
      { label: '∅', latex: '\\varnothing ' }, { label: 'ℝ', latex: '\\mathbb{R} ' }, { label: 'ℕ', latex: '\\mathbb{N} ' },
      { label: 'ℤ', latex: '\\mathbb{Z} ' }, { label: 'ℚ', latex: '\\mathbb{Q} ' }, { label: '∖', latex: '\\setminus ' },
      { label: '{1,2,3}', latex: '\\left\\{1, 2, 3\\right\\}', wide: true }, { label: '[a,b]', title: 'بازه بسته', latex: '\\left[a, b\\right]', wide: true },
      { label: '(a,b]', title: 'بازه نیمه‌باز', latex: '\\left(a, b\\right]', wide: true }, { label: '[a,b)', latex: '\\left[a, b\\right)', wide: true },
      { label: 'مجموعه ساز', latex: '\\left\\{ x \\mid x \\in \\mathbb{R} \\right\\}', wide: true },
      { label: 'A∪B', latex: 'A \\cup B' }, { label: 'A∩B', latex: 'A \\cap B' }, { label: 'A⊆B', latex: 'A \\subseteq B' }
    ]
  },
  {
    id: 'advanced', label: 'نمادهای پیشرفته', latexOnly: true,
    keys: [
      { label: '∑', title: 'سیگما', latex: '\\sum_{i=1}^{n} a_i', wide: true }, { label: '∏', title: 'حاصل‌ضرب', latex: '\\prod_{i=1}^{n} a_i', wide: true },
      { label: '∫', title: 'انتگرال', latex: '\\int_{a}^{b} f(x)\\,dx', wide: true }, { label: 'lim', latex: '\\lim_{x \\to 0}', wide: true },
      { label: '∞', latex: '\\infty ' }, { label: '⇒', latex: '\\Rightarrow ' }, { label: '⇔', latex: '\\Leftrightarrow ' },
      { label: '→', latex: '\\to ' }, { label: '±', latex: '\\pm ' }, { label: '∓', latex: '\\mp ' },
      { label: 'C(n,k)', latex: '\\binom{n}{k}' }, { label: 'x̄', latex: '\\bar{x}' }, { label: 'x̂', latex: '\\hat{x}' },
      { label: 'کسر مرکب', latex: '\\frac{\\frac{a}{b}}{c}', wide: true },
      { label: 'دستگاه دو معادله', latex: '\\begin{cases} 2x + y = 7 \\\\ x - y = 1 \\end{cases}', wide: true },
      { label: 'تابع چندضابطه', latex: 'f(x)=\\begin{cases} x^2 & x \\ge 0 \\\\ -x & x < 0 \\end{cases}', wide: true }
    ]
  }
];

const OPERATIONS: { id: string; label: string; run: (input: string) => Calculation; primary?: boolean }[] = [
  { id: 'calculate', label: 'محاسبه', run: calculate, primary: true },
  { id: 'simplify', label: 'ساده‌سازی', run: simplifyExpression },
  { id: 'expand', label: 'بسط', run: expandExpression },
  { id: 'factor', label: 'تجزیه', run: factorExpressionResult },
  { id: 'derivative', label: 'مشتق نسبت به x', run: (input) => derivativeExpression(input, 'x') }
];

const MATH_EXAMPLES = ['2/3 + 1/6', '(x^2 - 1)/(x - 1)', '(x + 1)^2 - x^2', 'x^2 - 5x + 6', 'x^3 + 2x', 'sqrt(2)', 'det([[1,2],[3,4]])', '|-7| + 3'];
const LATEX_EXAMPLES = ['\\frac{a+b}{2}', '\\sqrt[3]{x^2+1}', '\\begin{bmatrix}1&2\\\\3&4\\end{bmatrix}', '\\sum_{i=1}^{n} i', '\\int_{0}^{1} x^2\\,dx', '\\left[1, 3\\right)'];

function operationLabel(id: string): string {
  return OPERATIONS.find((op) => op.id === id)?.label ?? id;
}

export function ExpressionsTab() {
  const { state, update, notify, persian, addBoardFormula } = useApp();
  const expr = state.expressions;
  const mathRef = useRef<HTMLTextAreaElement>(null);
  const latexRef = useRef<HTMLTextAreaElement>(null);
  const [group, setGroup] = useState('basic');

  const currentValue = expr.mode === 'math' ? expr.input : expr.latexInput;
  const visibleGroups = KEY_GROUPS.filter((g) => !(g.latexOnly && expr.mode !== 'latex'));
  const activeGroup = visibleGroups.find((g) => g.id === group) ?? visibleGroups[0];

  const previewTex = useMemo(() => {
    if (expr.mode === 'latex') return expr.latexInput || '\\square';
    const value = expr.input.trim();
    if (!value) return '\\square';
    try {
      if (value.includes('=')) return value.split('=').map((side) => parseMath(side).toTex({ implicit: 'hide' })).join(' = ');
      return parseMath(value).toTex({ implicit: 'hide', parenthesis: 'auto' });
    } catch (error) {
      return `\\text{${mathErrorMessage(error)}}`;
    }
  }, [expr.input, expr.latexInput, expr.mode]);

  const previewInvalid = useMemo(() => {
    const value = expr.mode === 'math' ? expr.input : expr.latexInput;
    if (!value.trim()) return false;
    if (expr.mode === 'latex') return false;
    try {
      const sides = value.includes('=') ? value.split('=') : [value];
      sides.forEach((side) => parseMath(side));
      return sides.length > 2;
    } catch {
      return true;
    }
  }, [expr.input, expr.latexInput, expr.mode]);

  const setExpr = (next: ExpressionsState) => update({ expressions: next });

  const snapshot = (): ExpressionSnapshot => ({
    input: expr.input, latexInput: expr.latexInput, mode: expr.mode, result: expr.result
  });

  const pushAndSet = (patch: Partial<ExpressionsState>) => {
    setExpr({
      ...expr, ...patch,
      past: [...expr.past.slice(-29), snapshot()],
      future: []
    });
  };

  const handleTextChange = (value: string) => {
    if (expr.mode === 'math') setExpr({ ...expr, input: value, result: null, error: null });
    else setExpr({ ...expr, latexInput: value, error: null });
  };

  const switchMode = (mode: 'math' | 'latex') => {
    setExpr({ ...expr, mode, error: null, result: null });
    setGroup(mode === 'latex' ? 'sets' : 'basic');
  };

  const insertKey = (key: KeyDef) => {
    const snippet = expr.mode === 'math' ? key.math : key.latex;
    if (snippet === undefined) return;
    const field = expr.mode === 'math' ? mathRef.current : latexRef.current;
    const value = expr.mode === 'math' ? expr.input : expr.latexInput;
    const start = field?.selectionStart ?? value.length;
    const end = field?.selectionEnd ?? value.length;
    const nextValue = value.slice(0, start) + snippet + value.slice(end);
    const cursor = start + snippet.length - (key.back ?? 0);
    handleTextChange(nextValue);
    requestAnimationFrame(() => {
      const target = expr.mode === 'math' ? mathRef.current : latexRef.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(cursor, cursor);
    });
  };

  const runOperation = (opId: string) => {
    if (expr.mode !== 'math') return;
    const input = expr.input.trim();
    if (!input) { setExpr({ ...expr, error: 'برای انجام عملیات، ابتدا یک عبارت ریاضی بنویس.', result: null }); return; }
    const op = OPERATIONS.find((item) => item.id === opId);
    if (!op) return;
    try {
      const calc = op.run(input);
      const result: ExpressionResult = { operation: op.label, input, text: calc.text, tex: calc.tex };
      const item: ExpressionHistoryItem = { ...result, id: uid('hist'), time: Date.now() };
      setExpr({
        ...expr, result, error: null,
        past: [...expr.past.slice(-29), snapshot()],
        future: [],
        history: [item, ...expr.history].slice(0, 40)
      });
    } catch (error) {
      setExpr({ ...expr, result: null, error: error instanceof Error ? error.message : mathErrorMessage(error) });
    }
  };

  const undo = () => {
    const previous = expr.past[expr.past.length - 1];
    if (!previous) return;
    setExpr({
      ...expr,
      past: expr.past.slice(0, -1),
      future: [snapshot(), ...expr.future].slice(0, 30),
      input: previous.input, latexInput: previous.latexInput, mode: previous.mode,
      result: previous.result, error: null
    });
  };

  const redo = () => {
    const next = expr.future[0];
    if (!next) return;
    setExpr({
      ...expr,
      future: expr.future.slice(1),
      past: [...expr.past, snapshot()].slice(-30),
      input: next.input, latexInput: next.latexInput, mode: next.mode,
      result: next.result, error: null
    });
  };

  const clearInput = () => {
    if (expr.mode === 'math') pushAndSet({ input: '', result: null, error: null });
    else setExpr({ ...expr, latexInput: '', error: null });
    requestAnimationFrame(() => (expr.mode === 'math' ? mathRef.current : latexRef.current)?.focus());
  };

  const chooseExample = (example: string) => {
    if (expr.mode === 'math') setExpr({ ...expr, input: example, result: null, error: null });
    else setExpr({ ...expr, latexInput: example, error: null });
  };

  const copyResult = async (result: ExpressionResult) => {
    try {
      await navigator.clipboard.writeText(result.tex);
      notify('فرمول LaTeX در حافظه کپی شد.', 'success');
    } catch {
      notify('کپی کردن ممکن نشد؛ متن نتیجه را دستی انتخاب کن.', 'info');
    }
  };

  const resultAddable = expr.result ? /^[0-9a-zA-Z+\-*/^().,\[\]\s]+$/.test(expr.result.text) : false;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      const target = e.target as HTMLElement | null;
      const inField = target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT';
      if (!inField) return;
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if (key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="tab-panel expr-tab">
      <div className="page-heading">
        <div>
          <h1>عبارت‌های ریاضی</h1>
          <p>عبارت را با صفحه‌کلید بصری بساز، به شکل ریاضی ببین و ساده، بسط، تجزیه یا مشتق‌گیری کن.</p>
        </div>
        <div className="heading-stats">
          <span><CheckCircle2 size={16} /> نمایش چپ‌به‌راست فرمول‌ها</span>
          <span><Sparkles size={16} /> کسرها به‌صورت عمودی</span>
        </div>
      </div>

      <div className="expr-layout">
        <div className="expr-main">
          <section className="card">
            <div className="card-head">
              <div className="segmented segmented-sm">
                <button type="button" className={expr.mode === 'math' ? 'active' : ''} onClick={() => switchMode('math')}>حالت محاسبه</button>
                <button type="button" className={expr.mode === 'latex' ? 'active' : ''} onClick={() => switchMode('latex')}>حالت نمایش LaTeX</button>
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn-ghost btn-sm" onClick={undo} disabled={!expr.past.length} title="واگرد (Ctrl+Z)"><Undo2 size={16} /> واگرد</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={redo} disabled={!expr.future.length} title="ازنو (Ctrl+Y)"><Redo2 size={16} /> ازنو</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearInput}><Trash2 size={16} /> پاک کردن</button>
              </div>
            </div>

            <label className="input-label" htmlFor="expr-input">
              {expr.mode === 'math' ? 'عبارت ریاضی (با حروف لاتین، ارقام فارسی هم پذیرفته می‌شود)' : 'کد LaTeX را بنویس یا با صفحه‌کلید بساز'}
            </label>
            <textarea
              id="expr-input"
              key={expr.mode}
              ref={expr.mode === 'math' ? mathRef : latexRef}
              className="math-textarea"
              dir="ltr"
              rows={3}
              spellCheck={false}
              value={currentValue}
              onChange={(e) => handleTextChange(e.target.value)}
              onKeyDown={(e) => {
                if (expr.mode === 'math' && e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  runOperation('calculate');
                }
              }}
              placeholder={expr.mode === 'math' ? 'مثال: 2/3 + 1/6  یا  (x+1)^2 - x^2' : 'مثال: \\frac{a+b}{2}'}
              aria-label="ورودی عبارت ریاضی"
            />

            <div className="example-row">
              <span className="example-label">نمونه‌ها:</span>
              {(expr.mode === 'math' ? MATH_EXAMPLES : LATEX_EXAMPLES).map((example) => (
                <button key={example} type="button" className="example-chip" dir="ltr" onClick={() => chooseExample(example)}>{example}</button>
              ))}
            </div>

            {expr.mode === 'math' ? (
              <div className="operation-bar">
                {OPERATIONS.map((op) => (
                  <button key={op.id} type="button" className={`btn ${op.primary ? 'btn-primary' : 'btn-soft'}`} onClick={() => runOperation(op.id)}>
                    {op.primary ? <Calculator size={17} /> : <Sigma size={16} />} {op.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="info-banner">
                <AlertCircle size={17} />
                <span>در حالت نمایش LaTeX، فرمول فقط حروف‌چینی می‌شود. برای محاسبه، ساده‌سازی و مشتق‌گیری، حالت «محاسبه» را انتخاب کن.</span>
              </div>
            )}

            {expr.error && (
              <div className="error-banner" role="alert"><AlertCircle size={17} /><span>{expr.error}</span></div>
            )}
          </section>

          <div className="expr-result-grid">
            <section className="card preview-card">
              <div className="card-title-row">
                <h2>پیش‌نمایش فرمول</h2>
                <span className={`badge ${previewInvalid ? 'badge-danger' : 'badge-ok'}`}>{previewInvalid ? 'ساختار ناتمام' : 'آماده نمایش'}</span>
              </div>
              <div className={`formula-stage ${previewInvalid ? 'formula-invalid' : ''}`}>
                {expr.mode === 'latex' || !expr.input.trim() ? <MathText tex={previewTex} block /> : <MathText expr={expr.input} block />}
              </div>
              <p className="hint-text formula-note">فرمول همیشه چپ‌به‌راست نمایش داده می‌شود و در کادر خودش می‌ماند؛ حتی وقتی متن صفحه فارسی و راست‌به‌چپ است.</p>
            </section>

            <section className="card result-card">
              <div className="card-title-row">
                <h2>نتیجه عملیات</h2>
                {expr.result && <span className="badge badge-primary">{expr.result.operation}</span>}
              </div>
              {expr.result ? (
                <>
                  <div className="result-source" dir="ltr">{expr.result.input}</div>
                  <div className="formula-stage result-stage">
                    <MathText tex={expr.result.tex} block />
                  </div>
                  <div className="result-text" dir="ltr">{expr.result.text}</div>
                  <div className="btn-row result-actions">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void copyResult(expr.result!); }}><Copy size={15} /> کپی LaTeX</button>
                    {resultAddable && (
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => addBoardFormula(expr.result!.text, expr.result!.operation)}><Plus size={15} /> افزودن به تخته</button>
                    )}
                  </div>
                </>
              ) : (
                <div className="empty-state compact">
                  <div className="empty-icon"><Calculator size={24} /></div>
                  <strong>هنوز نتیجه‌ای ساخته نشده است</strong>
                  <span>یکی از دکمه‌های «محاسبه»، «ساده‌سازی»، «بسط»، «تجزیه» یا «مشتق» را بزن.</span>
                </div>
              )}
            </section>
          </div>
        </div>

        <aside className="expr-aside">
          <section className="card keyboard-card">
            <div className="card-title-row">
              <h2>صفحه‌کلید ریاضی</h2>
              <span className="badge badge-neutral">{expr.mode === 'math' ? 'درج در حالت محاسبه' : 'درج LaTeX'}</span>
            </div>
            <div className="keyboard-groups" role="tablist" aria-label="گروه‌های صفحه‌کلید ریاضی">
              {visibleGroups.map((g) => (
                <button key={g.id} type="button" role="tab" aria-selected={activeGroup.id === g.id} className={`group-tab ${activeGroup.id === g.id ? 'active' : ''}`} onClick={() => setGroup(g.id)}>
                  {g.label}
                </button>
              ))}
            </div>
            <div className="calc-keys">
              {activeGroup.keys.filter((key) => expr.mode === 'math' ? key.math !== undefined : key.latex !== undefined).map((key, index) => (
                <button
                  key={`${activeGroup.id}-${index}-${key.label}`}
                  type="button"
                  className={`calc-key ${key.wide ? 'wide' : ''} ${key.accent ? `key-${key.accent}` : ''}`}
                  onClick={() => insertKey(key)}
                  title={key.title ?? key.label}
                >
                  {key.label}
                </button>
              ))}
            </div>
            <p className="hint-text keyboard-hint">
              {expr.mode === 'math'
                ? 'مکان‌نما پس از درج داخل پرانتز می‌رود. مثال: کلید a/b را بزن، صورت را بنویس، بعد با کلید → به مخرج برو. برای توان و ریشه هم همین‌طور است.'
                : 'در حالت LaTeX می‌توانی همه نمادها مثل مجموعه، بازه، سیگما و انتگرال را با یک کلیک درج کنی.'}
            </p>
          </section>

          <section className="card history-card">
            <div className="card-title-row">
              <h2><Clock size={17} /> تاریخچه محاسبه‌ها</h2>
              {expr.history.length > 0 && (
                <button type="button" className="link-btn" onClick={() => setExpr({ ...expr, history: [] })}>پاک کردن تاریخچه</button>
              )}
            </div>
            {expr.history.length === 0 ? (
              <p className="hint-text">نتیجه عملیات‌ها اینجا ذخیره می‌شود تا بعداً دوباره استفاده کنی.</p>
            ) : (
              <ul className="history-list">
                {expr.history.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button" className="history-item"
                      onClick={() => setExpr({ ...expr, mode: 'math', input: item.input, result: { operation: item.operation, input: item.input, text: item.text, tex: item.tex }, error: null, past: [...expr.past.slice(-29), snapshot()], future: [] })}
                    >
                      <span className="history-op">{item.operation}</span>
                      <span className="history-input" dir="ltr">{item.input}</span>
                      <span className="history-result" dir="ltr">{item.text}</span>
                      <ChevronLeft size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
