import { useEffect, useMemo, useState } from 'react';
import {
  Scale, Sparkles, Play, Pause, RotateCcw, ChevronRight, ChevronLeft, Info, Layers, Plus
} from 'lucide-react';
import { useApp } from '../../context';
import { MathText } from '../../components/MathText';
import { buildBalanceSolution, analyzeExpression, polyTiles, polyValue, type BalanceSolution, type ExpressionAnalysis } from '../../lib/visualAlgebra';
import { equationToTex } from '../../lib/algebra';
import { GroupedTileBoard, TileBoard, describeTiles } from './TileModel';
import { AreaModel } from './AreaModel';
import { toPersianDigits } from '../../lib/digits';

const EQUATION_PRESETS = ['2(x + 3) = 14', '5x - 2 = 3x + 8', '-x + 4 = 1', '2x + 3 = 2x + 5', 'x^2 - 5x + 6 = 0'];
const EXPR_PRESETS = ['(x + 2)(x + 3)', '2x + 3', 'x^2 + 4x + 4', 'x^2 - 1', '3(x + 2)'];

type ViewMode = 'all' | 'symbolic' | 'numeric' | 'geometric';

function StepList({ solution, step, onSelect }: { solution: BalanceSolution; step: number; onSelect: (i: number) => void }) {
  return (
    <ol className="va-step-list">
      {solution.steps.map((s, i) => (
        <li key={i}>
          <button
            type="button"
            className={`va-step-item ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}
            onClick={() => onSelect(i)}
          >
            <span className="va-step-num">{toPersianDigits(String(i + 1))}</span>
            <span className="va-step-text">
              <strong>{s.title}</strong>
              <span className="va-step-eq" dir="ltr">{s.equation.replace(/\*/g, '')}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function EquationLab() {
  const { persian, addBoardFormula, animateEquation, goToTab } = useApp();
  const [equation, setEquation] = useState('2(x + 3) = 14');
  const [applied, setApplied] = useState('2(x + 3) = 14');
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<ViewMode>('all');

  const { result, error } = useMemo<{ result: BalanceSolution | null; error: string | null }>(() => {
    try {
      return { result: buildBalanceSolution(applied), error: null };
    } catch (err) {
      return { result: null, error: err instanceof Error ? err.message : 'ساخت مدل بصری برای این معادله ممکن نشد.' };
    }
  }, [applied]);

  const steps = result?.steps ?? [];
  const lastIndex = Math.max(0, steps.length - 1);
  const current = steps[Math.min(step, lastIndex)];
  const isFinal = Boolean(result && steps.length > 0 && Math.min(step, lastIndex) === lastIndex && current?.highlight === 'answer');

  useEffect(() => {
    if (!playing || !result) return;
    if (step >= lastIndex) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setStep((s) => Math.min(lastIndex, s + 1)), 2100);
    return () => window.clearTimeout(timer);
  }, [playing, step, lastIndex, result]);

  const apply = (value?: string) => {
    const next = (value ?? equation).trim();
    if (!next) return;
    setEquation(next);
    setApplied(next);
    setStep(0);
    setPlaying(false);
  };

  const F = (v: number) => {
    const text = Number.isInteger(v) ? String(v) : String(Number(v.toFixed(3)));
    return persian ? toPersianDigits(text) : text;
  };

  const leftTiles = current ? polyTiles(current.left) : { x2: 0, x: 0, unit: 0 };
  const rightTiles = current ? polyTiles(current.right) : { x2: 0, x: 0, unit: 0 };
  const root = result?.roots[0];

  return (
    <>
      <section className="card va-input-card">
        <div className="card-title-row">
          <h2><Scale size={19} /> معادله را وارد کن تا ترازو و کاشی‌های جبری ساخته شوند</h2>
          <span className="badge badge-ok">مرحله‌به‌مرحله و متحرک</span>
        </div>
        <div className="va-input-row">
          <input
            className={`input math-input ${error ? 'invalid' : ''}`}
            dir="ltr"
            value={equation}
            onChange={(e) => setEquation(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') apply(); }}
            placeholder="2(x + 3) = 14"
            aria-label="معادله برای نمایش بصری"
          />
          <button type="button" className="btn btn-primary" onClick={() => apply()}><Sparkles size={17} /> حل و نمایش</button>
        </div>
        <div className="preset-chips">
          <span className="example-label">نمونه‌ها:</span>
          {EQUATION_PRESETS.map((p) => (
            <button key={p} type="button" className={`example-chip ${applied === p ? 'active' : ''}`} dir="ltr" onClick={() => apply(p)}>{p}</button>
          ))}
        </div>
        {error && <div className="error-banner"><Info size={17} /><span>{error}</span></div>}
      </section>

      {result && current && (
        <>
          <section className="card va-balance-card">
            <div className="card-title-row">
              <h2><Scale size={19} /> ترازوی معادله</h2>
              <div className="segmented segmented-sm" role="tablist" aria-label="نوع نمایش">
                {([
                  ['all', 'همه'],
                  ['symbolic', 'جبری'],
                  ['numeric', 'عددی'],
                  ['geometric', 'هندسی']
                ] as [ViewMode, string][]).map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>{label}</button>
                ))}
              </div>
            </div>

            <div className="va-equation-display">
              {result.steps[0]?.highlight === 'distribute' ? (
                <div className="va-original-eq" dir="ltr">{result.original.replace(/\*/g, '')}</div>
              ) : null}
              <MathText tex={equationToTex(result.original)} block className="va-big-math" />
            </div>

            {(view === 'all' || view === 'geometric') && (
              <div className="balance-stage va-stage">
                <div className="balance-beam" key={step}>
                  <div className="beam-bar" />
                  <div className="beam-pivot"><Scale size={20} /></div>
                </div>
                <div className="balance-sides" key={`pans-${step}`}>
                  <div className="balance-pan left-pan va-pan">
                    <span className="pan-label">طرف چپ</span>
                    {current.highlight === 'distribute' && result.groupedLeft ? (
                      <GroupedTileBoard factor={result.groupedLeft.factor} x2={result.groupedLeft.inner[2] ?? 0} x={result.groupedLeft.inner[1] ?? 0} unit={result.groupedLeft.inner[0] ?? 0} size={16} />
                    ) : current.highlight === 'distribute' && result.groupedRight ? (
                      <GroupedTileBoard factor={result.groupedRight.factor} x2={result.groupedRight.inner[2] ?? 0} x={result.groupedRight.inner[1] ?? 0} unit={result.groupedRight.inner[0] ?? 0} size={16} />
                    ) : (
                      <TileBoard x2={leftTiles.x2} x={leftTiles.x} unit={leftTiles.unit} size={current.highlight === 'distribute' ? 15 : 18} />
                    )}
                    <code className="va-pan-code" dir="ltr">{current.equation.split('=')[0].trim()}</code>
                  </div>
                  <div className="balance-eq">=</div>
                  <div className="balance-pan right-pan va-pan">
                    <span className="pan-label">طرف راست</span>
                    {current.highlight === 'distribute' && result.groupedRight ? (
                      <GroupedTileBoard factor={result.groupedRight.factor} x2={result.groupedRight.inner[2] ?? 0} x={result.groupedRight.inner[1] ?? 0} unit={result.groupedRight.inner[0] ?? 0} size={16} />
                    ) : (
                      <TileBoard x2={rightTiles.x2} x={rightTiles.x} unit={rightTiles.unit} size={current.highlight === 'distribute' ? 15 : 18} />
                    )}
                    <code className="va-pan-code" dir="ltr">{current.equation.split('=')[1]?.trim() ?? ''}</code>
                  </div>
                </div>
                <p className="balance-caption" key={`cap-${step}`}><Info size={16} /><span><strong>{current.title}:</strong> {current.note}</span></p>
                {current.highlight === 'distribute' && (
                  <div className="va-distribute-note">
                    <span className="badge badge-warm">پخش ضرب</span>
                    <span>هر پرانتز یک گروه است؛ با ضرب ضریب بیرون، تعداد میله‌ها و مربع‌ها چند برابر می‌شود.</span>
                  </div>
                )}
              </div>
            )}

            {(view === 'all' || view === 'symbolic') && (
              <div className="va-representation">
                <span className="badge badge-primary">نمایش جبری</span>
                <MathText tex={current.tex} block />
              </div>
            )}

            {(view === 'all' || view === 'numeric') && (
              <div className="va-representation">
                <span className="badge badge-primary">نمایش عددی</span>
                {typeof root === 'number' ? (
                  <p className="va-numeric-text">
                    با جای‌گذاری {result.variable} = {F(root)}: طرف چپ = <strong>{F(polyValue(current.left, root))}</strong> و طرف راست = <strong>{F(polyValue(current.right, root))}</strong>؛ دو کفه برابر می‌مانند.
                  </p>
                ) : (
                  <p className="va-numeric-text">این معادله جواب عددی ندارد؛ برای دیدن بررسی، معادله‌ای با جواب مشخص وارد کن.</p>
                )}
              </div>
            )}

            {(view === 'all' || view === 'geometric') && (
              <div className="va-representation">
                <span className="badge badge-primary">مدل کاشی‌ها</span>
                <p className="va-numeric-text">
                  کفه چپ: {describeTiles(leftTiles.x2, leftTiles.x, leftTiles.unit, persian)} • کفه راست: {describeTiles(rightTiles.x2, rightTiles.x, rightTiles.unit, persian)}
                </p>
                <div className="va-legend">
                  <span><i className="tile tile-x2" style={{ width: 26, height: 26, fontSize: 11 }}>x²</i> مربع x²</span>
                  <span><i className="tile tile-x" style={{ width: 36, height: 14, fontSize: 10 }}>x</i> میله x</span>
                  <span><i className="tile tile-unit" style={{ width: 20, height: 20, fontSize: 10 }}>۱</i> مربع واحد</span>
                  <span><i className="tile tile-unit neg" style={{ width: 20, height: 20, fontSize: 10 }}>−</i> منفی</span>
                </div>
              </div>
            )}

            {isFinal && (
              <div className="answer-banner va-answer">
                <div>
                  <span className="answer-label">جواب نهایی</span>
                  <MathText tex={result.answerTex} block />
                </div>
                <div className="btn-row">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => addBoardFormula(result.answer, 'جواب معادله')}><Plus size={15} /> افزودن جواب به تخته</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPlaying(false); animateEquation(result.original); }}><Play size={15} /> نمایش در انیمیشن</button>
                </div>
              </div>
            )}

            <div className="va-step-controls">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPlaying(false); setStep(0); }} title="بازگشت به مرحله اول"><RotateCcw size={16} /> شروع</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }} disabled={step === 0}><ChevronRight size={16} /> مرحله قبل</button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => { if (step >= lastIndex) setStep(0); setPlaying((p) => !p); }}
              >
                {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? 'توقف پخش' : 'پخش خودکار'}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPlaying(false); setStep((s) => Math.min(lastIndex, s + 1)); }} disabled={step >= lastIndex}>مرحله بعد <ChevronLeft size={16} /></button>
              <span className="spacer" />
              <span className="badge badge-neutral">مرحله {F(Math.min(step, lastIndex) + 1)} از {F(lastIndex + 1)}</span>
            </div>
            <input
              type="range" min={0} max={lastIndex} step={1} value={Math.min(step, lastIndex)}
              onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)); }}
              aria-label="انتخاب مرحله حل"
            />
            <div className="step-timeline va-timeline">
              {steps.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  className={`timeline-dot ${i === Math.min(step, lastIndex) ? 'current' : i < step ? 'done' : ''}`}
                  onClick={() => { setPlaying(false); setStep(i); }}
                  title={s.title}
                  aria-label={`مرحله ${i + 1}: ${s.title}`}
                >
                  {F(i + 1)}
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-title-row">
              <h2><Layers size={19} /> مراحل حل با توضیح فارسی</h2>
              <div className="btn-row">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => goToTab('algebra')}>حل‌کننده کامل معادله</button>
              </div>
            </div>
            <StepList solution={result} step={Math.min(step, lastIndex)} onSelect={(i) => { setPlaying(false); setStep(i); }} />
          </section>
        </>
      )}
    </>
  );
}

function TilesLab() {
  const { persian, addBoardFormula } = useApp();
  const [input, setInput] = useState('(x + 2)(x + 3)');
  const [applied, setApplied] = useState('(x + 2)(x + 3)');
  const [view, setView] = useState<ViewMode>('all');

  const { analysis, error } = useMemo<{ analysis: ExpressionAnalysis | null; error: string | null }>(() => {
    try {
      return { analysis: analyzeExpression(applied), error: null };
    } catch (err) {
      return { analysis: null, error: err instanceof Error ? err.message : 'این عبارت قابل نمایش نیست.' };
    }
  }, [applied]);

  const F = (v: number) => {
    const text = Number.isInteger(v) ? String(v) : String(Number(v.toFixed(3)));
    return persian ? toPersianDigits(text) : text;
  };

  const apply = (value?: string) => {
    const next = (value ?? input).trim();
    if (!next) return;
    setInput(next);
    setApplied(next);
  };

  const tiles = analysis?.poly ? polyTiles(analysis.poly) : { x2: 0, x: 0, unit: 0 };

  return (
    <>
      <section className="card va-input-card">
        <div className="card-title-row">
          <h2><Layers size={19} /> عبارت را بنویس تا با کاشی‌های جبری و مدل مساحتی ببینیم</h2>
        </div>
        <div className="va-input-row">
          <input
            className={`input math-input ${error ? 'invalid' : ''}`}
            dir="ltr"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') apply(); }}
            placeholder="(x + 2)(x + 3)"
            aria-label="عبارت جبری برای کاشی‌ها"
          />
          <button type="button" className="btn btn-primary" onClick={() => apply()}><Sparkles size={17} /> نمایش</button>
        </div>
        <div className="preset-chips">
          <span className="example-label">نمونه‌ها:</span>
          {EXPR_PRESETS.map((p) => (
            <button key={p} type="button" className={`example-chip ${applied === p ? 'active' : ''}`} dir="ltr" onClick={() => apply(p)}>{p}</button>
          ))}
        </div>
        {error && <div className="error-banner"><Info size={17} /><span>{error}</span></div>}
      </section>

      {analysis && (
        <div className="va-view-grid">
          <section className="card">
            <div className="card-title-row">
              <h2><Sparkles size={18} /> نمایش</h2>
              <div className="segmented segmented-sm">
                {([
                  ['all', 'همه'],
                  ['symbolic', 'جبری'],
                  ['numeric', 'عددی'],
                  ['geometric', 'هندسی']
                ] as [ViewMode, string][]).map(([id, label]) => (
                  <button key={id} type="button" className={view === id ? 'active' : ''} onClick={() => setView(id)}>{label}</button>
                ))}
              </div>
            </div>

            {(view === 'all' || view === 'symbolic') && (
              <div className="va-representation">
                <span className="badge badge-primary">نمایش جبری</span>
                <div className="formula-stage va-formula-stage"><MathText expr={applied} block /></div>
                <p className="va-numeric-text">ساده‌شده: <span dir="ltr" className="result-text">{analysis.simplified.replace(/\*/g, '')}</span></p>
                {analysis.poly && (
                  <p className="va-numeric-text">درجه چندجمله‌ای: {persian ? toPersianDigits(String(analysis.degree ?? 0)) : analysis.degree}</p>
                )}
              </div>
            )}

            {(view === 'all' || view === 'numeric') && (
              <div className="va-representation">
                <span className="badge badge-primary">نمایش عددی</span>
                {analysis.values.length ? (
                  <table className="va-table">
                    <thead><tr><th>{analysis.variable}</th>{analysis.values.map((v) => <th key={v.x} dir="ltr">{F(v.x)}</th>)}</tr></thead>
                    <tbody><tr><td>مقدار</td>{analysis.values.map((v) => <td key={v.x} dir="ltr">{F(v.value)}</td>)}</tr></tbody>
                  </table>
                ) : <p className="hint-text">ارزش عددی برای این عبارت محاسبه نشد.</p>}
                <p className="hint-text">دو عبارت معادل‌اند اگر برای هر مقدار {analysis.variable} یک نتیجه بدهند.</p>
              </div>
            )}

            {(view === 'all' || view === 'geometric') && (
              <div className="va-representation">
                <span className="badge badge-primary">نمایش هندسی</span>
                {analysis.poly && analysis.tilesPossible ? (
                  <>
                    <div className="va-tiles-wrap">
                      <TileBoard x2={tiles.x2} x={tiles.x} unit={tiles.unit} size={26} />
                    </div>
                    <p className="va-numeric-text">
                      {analysis.product
                        ? `مستطیل به ابعاد (${analysis.product.p === 1 ? '' : toPersianDigits(String(analysis.product.p))}x + ${F(analysis.product.a)}) و (${analysis.product.q === 1 ? '' : toPersianDigits(String(analysis.product.q))}x + ${F(analysis.product.b)})؛ مساحت کل = جمع چهار ناحیه.`
                        : `مدل کاشی‌ها: ${describeTiles(tiles.x2, tiles.x, tiles.unit, persian)}`}
                    </p>
                    {analysis.product && (
                      <div className="va-area-model">
                        <AreaModel p={analysis.product.p} a={analysis.product.a} q={analysis.product.q} b={analysis.product.b} />
                      </div>
                    )}
                  </>
                ) : analysis.poly && !analysis.tilesPossible ? (
                  <>
                    <div className="info-banner"><Info size={17} /><span>برای نمایش با کاشی باید ضریب‌ها عدد صحیح باشند. این عبارت را می‌توانی در بخش «عبارت‌های ریاضی» بسط بدهی.</span></div>
                    <div className="formula-stage va-formula-stage"><MathText expr={analysis.simplified} block /></div>
                  </>
                ) : (
                  <div className="info-banner"><Info size={17} /><span>کاشی‌های جبری برای عبارت‌های چندجمله‌ای درجه یک و دو (مثل x² + 4x + 4) نمایش داده می‌شوند.</span></div>
                )}
              </div>
            )}

            <div className="inline-actions">
              <button type="button" className="btn btn-soft btn-sm" onClick={() => addBoardFormula(analysis.simplified, 'عبارت ساده‌شده')}><Plus size={15} /> افزودن به تخته</button>
            </div>
          </section>

          <section className="card va-tips">
            <div className="card-title-row"><h2><Info size={18} /> راهنمای آزمایش</h2></div>
            <ul className="tips-list">
              <li>مربع بزرگ <strong>x²</strong> مساحتی برابر x × x دارد؛ اضلاع آن را می‌توان با جابه‌جایی علامت‌ها دید.</li>
              <li>میله <strong>x</strong> مستطیلی به ابعاد x × ۱ و مربع کوچک، مساحت ۱ است.</li>
              <li>ضرب دو پرانتز یعنی مستطیلی که هر ضلعش یک پرانتز است؛ چهار ناحیه آن همان چهار جمله حاصل‌ضرب‌اند.</li>
              <li>کاشی قرمز با علامت منفی، جمله منفی را نشان می‌دهد و با کاشی مثبت هم‌اندازه‌اش صفر می‌شود.</li>
              <li>نمایش عددی را با نمایش جبری مقایسه کن؛ اگر برای هر x یک عدد به دست آید، دو عبارت معادل‌اند.</li>
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

export function VisualAlgebraLab() {
  const [mode, setMode] = useState<'equation' | 'tiles'>('equation');
  return (
    <div className="va-lab">
      <div className="lab-mode-row">
        <div className="segmented" role="tablist" aria-label="حالت آزمایشگاه جبر بصری">
          <button type="button" role="tab" aria-selected={mode === 'equation'} className={mode === 'equation' ? 'active' : ''} onClick={() => setMode('equation')}><Scale size={16} /> معادله و ترازو</button>
          <button type="button" role="tab" aria-selected={mode === 'tiles'} className={mode === 'tiles' ? 'active' : ''} onClick={() => setMode('tiles')}><Layers size={16} /> کاشی‌های جبر و اتحادها</button>
        </div>
      </div>
      {mode === 'equation' ? <EquationLab /> : <TilesLab />}
    </div>
  );
}
