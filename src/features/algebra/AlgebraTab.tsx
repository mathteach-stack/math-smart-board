import { useEffect, useMemo, useState } from 'react';
import {
  Scale, Play, Pause, StepForward, StepBack, RotateCcw, Sparkles, AlertCircle,
  CheckCircle2, Plus, ListChecks, Lightbulb, SkipForward
} from 'lucide-react';
import { useApp } from '../../context';
import type { AlgebraState } from '../../types';
import { solveEquation, type Solution, type SolutionStep } from '../../lib/algebra';
import { MathText } from '../../components/MathText';

interface Preset {
  label: string;
  equation: string;
  hint: string;
}

const PRESETS: Preset[] = [
  { label: '۲x + ۳ = ۱۱', equation: '2x + 3 = 11', hint: 'معادله خطی با جواب ۴' },
  { label: '۳(x − ۱) = ۱۲', equation: '3(x - 1) = 12', hint: 'پرانتز و ضرب توزیعی' },
  { label: 'x² − ۵x + ۶ = ۰', equation: 'x^2 - 5x + 6 = 0', hint: 'درجه دوم با دو جواب' },
  { label: 'x² − ۲ = ۰', equation: 'x^2 - 2 = 0', hint: 'جواب‌های رادیکالی' },
  { label: 'x² + ۲x + ۱ = ۰', equation: 'x^2 + 2x + 1 = 0', hint: 'جواب تکراری' },
  { label: 'x² + ۱ = ۰', equation: 'x^2 + 1 = 0', hint: 'بدون جواب حقیقی' },
  { label: 'x/2 + ۱ = ۳', equation: 'x/2 + 1 = 3', hint: 'معادله کسری خطی' }
];

const KIND_LABELS: Record<string, string> = {
  original: 'شروع', moveConstant: 'حذف ثابت', moveVariable: 'جمع‌آوری متغیر', divide: 'تقسیم',
  answer: 'جواب', standard: 'شکل استاندارد', discriminant: 'مبیّن', formula: 'فرمول ریشه‌ها', simplify: 'ساده‌سازی'
};

function splitSides(step: SolutionStep): [string, string] | null {
  if (!step.equation || step.equation.split('=').length !== 2) return null;
  const [left, right] = step.equation.split('=');
  if (!left.trim() || !right.trim()) return null;
  return [left.trim(), right.trim()];
}

