import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X, Play, Pause, ChevronLeft, ChevronRight, RotateCcw, Users, GraduationCap, Save, Sparkles, Highlighter, Layers
} from 'lucide-react';
import { useApp } from '../context';
import type { BoardElement } from '../types';
import { MathText } from './MathText';
import { toPersianDigits } from '../lib/digits';
import { activeElements } from '../lib/boardPages';
import { layoutBoardText } from '../lib/boardText';

interface TeachStep {
  title: string;
  note: string;
  tex?: string;
  expr?: string;
  kind: 'board' | 'equation' | 'expression';
  revealCount?: number;
  isAnswer?: boolean;
}

interface TeachSection {
  id: string;
  title: string;
  steps: TeachStep[];
}

const BOARD_W = 1200;
const BOARD_H = 720;

function elementTitle(el: BoardElement, index: number, persian: boolean): string {
  const n = persian ? toPersianDigits(String(index + 1)) : String(index + 1);
  switch (el.type) {
    case 'formula': return `فرمول ${n}: ${el.expr ?? ''}`;
    case 'text': return `متن ${n}: ${el.text ?? ''}`;
    case 'path': return `ترسیم آزاد ${n}`;
    case 'line': return `پاره‌خط ${n}`;
    case 'rect': return `مستطیل ${n}`;
    case 'ellipse': return `دایره ${n}`;
    case 'image': return `تصویر ${n}`;
    default: return `شیء ${n}`;
  }
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(900);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(node.clientWidth || 900);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/**
 * Classroom teaching mode: a full-screen presentation of the current board,
 * the solved equation and the current expression, revealed step by step.
 */
export function TeachingMode({ onClose }: { onClose: () => void }) {
  const { state, update, notify, saveProjectAs, persian } = useApp();
  const [sectionIndex, setSectionIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [highlight, setHighlight] = useState(true);
  const [saving, setSaving] = useState(false);
  const { ref: stageRef, width: stageWidth } = useWidth<HTMLDivElement>();

  const teacherView = state.settings.role === 'teacher';

  const sections = useMemo<TeachSection[]>(() => {
    const list: TeachSection[] = [];
    const elements = activeElements(state.board);
    if (elements.length) {
      list.push({
        id: 'board', title: 'تخته درس',
        steps: elements.map((el, i) => ({
          title: elementTitle(el, i, persian),
          note: el.type === 'formula' ? 'این فرمول را با بچه‌ها بخوان و درباره اجزای آن بپرس.' : 'این بخش را مرحله‌به‌مرحله نشان بده.',
          expr: el.type === 'formula' ? el.expr : undefined,
          kind: 'board', revealCount: i + 1
        }))
      });
    }
    if (state.algebra.solution) {
      const solution = state.algebra.solution;
      list.push({
        id: 'equation', title: 'حل معادله',
        steps: solution.steps.map((s) => ({
          title: s.title, note: s.note, tex: s.tex, kind: 'equation', isAnswer: s.kind === 'answer'
        }))
      });
    }
    if (state.expressions.result) {
      list.push({
        id: 'expression', title: 'عبارت ریاضی',
        steps: [{
          title: state.expressions.result.operation || 'نتیجه محاسبه',
          note: 'نتیجه را با دانش‌آموزان بررسی کن.',
          tex: state.expressions.result.tex, kind: 'expression'
        }]
      });
    }
    if (!list.length) {
      list.push({
        id: 'empty', title: 'تخته درس',
        steps: [{ title: 'تخته آماده است', note: 'از حالت تدریس خارج شو، روی تخته یا در جبر و معادله کار بنویس و دوباره حالت تدریس را باز کن.', kind: 'board', revealCount: 0 }]
      });
    }
    return list;
  }, [state.board, state.algebra.solution, state.expressions.result, persian]);

  const safeSection = Math.min(sectionIndex, sections.length - 1);
  const section = sections[safeSection];
  const steps = section.steps;
  const safeStep = Math.min(stepIndex, steps.length - 1);
  const step = steps[safeStep];
  const isLastStep = safeStep >= steps.length - 1;
  const hideAnswer = Boolean(step?.isAnswer && !answerRevealed && !teacherView);

  // Reset the step cursor when the section changes.
  useEffect(() => {
    setStepIndex(0);
    setAnswerRevealed(false);
    setPlaying(false);
  }, [sectionIndex]);

  // Leave browser full-screen when the overlay closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goNext();
      if (e.key === 'ArrowRight') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Autoplay advances one step at a time; it stops before an unrevealed answer in student view.
  useEffect(() => {
    if (!playing) return;
    if (isLastStep) { setPlaying(false); return; }
    const next = steps[safeStep + 1];
    if (next?.isAnswer && !answerRevealed && !teacherView) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setStepIndex((s) => Math.min(steps.length - 1, s + 1)), 4200);
    return () => window.clearTimeout(timer);
  }, [playing, safeStep, steps, isLastStep, answerRevealed, teacherView]);

  const goNext = () => {
    setPlaying(false);
    if (safeStep < steps.length - 1) setStepIndex(safeStep + 1);
  };
  const goPrev = () => {
    setPlaying(false);
    if (safeStep > 0) setStepIndex(safeStep - 1);
  };

  const toggleRole = () => {
    const role = teacherView ? 'student' : 'teacher';
    update({ settings: { ...state.settings, role } });
    notify(role === 'teacher' ? 'نمای معلم فعال شد؛ پاسخ‌ها و توضیح‌ها دیده می‌شوند.' : 'نمای دانش‌آموز فعال شد؛ پاسخ تا دکمه «نمایش پاسخ» پنهان می‌ماند.', 'info');
  };

  const saveSession = async () => {
    setSaving(true);
    try {
      const dateText = new Date().toLocaleDateString('fa-IR');
      await saveProjectAs(`جلسه تدریس — ${dateText}`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'ذخیره جلسه ممکن نشد.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const currentElements = activeElements(state.board);
  const visibleCount = step.kind === 'board' ? (step.revealCount ?? currentElements.length) : currentElements.length;
  const visibleElements = currentElements.slice(0, visibleCount);
  const activeBoardElement = step.kind === 'board' ? visibleElements[visibleElements.length - 1] : undefined;

  const renderBoardElement = (el: BoardElement, isActive: boolean) => {
    if (el.visible === false) return null;
    const cls = `tm-el ${isActive && highlight ? 'tm-el-active' : ''}`;
    switch (el.type) {
      case 'path':
        return <polyline key={el.id} className={cls} points={(el.points ?? []).map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={el.color} strokeWidth={el.strokeWidth} strokeOpacity={el.opacity ?? 1} strokeLinecap="round" strokeLinejoin="round" />;
      case 'line':
        return <line key={el.id} className={cls} x1={el.x ?? 0} y1={el.y ?? 0} x2={el.x2 ?? 0} y2={el.y2 ?? 0} stroke={el.color} strokeWidth={el.strokeWidth} strokeLinecap="round" />;
      case 'rect':
        return <rect key={el.id} className={cls} x={el.x ?? 0} y={el.y ?? 0} width={el.w ?? 0} height={el.h ?? 0} rx={10} fill={el.color} fillOpacity={0.12} stroke={el.color} strokeWidth={el.strokeWidth} />;
      case 'ellipse':
        return <ellipse key={el.id} className={cls} cx={(el.x ?? 0) + (el.w ?? 10)} cy={(el.y ?? 0) + (el.h ?? 10)} rx={Math.max(1, el.w ?? 10)} ry={Math.max(1, el.h ?? 10)} fill={el.color} fillOpacity={0.12} stroke={el.color} strokeWidth={el.strokeWidth} />;
      case 'text': {
        const layout = layoutBoardText(el);
        return (
          <g key={el.id}>
            {layout.lines.map((line, i) => (
              <text key={i} className={cls} x={el.x ?? 0} y={(el.y ?? 0) + i * layout.lineHeight} fill={el.color} fontSize={layout.fontSize} fontWeight={800} fontFamily="Vazirmatn, Tahoma, sans-serif" textAnchor="start" style={{ direction: 'rtl' }}>{line || ' '}</text>
            ))}
          </g>
        );
      }
      case 'image':
        return <image key={el.id} className={cls} href={el.src} x={el.x ?? 0} y={el.y ?? 0} width={el.w ?? 100} height={el.h ?? 100} preserveAspectRatio="xMidYMid meet" />;
      default:
        return null;
    }
  };

  return (
    <div className="teaching-overlay no-print" role="dialog" aria-modal="true" aria-label="حالت تدریس کلاسی">
      <header className="tm-header">
        <div className="tm-brand"><Sparkles size={19} /><strong>حالت تدریس کلاسی</strong></div>
        <nav className="tm-sections" aria-label="بخش‌های درس">
          {sections.map((s, i) => (
            <button key={s.id} type="button" className={`tm-section-btn ${i === safeSection ? 'active' : ''}`} onClick={() => setSectionIndex(i)}>
              {s.title}
            </button>
          ))}
        </nav>
        <div className="tm-actions">
          <button type="button" className={`tm-toggle ${teacherView ? 'active' : ''}`} onClick={toggleRole} title="جابه‌جایی نمای معلم و دانش‌آموز">
            {teacherView ? <GraduationCap size={17} /> : <Users size={17} />} {teacherView ? 'نمای معلم' : 'نمای دانش‌آموز'}
          </button>
          <button type="button" className={`tm-toggle ${highlight ? 'active' : ''}`} onClick={() => setHighlight((h) => !h)} title="برجسته کردن جزء فعال"><Highlighter size={17} /> برجسته‌سازی</button>
          <button type="button" className="tm-toggle" onClick={() => { void saveSession(); }} disabled={saving} title="ذخیره جلسه به‌عنوان پروژه"><Save size={17} /> {saving ? 'در حال ذخیره…' : 'ذخیره جلسه'}</button>
          <button type="button" className="tm-exit" onClick={onClose} title="خروج از حالت تدریس (Esc)"><X size={20} /><span>خروج</span></button>
        </div>
      </header>

      <div className="tm-body">
        <main className="tm-stage" ref={stageRef}>
          {step.kind === 'board' && (
            <div className="tm-board-wrap">
              <div className="tm-board">
                <svg viewBox={`0 0 ${BOARD_W} ${BOARD_H}`} className="tm-board-svg" role="img" aria-label="نمای بزرگ تخته درس">
                  <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="#ffffff" />
                  {state.board.background === 'grid' && (
                    <g stroke="#e5eaf4" strokeWidth="1">
                      {Array.from({ length: 29 }, (_, i) => <line key={`v${i}`} x1={i * 40 + 40} y1={0} x2={i * 40 + 40} y2={BOARD_H} />)}
                      {Array.from({ length: 17 }, (_, i) => <line key={`h${i}`} x1={0} y1={i * 40 + 40} x2={BOARD_W} y2={i * 40 + 40} />)}
                    </g>
                  )}
                  {state.board.background === 'ruled' && (
                    <g stroke="#dbe3f0" strokeWidth="1">
                      {Array.from({ length: 17 }, (_, i) => <line key={`r${i}`} x1={0} y1={i * 40 + 40} x2={BOARD_W} y2={i * 40 + 40} />)}
                    </g>
                  )}
                  {visibleElements.map((el) => renderBoardElement(el, el.id === activeBoardElement?.id))}
                </svg>
                {visibleElements.filter((el) => el.type === 'formula' && el.visible !== false).map((el) => {
                  const active = el.id === activeBoardElement?.id;
                  return (
                    <div
                      key={el.id}
                      className={`board-formula-card tm-formula-card ${active && highlight ? 'tm-formula-active' : ''} ${active && highlight && step.isAnswer === undefined ? 'tm-formula-current' : ''}`}
                      style={{
                        left: `${((el.x ?? 0) / BOARD_W) * 100}%`, top: `${((el.y ?? 0) / BOARD_H) * 100}%`,
                        fontSize: `${(((el.fontSize ?? 54) * 1.15) / BOARD_W) * stageWidth}px`, color: el.color
                      }}
                    >
                      <MathText expr={el.expr} />
                    </div>
                  );
                })}
                {visibleCount === 0 && <div className="board-empty-hint"><strong>تخته خالی است</strong><span>برای شروع، از حالت تدریس خارج شو و چیزی روی تخته بنویس.</span></div>}
              </div>
            </div>
          )}

          {step.kind === 'equation' && step.tex && (
            <div className={`tm-formula-stage ${highlight ? 'tm-stage-highlight' : ''}`}>
              {hideAnswer ? (
                <div className="tm-answer-hidden">
                  <strong>پاسخ این مرحله هنوز نمایش داده نشده است</strong>
                  <span>دانش‌آموزان پاسخ را حدس بزنند؛ سپس دکمه «نمایش پاسخ» را بزن.</span>
                  <button type="button" className="btn btn-primary" onClick={() => setAnswerRevealed(true)}>نمایش پاسخ</button>
                </div>
              ) : (
                <MathText tex={step.tex} block className="tm-big-math" />
              )}
            </div>
          )}

          {step.kind === 'expression' && step.tex && (
            <div className={`tm-formula-stage ${highlight ? 'tm-stage-highlight' : ''}`}>
              <MathText tex={step.tex} block className="tm-big-math" />
            </div>
          )}

          <div className="tm-caption">
            <span className="tm-step-badge">{persian ? toPersianDigits(String(safeStep + 1)) : safeStep + 1} از {persian ? toPersianDigits(String(steps.length)) : steps.length}</span>
            <div>
              <h2>{step.title}</h2>
              {(!hideAnswer || teacherView) && step.note && <p>{step.note}</p>}
            </div>
          </div>
        </main>

        <aside className="tm-side">
          <h3><Layers size={17} /> مراحل این بخش</h3>
          <ol className="tm-step-list">
            {steps.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={`tm-step-item ${i === safeStep ? 'active' : ''} ${i < safeStep ? 'done' : ''}`}
                  onClick={() => { setPlaying(false); setStepIndex(i); }}
                >
                  <span className="tm-step-num">{persian ? toPersianDigits(String(i + 1)) : i + 1}</span>
                  <span className="tm-step-text">
                    <strong>{s.title}</strong>
                    {(!teacherView && s.isAnswer && i > safeStep) ? <small>پاسخ پنهان است</small> : <small>{s.note}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="tm-tip">
            <kbd dir="ltr">←</kbd> مرحله بعد • <kbd dir="ltr">→</kbd> مرحله قبل • <kbd dir="ltr">Esc</kbd> خروج
          </div>
        </aside>
      </div>

      <footer className="tm-footer">
        <button type="button" className="tm-ctrl" onClick={() => { setPlaying(false); setStepIndex(0); setAnswerRevealed(false); }} title="بازگشت به مرحله اول"><RotateCcw size={19} /></button>
        <button type="button" className="tm-ctrl" onClick={goPrev} disabled={safeStep === 0} title="مرحله قبل"><ChevronRight size={22} /></button>
        <button type="button" className="tm-play" onClick={() => { if (isLastStep) { setStepIndex(0); } setPlaying((p) => !p); }} title={playing ? 'توقف پخش' : 'پخش مرحله‌به‌مرحله'}>
          {playing ? <Pause size={24} /> : <Play size={24} />}
          <span>{playing ? 'توقف' : 'پخش مرحله‌به‌مرحله'}</span>
        </button>
        <button type="button" className="tm-ctrl" onClick={goNext} disabled={isLastStep} title="مرحله بعد"><ChevronLeft size={22} /></button>
        {step.isAnswer && !answerRevealed && (
          <button type="button" className="tm-reveal" onClick={() => setAnswerRevealed(true)}><Sparkles size={17} /> نمایش پاسخ</button>
        )}
        <span className="spacer" />
        <div className="tm-progress" aria-hidden="true"><span style={{ width: `${((safeStep + 1) / steps.length) * 100}%` }} /></div>
        <span className="tm-count">{persian ? toPersianDigits(String(safeStep + 1)) : safeStep + 1} / {persian ? toPersianDigits(String(steps.length)) : steps.length}</span>
      </footer>
    </div>
  );
}