export function AlgebraTab() {
  const { state, update, notify, goToTab, animateEquation, addBoardFormula } = useApp();
  const algebra = state.algebra;
  const solution = algebra.solution;
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const setAlgebra = (next: AlgebraState) => update({ algebra: next });

  useEffect(() => {
    setStepIndex(0);
    setPlaying(false);
  }, [algebra.solution]);

  useEffect(() => {
    if (!playing || !solution) return;
    if (stepIndex >= solution.steps.length - 1) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setStepIndex((i) => Math.min(solution.steps.length - 1, i + 1)), 1400);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, solution]);

  const step = solution?.steps[Math.min(stepIndex, (solution?.steps.length ?? 1) - 1)];
  const sides = step ? splitSides(step) : null;
  const isLast = Boolean(solution && stepIndex >= solution.steps.length - 1);

  const solve = () => {
    const left = algebra.left.trim();
    const right = algebra.right.trim();
    if (!left || !right) {
      setAlgebra({ ...algebra, solution: null, error: 'هر دو طرف معادله را پر کن؛ مثلاً 2x + 3 = 11.' });
      return;
    }
    try {
      const result = solveEquation(`${left} = ${right}`);
      setAlgebra({ left, right, solution: result, error: null });
      notify(result.kind === 'linear' ? 'معادله خطی حل شد. مراحل را یکی‌یکی ببین.' : 'معادله درجه دوم حل شد. مراحل را یکی‌یکی ببین.', 'success');
    } catch (error) {
      setAlgebra({ ...algebra, solution: null, error: error instanceof Error ? error.message : 'حل معادله ممکن نشد.' });
    }
  };

  const choosePreset = (preset: Preset) => {
    const [left, right] = preset.equation.split('=');
    setAlgebra({ left: left.trim(), right: right.trim(), solution: null, error: null });
  };

  const changeSide = (side: 'left' | 'right', value: string) => {
    setAlgebra({ ...algebra, [side]: value, solution: null, error: null });
  };

  const alternativeNote = useMemo(() => {
    if (!solution) return '';
    if (solution.kind === 'quadratic') {
      return 'روش جایگزین: اگر بتوان دو عدد پیدا کرد که حاصل‌ضربشان a×c و مجموعشان b باشد، می‌توان معادله را با تجزیه حل کرد. فرمول ریشه‌ها همیشه کار می‌کند.';
    }
    if (solution.kind === 'linear') {
      return 'روش جایگزین: می‌توانی همه جملات دارای x را در یک طرف و عددها را در طرف دیگر جمع کنی، سپس دو طرف را بر ضریب x تقسیم کنی.';
    }
    return 'برای بررسی درستی، یک مقدار دلخواه را در دو طرف معادله جای‌گذاری کن.';
  }, [solution]);

  const addAnswerToBoard = () => {
    if (!solution) return;
    if (solution.kind !== 'linear') {
      notify('برای افزودن جواب به تخته، از دکمه «نمایش در انیمیشن» یا نوشتن دستی فرمول استفاده کن.', 'info');
      return;
    }
    addBoardFormula(solution.answer, 'جواب معادله');
  };

  return (
    <div className="tab-panel algebra-tab">
      <div className="page-heading">
        <div>
          <h1>جبر و معادله</h1>
          <p>معادله خطی یا درجه دوم را وارد کن و ببین هر عملیات چگونه دو طرف ترازو را متعادل نگه می‌دارد.</p>
        </div>
        <div className="heading-stats">
          <span><CheckCircle2 size={16} /> حل مرحله‌به‌مرحله</span>
          <span><Sparkles size={16} /> جواب رادیکالی دقیق</span>
        </div>
      </div>

      <div className="algebra-layout">
        <div className="algebra-main">
          <section className="card">
            <div className="card-title-row">
              <h2><Scale size={19} /> معادله را بنویس</h2>
              <span className="badge badge-neutral">یک‌متغیره • درجه ۱ یا ۲</span>
            </div>
            <div className="equation-input-row">
              <div className="equation-side">
                <label htmlFor="alg-left">طرف چپ</label>
                <input
                  id="alg-left" className="input math-input" dir="ltr" value={algebra.left} spellCheck={false}
                  onChange={(e) => changeSide('left', e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') solve(); }}
                  placeholder="2x + 3"
                />
                {algebra.left.trim() ? <MathText expr={algebra.left} /> : <MathText tex={'\\square'} />}
              </div>
              <div className="equals-sign" aria-hidden="true">=</div>
              <div className="equation-side">
                <label htmlFor="alg-right">طرف راست</label>
                <input
                  id="alg-right" className="input math-input" dir="ltr" value={algebra.right} spellCheck={false}
                  onChange={(e) => changeSide('right', e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') solve(); }}
                  placeholder="11"
                />
                {algebra.right.trim() ? <MathText expr={algebra.right} /> : <MathText tex={'\\square'} />}
              </div>
              <button type="button" className="btn btn-primary btn-solve" onClick={solve}><Sparkles size={18} /> حل معادله</button>
            </div>
            {algebra.error && <div className="error-banner" role="alert"><AlertCircle size={17} /><span>{algebra.error}</span></div>}
            <p className="hint-text">
              نمونه‌های قابل قبول: <span dir="ltr">2x + 3 = 11</span> ، <span dir="ltr">3(x - 1) = 12</span> ، <span dir="ltr">x^2 - 5x + 6 = 0</span> ، <span dir="ltr">x/2 + 1 = 3</span>. ارقام فارسی هم پذیرفته می‌شوند.
            </p>
          </section>

          {solution && step ? (
            <section className="card solution-card">
              <div className="solution-head">
                <div>
                  <span className="eyebrow">مرحله {stepIndex + 1} از {solution.steps.length}</span>
                  <h2 key={`title-${stepIndex}`} className="step-title">{step.title}</h2>
                </div>
                <div className="step-nav">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPlaying(false); setStepIndex(0); }} disabled={stepIndex === 0} title="بازگشت به مرحله اول"><RotateCcw size={16} /> شروع</button>
                  <button type="button" className="icon-btn icon-btn-bordered" onClick={() => { setPlaying(false); setStepIndex((i) => Math.max(0, i - 1)); }} disabled={stepIndex === 0} title="مرحله قبل" aria-label="مرحله قبل"><StepBack size={18} /></button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setPlaying((p) => !p)} disabled={isLast && !playing}>
                    {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? 'توقف' : 'پخش خودکار'}
                  </button>
                  <button type="button" className="icon-btn icon-btn-bordered" onClick={() => { setPlaying(false); setStepIndex((i) => Math.min(solution.steps.length - 1, i + 1)); }} disabled={isLast} title="مرحله بعد" aria-label="مرحله بعد"><StepForward size={18} /></button>
                </div>
              </div>

              <div className="step-timeline" aria-hidden="true">
                {solution.steps.map((s, i) => (
                  <button
                    key={`${s.kind}-${i}`} type="button"
                    className={`timeline-dot ${i < stepIndex ? 'done' : ''} ${i === stepIndex ? 'current' : ''}`}
                    onClick={() => { setPlaying(false); setStepIndex(i); }}
                    title={`${i + 1}. ${s.title}`}
                    aria-label={`رفتن به مرحله ${i + 1}: ${s.title}`}
                  >
                    <span>{i + 1}</span>
                  </button>
                ))}
              </div>

              <div className="balance-stage">
                <div className="balance-beam" key={`beam-${stepIndex}`}>
                  <div className="beam-bar" />
                  <div className="beam-pivot"><Scale size={22} /></div>
                </div>
                {sides ? (
                  <div className="balance-sides" key={`sides-${stepIndex}`}>
                    <div className="balance-pan left-pan">
                      <span className="pan-label">طرف چپ</span>
                      <MathText expr={sides[0]} block />
                    </div>
                    <div className="balance-eq">=</div>
                    <div className="balance-pan right-pan">
                      <span className="pan-label">طرف راست</span>
                      <MathText expr={sides[1]} block />
                    </div>
                  </div>
                ) : (
                  <div className="balance-formula" key={`formula-${stepIndex}`}>
                    <MathText tex={step.tex} block />
                  </div>
                )}
                <p className="balance-caption" key={`caption-${stepIndex}`}>
                  <CheckCircle2 size={16} /> {step.note}
                </p>
              </div>

              {isLast && (
                <div className="answer-banner" role="status">
                  <div>
                    <span className="answer-label">{solution.kind === 'contradiction' || solution.kind === 'identity' ? 'نتیجه' : 'جواب نهایی'}</span>
                    <MathText tex={solution.answerTex} block />
                  </div>
                  <div className="btn-row">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => animateEquation(`${algebra.left} = ${algebra.right}`)}><Play size={16} /> نمایش در انیمیشن</button>
                    {solution.kind === 'linear' && (
                      <button type="button" className="btn btn-soft btn-sm" onClick={addAnswerToBoard}><Plus size={16} /> افزودن به تخته</button>
                    )}
                  </div>
                </div>
              )}

              <div className="solution-footer">
                <div className="step-map">
                  {solution.steps.map((s, i) => (
                    <button
                      key={`map-${s.kind}-${i}`} type="button"
                      className={`step-chip ${i === stepIndex ? 'active' : ''} ${i < stepIndex ? 'done' : ''}`}
                      onClick={() => { setPlaying(false); setStepIndex(i); }}
                    >
                      <span>{i + 1}</span>{KIND_LABELS[s.kind] ?? s.title}
                    </button>
                  ))}
                </div>
                <button
                  type="button" className="btn btn-ghost btn-sm" onClick={() => { setPlaying(false); setStepIndex(solution.steps.length - 1); }}
                  disabled={isLast} title="رفتن به مرحله جواب"
                >
                  <SkipForward size={16} /> نمایش جواب نهایی
                </button>
              </div>
            </section>
          ) : (
            <section className="card">
              <div className="empty-state">
                <div className="empty-icon"><Scale size={28} /></div>
                <strong>آماده حل معادله</strong>
                <span>معادله را بنویس و «حل معادله» را بزن. هر مرحله، دو طرف را متعادل نگه می‌دارد و تغییر را نشان می‌دهد.</span>
              </div>
            </section>
          )}
        </div>

        <aside className="algebra-aside">
          <section className="card">
            <div className="card-title-row"><h2><ListChecks size={18} /> نمونه‌های آماده</h2></div>
            <div className="preset-list">
              {PRESETS.map((preset) => (
                <button key={preset.equation} type="button" className="preset-btn" onClick={() => choosePreset(preset)}>
                  <MathText expr={preset.equation} />
                  <span>{preset.hint}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="card tips-card">
            <div className="card-title-row"><h2><Lightbulb size={18} /> نکته آموزشی</h2></div>
            <p>{alternativeNote || 'هر عملیات ریاضی را که روی یک طرف معادله انجام دهی، باید دقیقاً روی طرف دیگر هم انجام دهی تا تساوی حفظ شود.'}</p>
            <ul className="tips-list">
              <li>با «مرحله بعد» و «مرحله قبل» می‌توانی کلاس را قدم‌به‌قدم همراه کنی.</li>
              <li>در حالت دانش‌آموز، جواب نهایی تا رسیدن به آخرین مرحله نمایش داده نمی‌شود.</li>
              <li>برای بررسی پاسخ دانش‌آموز، از دستیار هوشمند عبارت «بررسی پاسخ: معادله ، مقدار» را استفاده کن.</li>
            </ul>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => goToTab('assistant')}>رفتن به دستیار هوشمند</button>
          </section>
        </aside>
      </div>
    </div>
  );
}
