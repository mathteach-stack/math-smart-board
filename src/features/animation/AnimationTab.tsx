import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimationPresets } from './AnimationPresets';
import {
  Play, Pause, StepBack, StepForward, RotateCcw, Repeat, Eye, Gauge, Film, SlidersHorizontal, Info, RotateCw
} from 'lucide-react';
import { useApp } from '../../context';
import type { AnimationState, AnimationTemplateId } from '../../types';
import { solveEquation, type Solution } from '../../lib/algebra';
import { formatMeasure } from '../../lib/digits';
import type { Point } from '../../lib/geometry';
import { reflectYAxis, rotatePoint, translatePoint } from '../../lib/geometry';
import { MathText } from '../../components/MathText';

type AnimVisible = AnimationState['visible'];

interface SceneStep {
  title: string;
  note: string;
}

interface SceneDef {
  key: string;
  title: string;
  subtitle: string;
  duration: number;
  steps: SceneStep[];
  render: (pr: number[], vis: AnimVisible) => ReactNode;
}

const TEMPLATES: { id: AnimationTemplateId; emoji: string; label: string; description: string }[] = [
  { id: 'equation', emoji: '⚖️', label: 'موازنه معادله', description: 'حل مرحله‌به‌مرحله معادله خطی یا درجه دوم' },
  { id: 'squareIdentity', emoji: '🟪', label: 'اتحاد مربع', description: '(a+b)² = a² + 2ab + b² با مدل مساحت' },
  { id: 'factoring', emoji: '🧩', label: 'تجزیه عبارت', description: '۳x + ۶ = ۳(x + ۲) با کاشی‌های جبری' },
  { id: 'reflect', emoji: '🪞', label: 'تقارن محوری', description: 'بازتاب مثلث نسبت به محور yها' },
  { id: 'rotate', emoji: '🔄', label: 'دوران ۹۰ درجه', description: 'چرخش مثلث حول مبدأ مختصات' },
  { id: 'translate', emoji: '➡️', label: 'انتقال', description: 'جابه‌جایی مثلث با بردار (۳، ۲)' }
];

const ease = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

const num = (v: number, persian: boolean, digits = 1) => formatMeasure(v, persian, digits);

// ---------------------------------------------------------------------------
// Equation scene
// ---------------------------------------------------------------------------
function buildEquationScene(solution: Solution, persian: boolean): SceneDef {
  const steps: SceneStep[] = solution.steps.map((s) => ({ title: s.title, note: s.note }));
  const content = (index: number) => {
    const step = solution.steps[index];
    if (!step) return null;
    // Textbook-style algebraic step: equation, the same operation under both parts, then the result.
    if (step.from !== undefined && step.withOp !== undefined && step.to !== undefined && step.leftOp && step.rightOp) {
      return (
        <div className="anim-eq-algebra" key={`eq-step-${index}`}>
          <div className="anim-eq-line from"><MathText tex={step.fromTex ?? step.tex} block /></div>
          <div className="anim-op-row">
            <span className="anim-op-chip">{step.leftOp}</span>
            <span className="anim-op-word">{step.operation}</span>
            <span className="anim-op-chip">{step.rightOp}</span>
          </div>
          <div className="anim-eq-line with-op"><MathText tex={step.withOpTex ?? step.tex} block /></div>
          <div className="anim-eq-arrow" aria-hidden="true">↓</div>
          <div className="anim-eq-line to"><MathText tex={step.tex} block /></div>
        </div>
      );
    }
    if (step.from && step.from !== step.equation) {
      return (
        <div className="anim-eq-algebra" key={`eq-step-${index}`}>
          <div className="anim-eq-line from"><MathText tex={step.fromTex ?? step.tex} block /></div>
          <div className="anim-eq-arrow" aria-hidden="true">↓</div>
          <div className="anim-eq-line to"><MathText tex={step.tex} block /></div>
        </div>
      );
    }
    return (
      <div className="anim-eq-line to single" key={`eq-step-${index}`}>
        <MathText tex={step.tex} block />
      </div>
    );
  };

  return {
    key: `equation:${solution.original}:${solution.steps.length}`,
    title: 'موازنه معادله',
    subtitle: `معادله ${solution.original} — هر عملیات روی هر دو قسمت معادله انجام می‌شود تا تعادل حفظ شود.`,
    duration: 1700,
    steps,
    render: (pr) => {
      let index = pr.findIndex((value) => value < 1);
      if (index < 0) index = solution.steps.length - 1;
      const p = pr[index];
      const previous = index > 0 ? index - 1 : null;
      const currentStep = solution.steps[index];
      const isLast = index === solution.steps.length - 1;
      const currentOpacity = index === 0 ? 1 : p;
      const currentTransform = index === 0 ? undefined : `translateY(${(1 - p) * 30}px) scale(${0.94 + 0.06 * p})`;
      return (
        <div className="anim-equation-scene">
          <div className="anim-equation-rail" aria-hidden="true">
            <div className="anim-balance-beam"><span /></div>
            <div className="anim-balance-pivot">⚖️</div>
          </div>
          <div className="anim-equation-viewport">
            {previous !== null && (
              <div className="anim-eq-layer previous" style={{ opacity: 1 - p, transform: `translateY(${-p * 28}px) scale(${1 - 0.05 * p})` }}>
                {content(previous)}
              </div>
            )}
            <div className="anim-eq-layer current" style={{ opacity: currentOpacity, transform: currentTransform }}>
              {content(index)}
            </div>
          </div>
          <div className="anim-equation-caption">
            <span className="anim-step-chip">مرحله {num(index + 1, persian, 0)} از {num(solution.steps.length, persian, 0)}</span>
            <strong key={`eq-title-${index}`}>{currentStep.title}</strong>
            <p key={`eq-note-${index}`}>{currentStep.note}</p>
          </div>
          {isLast && (
            <div className="anim-answer-strip" style={{ opacity: Math.max(0.25, p) }}>
              <span>{solution.kind === 'linear' ? 'جواب معادله' : 'نتیجه'}</span>
              <MathText tex={solution.answerTex} block />
            </div>
          )}
        </div>
      );
    }
  };
}

// ---------------------------------------------------------------------------
// (a + b)^2 area model
// ---------------------------------------------------------------------------
function buildSquareScene(persian: boolean): SceneDef {
  const a = 210;
  const b = 140;
  const total = a + b;
  const x0 = 275;
  const y0 = 40;
  const xSplit = x0 + a;
  const ySplit = y0 + a;
  return {
    key: 'squareIdentity',
    title: 'اتحاد مربع',
    subtitle: 'مربعی با ضلع a + b را به چهار بخش تقسیم می‌کنیم: a²، دو مستطیل ab و b².',
    duration: 1500,
    steps: [
      { title: 'ساختن مربع بزرگ', note: 'مربعی با ضلع a + b رسم می‌کنیم. مساحت کل آن (a + b)² است.' },
      { title: 'تقسیم ضلع‌ها', note: 'هر ضلع را به دو بخش a و b تقسیم می‌کنیم و از محل تقسیم، دو خط می‌کشیم.' },
      { title: 'مربع a²', note: 'بخش بالا-چپ مربعی با ضلع a است؛ پس مساحت آن a² می‌شود.' },
      { title: 'دو مستطیل ab', note: 'دو بخش دیگر مستطیلی با ابعاد a و b هستند؛ مساحت هر کدام ab است؛ پس مجموعشان ۲ab.' },
      { title: 'مربع b²', note: 'بخش پایین-راست مربعی با ضلع b است؛ مساحت آن b² است.' },
      { title: 'جمع مساحت‌ها', note: 'مساحت کل برابر جمع چهار بخش است: (a + b)² = a² + 2ab + b². برای نمونه با a = ۳ و b = ۲: ۲۵ = ۹ + ۱۲ + ۴.' }
    ],
    render: (pr, vis) => {
      const pOuter = pr[0];
      const pSplit = pr[1];
      const pA2 = pr[2];
      const pAb = pr[3];
      const pB2 = pr[4];
      const pFinal = pr[5];
      return (
        <div className="anim-scene anim-square-scene">
          <svg viewBox="0 0 900 460" className="anim-svg" role="img" aria-label="مدل مساحت اتحاد مربع">
            <rect x={x0} y={y0} width={total} height={total} fill="var(--anim-base)" opacity={0.12 * pOuter} />
            <rect x={x0} y={y0} width={total} height={total} fill="none" stroke="var(--anim-base)" strokeWidth="4" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pOuter} rx="3" />

            <rect x={x0} y={y0} width={a} height={a} fill="var(--anim-a)" opacity={0.72 * pA2} />
            <rect x={xSplit} y={y0} width={b} height={a} fill="var(--anim-ab)" opacity={0.72 * pAb} />
            <rect x={x0} y={ySplit} width={a} height={b} fill="var(--anim-ab2)" opacity={0.72 * pAb} />
            <rect x={xSplit} y={ySplit} width={b} height={b} fill="var(--anim-b)" opacity={0.72 * pB2} />

            <line x1={xSplit} y1={y0} x2={xSplit} y2={y0 + total} stroke="#1e293b" strokeWidth="3" opacity={pSplit} />
            <line x1={x0} y1={ySplit} x2={x0 + total} y2={ySplit} stroke="#1e293b" strokeWidth="3" opacity={pSplit} />

            {vis.labels && (
              <>
                <text x={x0 + a / 2} y={y0 + a / 2 + 12} textAnchor="middle" className="anim-region-label" opacity={pA2}>a²</text>
                <text x={xSplit + b / 2} y={y0 + a / 2 + 10} textAnchor="middle" className="anim-region-label" opacity={pAb}>ab</text>
                <text x={x0 + a / 2} y={ySplit + b / 2 + 10} textAnchor="middle" className="anim-region-label" opacity={pAb}>ab</text>
                <text x={xSplit + b / 2} y={ySplit + b / 2 + 12} textAnchor="middle" className="anim-region-label" opacity={pB2}>b²</text>

                <g opacity={pSplit}>
                  <text x={x0 + a / 2} y={y0 + total + 30} textAnchor="middle" className="anim-side-label">a</text>
                  <text x={xSplit + b / 2} y={y0 + total + 30} textAnchor="middle" className="anim-side-label">b</text>
                  <text x={x0 + total + 24} y={y0 + a / 2 + 7} textAnchor="middle" className="anim-side-label">a</text>
                  <text x={x0 + total + 24} y={ySplit + b / 2 + 7} textAnchor="middle" className="anim-side-label">b</text>
                  <text x={x0 - 22} y={y0 + total + 30} textAnchor="middle" className="anim-side-label small">a + b</text>
                </g>
              </>
            )}
          </svg>
          <div className="anim-formula-caption" style={{ opacity: pFinal }} aria-hidden={pFinal < 0.05}>
            <MathText tex="(a+b)^2 = a^2 + 2ab + b^2" block />
            <span className="anim-example-note">نمونه با a = {num(3, persian, 0)} و b = {num(2, persian, 0)}: {num(25, persian, 0)} = {num(9, persian, 0)} + {num(12, persian, 0)} + {num(4, persian, 0)}</span>
          </div>
        </div>
      );
    }
  };
}

// ---------------------------------------------------------------------------
// Factoring 3x + 6 = 3(x + 2) with algebra tiles
// ---------------------------------------------------------------------------
function buildFactoringScene(persian: boolean): SceneDef {
  return {
    key: 'factoring',
    title: 'تجزیه عبارت',
    subtitle: 'عبارت ۳x + ۶ را با کاشی‌های جبری در سه دسته مساوی گروه‌بندی می‌کنیم.',
    duration: 1450,
    steps: [
      { title: 'کاشی‌های عبارت', note: 'عبارت ۳x + ۶ یعنی سه کاشی x و شش کاشی واحد. این کاشی‌ها را روبه‌روی هم می‌چینیم.' },
      { title: 'گروه‌بندی در سه دسته', note: 'کاشی‌ها را در سه گروه مساوی قرار می‌دهیم؛ هر گروه یک کاشی x و دو کاشی واحد دارد.' },
      { title: 'هر گروه: x + 2', note: 'مساحت هر گروه x + ۲ است. چون سه گروه برابر داریم، کل عبارت ۳ برابر (x + ۲) می‌شود.' },
      { title: 'نتیجه تجزیه', note: '۳x + ۶ = ۳(x + ۲). با ضرب توزیعی هم بررسی می‌کنیم: ۳ × x + ۳ × ۲ = ۳x + ۶.' }
    ],
    render: (pr, vis) => {
      const pTiles = pr[0];
      const pGroups = pr[1];
      const pLabels = pr[2];
      const pFinal = pr[3];
      const rows = [0, 1, 2];
      return (
        <div className="anim-scene anim-factoring-scene">
          <svg viewBox="0 0 900 350" className="anim-svg" role="img" aria-label="کاشی‌های جبری برای تجزیه ۳x + ۶">
            {rows.map((i) => {
              const y = 22 + i * 100;
              return (
                <g key={i}>
                  <rect x="230" y={y} width="440" height="80" rx="16" fill="var(--anim-group)" fillOpacity={0.1 * pGroups} stroke="var(--anim-group)" strokeWidth="2.5" strokeDasharray="9 7" opacity={pGroups} />
                  <g opacity={pTiles} transform={`translate(0 ${(1 - pTiles) * 10})`}>
                    <rect x="250" y={y + 19} width="170" height="42" rx="8" fill="var(--anim-a)" />
                    <text x="335" y={y + 46} textAnchor="middle" className="anim-tile-label" style={{ direction: 'ltr' }}>x</text>
                    <rect x="436" y={y + 21} width="38" height="38" rx="6" fill="var(--anim-b)" />
                    <rect x="480" y={y + 21} width="38" height="38" rx="6" fill="var(--anim-b)" />
                    <text x="455" y={y + 47} textAnchor="middle" className="anim-tile-label small" style={{ direction: 'ltr' }}>1</text>
                    <text x="499" y={y + 47} textAnchor="middle" className="anim-tile-label small" style={{ direction: 'ltr' }}>1</text>
                  </g>
                  {vis.labels && (
                    <text x="605" y={y + 48} textAnchor="middle" className="anim-group-label" opacity={pLabels}>x + 2</text>
                  )}
                </g>
              );
            })}
          </svg>
          <div className="anim-formula-caption" style={{ opacity: pFinal }} aria-hidden={pFinal < 0.05}>
            <MathText tex="3x + 6 = 3(x + 2)" block />
            <span className="anim-example-note">سه دسته برابر؛ هر دسته x + {num(2, persian, 0)}</span>
          </div>
        </div>
      );
    }
  };
}

// ---------------------------------------------------------------------------
// Geometric transformations
// ---------------------------------------------------------------------------
type TransformSceneKind = 'reflect' | 'rotate' | 'translate';

function buildTransformScene(kind: TransformSceneKind, persian: boolean): SceneDef {
  const A: Point = { x: 1, y: 1 };
  const B: Point = { x: 3, y: 1 };
  const C: Point = { x: 1, y: 3 };
  const original = [A, B, C] as const;
  const vector: Point = { x: 3, y: 2 };
  const target = kind === 'reflect'
    ? original.map((p) => reflectYAxis(p)) as [Point, Point, Point]
    : kind === 'rotate'
      ? original.map((p) => rotatePoint(p, 90)) as [Point, Point, Point]
      : original.map((p) => translatePoint(p, vector.x, vector.y)) as [Point, Point, Point];

  const fmt = (p: Point) => `(${num(p.x, persian)}, ${num(p.y, persian)})`;
  const toSvg = (p: Point) => ({ x: 450 + p.x * 48, y: 260 - p.y * 48 });
  const pathFrom = (points: readonly Point[]) => points.map((p, i) => {
    const q = toSvg(p);
    return `${i === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`;
  }).join(' ');

  const configs: Record<TransformSceneKind, { title: string; subtitle: string; note: string; formulaTex: string; steps: SceneStep[] }> = {
    reflect: {
      title: 'تقارن محوری (بازتاب)',
      subtitle: 'مثلث ABC را نسبت به محور yها قرینه می‌کنیم؛ محور تقارن مانند آینه عمل می‌کند.',
      note: 'فاصله هر نقطه تا محور با فاصله قرینه‌اش برابر است و شکل برعکس می‌شود.',
      formulaTex: "(x, y) \\mapsto (-x, y)",
      steps: [
        { title: 'ساختن مثلث اولیه', note: `مثلث ABC با رأس‌های A${fmt(A)}، B${fmt(B)} و C${fmt(C)} رسم می‌شود.` },
        { title: 'پیدا کردن قرینه رأس‌ها', note: `هر رأس را نسبت به محور yها قرینه می‌کنیم: A′${fmt(target[0])}، B′${fmt(target[1])} و C′${fmt(target[2])}.` },
        { title: 'رسم مثلث قرینه', note: 'رأس‌های قرینه را به هم وصل می‌کنیم تا مثلث A′B′C′ ساخته شود.' },
        { title: 'ویژگی تقارن', note: 'طول ضلع‌ها و اندازه زاویه‌ها حفظ می‌شوند؛ مثلث تصویر، همان اندازه‌های مثلث اولیه را دارد ولی جهت آن برعکس شده است.' }
      ]
    },
    rotate: {
      title: 'دوران ۹۰ درجه',
      subtitle: 'مثلث ABC را حول مبدأ مختصات و در جهت پادساعتگرد ۹۰ درجه می‌چرخانیم.',
      note: 'در دوران ۹۰ درجه حول مبدأ، هر نقطه (x, y) به (−y, x) می‌رود؛ فاصله تا مرکز دوران حفظ می‌شود.',
      formulaTex: "(x, y) \\mapsto (-y, x)",
      steps: [
        { title: 'ساختن مثلث اولیه', note: `مثلث ABC با رأس‌های A${fmt(A)}، B${fmt(B)} و C${fmt(C)} رسم می‌شود.` },
        { title: 'شعاع‌های دوران', note: 'مرکز دوران، مبدأ O است. هر رأس روی دایره‌ای به مرکز O می‌چرخد؛ پس فاصله رأس‌ها تا O ثابت می‌ماند.' },
        { title: 'چرخش ۹۰ درجه', note: 'مثلث در حال چرخش است. نقطه A پس از ۹۰ درجه به A′ می‌رسد، B به B′ و C به C′.' },
        { title: 'مثلث تصویر', note: `رأس‌های تصویر: A′${fmt(target[0])}، B′${fmt(target[1])} و C′${fmt(target[2])}. طول ضلع‌ها و زاویه‌ها حفظ شده‌اند.` }
      ]
    },
    translate: {
      title: 'انتقال با بردار',
      subtitle: 'همه نقاط مثلث ABC را به اندازه بردار (۳، ۲) جابه‌جا می‌کنیم.',
      note: 'در انتقال، هر نقطه به همان اندازه و در همان جهت جابه‌جا می‌شود؛ طول‌ها، زاویه‌ها و جهت شکل حفظ می‌شوند.',
      formulaTex: "(x, y) \\mapsto (x+3, y+2)",
      steps: [
        { title: 'ساختن مثلث اولیه', note: `مثلث ABC با رأس‌های A${fmt(A)}، B${fmt(B)} و C${fmt(C)} رسم می‌شود.` },
        { title: 'بردار انتقال', note: 'بردار انتقال (۳، ۲) یعنی ۳ واحد به راست و ۲ واحد به بالا. این بردار را از رأس A رسم می‌کنیم.' },
        { title: 'جابه‌جایی مثلث', note: 'هر رأس را با همان بردار جابه‌جا می‌کنیم: A به A′، B به B′ و C به C′.' },
        { title: 'مثلث تصویر', note: `رأس‌های تصویر: A′${fmt(target[0])}، B′${fmt(target[1])} و C′${fmt(target[2])}. شکل و جهت مثلث تغییر نکرده است.` }
      ]
    }
  };
  const config = configs[kind];

  const drawTriangle = (
    points: readonly Point[], stroke: string, drawP: number, labels: [string, string, string] | null, dashed = false, fillOpacity = 0.14
  ) => {
    const svg = points.map(toSvg);
    return (
      <g>
        <polygon points={svg.map((p) => `${p.x},${p.y}`).join(' ')} fill={stroke} fillOpacity={fillOpacity * drawP} stroke="none" />
        {svg.map((p, i) => {
          const q = svg[(i + 1) % svg.length];
          return (
            <line
              key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={stroke} strokeWidth="4.5" strokeLinecap="round"
              strokeDasharray={dashed ? '10 7' : 1} strokeDashoffset={dashed ? 0 : 1 - drawP} pathLength={dashed ? undefined : 1}
              opacity={dashed ? drawP : 1}
            />
          );
        })}
        {svg.map((p, i) => (
          <circle key={`v-${i}`} cx={p.x} cy={p.y} r={5.5} fill="#ffffff" stroke={stroke} strokeWidth="3.5" opacity={drawP} />
        ))}
        {labels && svg.map((p, i) => (
          <text key={`l-${i}`} x={p.x + (labels[i].includes('′') ? 15 : -15)} y={p.y - 12} textAnchor="middle" className="anim-point-label" fill={stroke} opacity={drawP} style={{ direction: 'ltr' }}>{labels[i]}</text>
        ))}
      </g>
    );
  };

  return {
    key: kind,
    title: config.title,
    subtitle: config.subtitle,
    duration: 1500,
    steps: config.steps,
    render: (pr, vis) => {
      const originalP = pr[0];
      const ghostIndex = pr.findIndex((value) => value < 1);
      const step = ghostIndex < 0 ? pr.length - 1 : ghostIndex;
      const p = pr[step];

      let ghostPoints: readonly Point[] = target;
      let ghostDraw = 0;
      let connectors = 0;
      let radii = 0;
      let vectorP = 0;
      let rotating = false;
      let sliding = false;
      if (kind === 'reflect') {
        ghostDraw = pr[2];
        connectors = pr[1];
      } else if (kind === 'rotate') {
        rotating = step === 2;
        ghostPoints = original.map((pt) => rotatePoint(pt, 90 * pr[2]));
        ghostDraw = pr[2] > 0.001 ? 1 : 0;
        radii = pr[1];
      } else {
        sliding = step === 2;
        ghostPoints = original.map((pt) => translatePoint(pt, vector.x * pr[2], vector.y * pr[2]));
        ghostDraw = pr[2] > 0.001 ? 1 : 0;
        vectorP = pr[1];
      }

      const origin = toSvg({ x: 0, y: 0 });
      const orbitA = Array.from({ length: 25 }, (_, i) => rotatePoint(A, (90 * i) / 24));
      return (
        <div className="anim-scene anim-transform-scene">
          <svg viewBox="0 0 900 520" className="anim-svg" role="img" aria-label={`انیمیشن ${config.title}`}>
            {vis.axes && (
              <g className="anim-axes" aria-hidden="true">
                {Array.from({ length: 17 }, (_, i) => i - 8).map((x) => {
                  const s = toSvg({ x, y: 0 });
                  return <line key={`gx-${x}`} x1={s.x} y1={toSvg({ x: 0, y: 5 }).y} x2={s.x} y2={toSvg({ x: 0, y: -5 }).y} stroke={x === 0 ? 'transparent' : '#e2e8f5'} strokeWidth="1" />;
                })}
                {Array.from({ length: 11 }, (_, i) => i - 5).map((y) => {
                  const s = toSvg({ x: 0, y });
                  return <line key={`gy-${y}`} x1={toSvg({ x: -8, y: 0 }).x} y1={s.y} x2={toSvg({ x: 8, y: 0 }).x} y2={s.y} stroke={y === 0 ? 'transparent' : '#e2e8f5'} strokeWidth="1" />;
                })}
                <line x1={toSvg({ x: -8, y: 0 }).x} y1={origin.y} x2={toSvg({ x: 8, y: 0 }).x} y2={origin.y} stroke="#94a3b8" strokeWidth="2" />
                <line x1={origin.x} y1={toSvg({ x: 0, y: -5 }).y} x2={origin.x} y2={toSvg({ x: 0, y: 5 }).y} stroke="#94a3b8" strokeWidth="2" />
                <text x={toSvg({ x: 8, y: 0 }).x - 14} y={origin.y - 10} className="anim-axis-name" style={{ direction: 'ltr' }}>x</text>
                <text x={origin.x + 12} y={toSvg({ x: 0, y: 5 }).y + 16} className="anim-axis-name" style={{ direction: 'ltr' }}>y</text>
              </g>
            )}
            {kind === 'reflect' && (
              <line x1={origin.x} y1={toSvg({ x: 0, y: -5 }).y} x2={origin.x} y2={toSvg({ x: 0, y: 5 }).y} stroke="var(--anim-mirror)" strokeWidth="3.5" strokeDasharray="12 8" opacity="0.85" />
            )}

            {kind === 'reflect' && connectors > 0 && original.map((pt, i) => {
              const from = toSvg(pt);
              const to = toSvg(target[i]);
              return (
                <g key={`conn-${i}`} opacity={connectors}>
                  <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--anim-img)" strokeWidth="2" strokeDasharray="7 6" />
                  <circle cx={to.x} cy={to.y} r="5" fill="var(--anim-img)" />
                </g>
              );
            })}

            {kind === 'rotate' && radii > 0 && (
              <g opacity={radii}>
                {original.map((pt, i) => {
                  const q = toSvg(pt);
                  return <line key={`radius-${i}`} x1={origin.x} y1={origin.y} x2={q.x} y2={q.y} stroke="var(--anim-img)" strokeWidth="2" strokeDasharray="6 6" />;
                })}
                <circle cx={origin.x} cy={origin.y} r="5.5" fill="var(--anim-vec)" />
                <text x={origin.x - 16} y={origin.y + 22} className="anim-point-label" style={{ direction: 'ltr' }}>O</text>
              </g>
            )}
            {kind === 'rotate' && pr[2] > 0 && (
              <path d={pathFrom(orbitA)} fill="none" stroke="var(--anim-img)" strokeWidth="2" strokeDasharray="5 7" opacity="0.55" />
            )}
            {kind === 'translate' && vectorP > 0.01 && (() => {
              const from = toSvg(A);
              const endPoint = translatePoint(A, vector.x * vectorP, vector.y * vectorP);
              const end = toSvg(endPoint);
              return (
                <g>
                  <line x1={from.x} y1={from.y} x2={end.x} y2={end.y} stroke="var(--anim-vec)" strokeWidth="3.5" strokeDasharray="8 5" />
                  <circle cx={end.x} cy={end.y} r="6" fill="var(--anim-vec)" />
                  {vis.labels && (
                    <text x={(from.x + end.x) / 2 + 14} y={(from.y + end.y) / 2 - 12} className="anim-vector-label" opacity={vectorP} style={{ direction: 'ltr' }}>(3, 2)</text>
                  )}
                </g>
              );
            })()}

            {drawTriangle(original, 'var(--anim-orig)', originalP, vis.labels ? ['A', 'B', 'C'] : null)}
            {(ghostDraw > 0.001) && drawTriangle(ghostPoints, 'var(--anim-img)', ghostDraw, vis.labels && !rotating && !sliding ? ['A′', 'B′', 'C′'] : vis.labels ? ['A′', 'B′', 'C′'] : null, true, 0.16)}
          </svg>
          <div className="anim-float-formula" style={{ opacity: Math.max(0.25, pr[3]) }}>
            <MathText tex={config.formulaTex} />
            <span>{config.note}</span>
          </div>
        </div>
      );
    }
  };
}

function buildScene(templateId: AnimationTemplateId, custom: Solution | null, persian: boolean): SceneDef {
  switch (templateId) {
    case 'equation': {
      let solution = custom;
      if (!solution) {
        try { solution = solveEquation('2x + 3 = 11'); } catch { solution = null; }
      }
      if (solution) return buildEquationScene(solution, persian);
      return buildSquareScene(persian);
    }
    case 'squareIdentity': return buildSquareScene(persian);
    case 'factoring': return buildFactoringScene(persian);
    case 'reflect': return buildTransformScene('reflect', persian);
    case 'rotate': return buildTransformScene('rotate', persian);
    case 'translate': return buildTransformScene('translate', persian);
  }
}

export function AnimationTab() {
  const { state, update, notify, persian } = useApp();
  const anim = state.animation;
  const animRef = useRef(anim);
  animRef.current = anim;

  const setAnim = (patch: Partial<AnimationState>) => update({ animation: { ...animRef.current, ...patch } });

  const scene = useMemo(() => buildScene(anim.templateId, anim.custom, persian), [anim.templateId, anim.custom, persian]);
  const sceneKey = `${scene.key}:${persian}`;
  const count = scene.steps.length;

  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stepRef = useRef(0);
  const progressRef = useRef(0);
  stepRef.current = stepIndex;
  progressRef.current = progress;

  // Reset playback whenever the chosen animation changes.
  useEffect(() => {
    stepRef.current = 0;
    progressRef.current = 0;
    setStepIndex(0);
    setProgress(0);
    setPlaying(false);
  }, [sceneKey]);

  // Presets can request an immediate replay by incrementing autoplayToken.
  useEffect(() => {
    if (!anim.autoplayToken) return;
    stepRef.current = 0;
    progressRef.current = 0;
    setStepIndex(0);
    setProgress(0);
    setPlaying(true);
  }, [anim.autoplayToken]);

  // RequestAnimationFrame player: progresses within a step, then moves to the next step.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(90, now - last);
      last = now;
      let p = progressRef.current + dt / (scene.duration / animRef.current.speed);
      let s = stepRef.current;
      if (p >= 1) {
        if (s < count - 1) { s += 1; p = 0; }
        else if (animRef.current.repeat) { s = 0; p = 0; }
        else {
          stepRef.current = s; progressRef.current = 1;
          setStepIndex(s); setProgress(1); setPlaying(false);
          return;
        }
      }
      stepRef.current = s; progressRef.current = p;
      setStepIndex(s); setProgress(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, count, scene.duration, sceneKey]);

  const jump = (step: number, at: 'start' | 'end') => {
    const safeStep = Math.max(0, Math.min(count - 1, step));
    const value = at === 'end' ? 1 : 0;
    stepRef.current = safeStep;
    progressRef.current = value;
    setPlaying(false);
    setStepIndex(safeStep);
    setProgress(value);
  };

  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (stepIndex >= count - 1 && progress >= 0.999) jump(0, 'start');
    setPlaying(true);
  };

  const scrub = (value: number) => {
    const clamped = Math.max(0, Math.min(count, value));
    const s = clamped >= count ? count - 1 : Math.min(count - 1, Math.floor(clamped));
    const p = clamped >= count ? 1 : clamped - Math.floor(clamped);
    stepRef.current = s; progressRef.current = p;
    setPlaying(false); setStepIndex(s); setProgress(p);
  };

  const pr = scene.steps.map((_, i) => (i < stepIndex ? 1 : i === stepIndex ? ease(progress) : 0));
  const current = Math.min(stepIndex, count - 1);
  const isStart = stepIndex === 0 && progress < 0.02 && !playing;
  const totalValue = stepIndex + progress;

  return (
    <div className="tab-panel anim-tab">
      <div className="page-heading">
        <div>
          <h1>انیمیشن ریاضی</h1>
          <p>ساخت، تبدیل و رابطه‌های ریاضی را قدم‌به‌قدم و متحرک ببین؛ سرعت را کم یا زیاد کن و هر مرحله را دوباره پخش کن.</p>
        </div>
        <div className="heading-stats">
          <span><Film size={16} /> شش انیمیشن آموزشی</span>
          <span><Gauge size={16} /> کنترل سرعت و مرحله</span>
        </div>
      </div>

      <section className="card anim-gallery-card">
        <div className="anim-gallery">
          {TEMPLATES.map((template) => (
            <button
              key={template.id} type="button" className={`anim-template ${anim.templateId === template.id ? 'active' : ''}`}
              onClick={() => setAnim({ templateId: template.id })}
              aria-pressed={anim.templateId === template.id}
            >
              <span className="anim-template-emoji">{template.emoji}</span>
              <span className="anim-template-text"><strong>{template.label}</strong><small>{template.description}</small></span>
            </button>
          ))}
        </div>
      </section>

      <div className="anim-layout">
        <section className="card anim-stage-card">
          <div className="anim-stage-head">
            <div>
              <h2>{scene.title}</h2>
              <p>{scene.subtitle}</p>
            </div>
            {anim.templateId === 'equation' && anim.custom && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAnim({ custom: null })} title="بازگشت به معادله نمونه ۲x + ۳ = ۱۱">
                <RotateCw size={15} /> معادله پیش‌فرض
              </button>
            )}
          </div>

          <div className="anim-viewport">
            {anim.visible.stages && (
              <div className="anim-stage-badge">
                <span className="anim-live-dot" /> مرحله {num(current + 1, persian, 0)} از {num(count, persian, 0)}
              </div>
            )}
            {scene.render(pr, anim.visible)}
            {isStart && (
              <button type="button" className="anim-start-overlay" onClick={togglePlay} aria-label="پخش انیمیشن">
                <span className="anim-start-play"><Play size={28} /></span>
                <span>برای شروع انیمیشن کلیک کن</span>
              </button>
            )}
          </div>

          <div className="anim-timeline">
            <input
              type="range" min={0} max={count} step={0.001} value={totalValue}
              onChange={(e) => scrub(Number(e.target.value))}
              aria-label="زمان انیمیشن"
            />
            <div className="anim-timeline-marks">
              {scene.steps.map((s, i) => (
                <button
                  key={i} type="button"
                  className={`anim-mark ${i < stepIndex ? 'done' : ''} ${i === stepIndex ? 'current' : ''}`}
                  style={{ right: `${(i / Math.max(1, count - 1)) * 100}%` }}
                  onClick={() => jump(i, 'start')}
                  title={`${i + 1}. ${s.title}`}
                  aria-label={`رفتن به مرحله ${i + 1}: ${s.title}`}
                />
              ))}
            </div>
          </div>

          <div className="anim-controls">
            <button type="button" className="icon-btn icon-btn-bordered" onClick={() => jump(0, 'start')} title="بازنشانی انیمیشن" aria-label="بازنشانی انیمیشن"><RotateCcw size={19} /></button>
            <button type="button" className="icon-btn icon-btn-bordered" onClick={() => (stepIndex > 0 ? jump(stepIndex - 1, 'end') : jump(0, 'start'))} title="مرحله قبل" aria-label="مرحله قبل" disabled={stepIndex === 0 && progress === 0}><StepBack size={20} /></button>
            <button type="button" className="anim-play-btn" onClick={togglePlay} title={playing ? 'توقف' : 'پخش'} aria-label={playing ? 'توقف انیمیشن' : 'پخش انیمیشن'}>
              {playing ? <Pause size={26} /> : <Play size={26} />}
            </button>
            <button type="button" className="icon-btn icon-btn-bordered" onClick={() => jump(stepIndex + 1, 'end')} title="مرحله بعد" aria-label="مرحله بعد" disabled={stepIndex >= count - 1 && progress >= 1}><StepForward size={20} /></button>
            <button type="button" className={`icon-btn icon-btn-bordered ${anim.repeat ? 'active' : ''}`} onClick={() => setAnim({ repeat: !anim.repeat })} title="تکرار خودکار انیمیشن" aria-label="تکرار خودکار انیمیشن" aria-pressed={anim.repeat}><Repeat size={19} /></button>
            <span className="anim-speed-readout" title="سرعت پخش">سرعت {num(anim.speed, persian, 2)}×</span>
          </div>
        </section>

        <aside className="anim-side">
          <section className="card">
            <div className="card-title-row"><h2><SlidersHorizontal size={18} /> تنظیمات پخش</h2></div>
            <label className="field-label">
              <span>سرعت انیمیشن: {num(anim.speed, persian, 2)}×</span>
              <input type="range" min={0.5} max={2} step={0.25} value={anim.speed} onChange={(e) => setAnim({ speed: Number(e.target.value) })} />
            </label>
            <div className="speed-presets">
              {[0.5, 1, 1.5, 2].map((speed) => (
                <button key={speed} type="button" className={`example-chip ${anim.speed === speed ? 'active' : ''}`} onClick={() => setAnim({ speed })} dir="ltr">{speed}×</button>
              ))}
            </div>
            <label className="switch-row compact">
              <input type="checkbox" checked={anim.repeat} onChange={(e) => setAnim({ repeat: e.target.checked })} />
              <span><strong>تکرار خودکار</strong><small>پس از مرحله آخر، انیمیشن از ابتدا پخش می‌شود.</small></span>
            </label>
            <div className="visibility-toggles">
              <span className="side-label"><Eye size={15} /> نمایش اجزا</span>
              <label className="check-chip"><input type="checkbox" checked={anim.visible.stages} onChange={(e) => setAnim({ visible: { ...anim.visible, stages: e.target.checked } })} /> برچسب مرحله</label>
              <label className="check-chip"><input type="checkbox" checked={anim.visible.labels} onChange={(e) => setAnim({ visible: { ...anim.visible, labels: e.target.checked } })} /> نام و اندازه‌ها</label>
              <label className="check-chip"><input type="checkbox" checked={anim.visible.axes} onChange={(e) => setAnim({ visible: { ...anim.visible, axes: e.target.checked } })} /> محورها و شبکه</label>
            </div>
            <div className="info-banner compact">
              <Info size={16} />
              <span>انیمیشن‌ها فقط نمایش نیستند؛ هر مرحله یک عملیات ریاضی درست است. سرعت را برای توضیح کلاسی کم کن.</span>
            </div>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><Film size={18} /> مراحل انیمیشن</h2><span className="badge badge-neutral">{num(count, persian, 0)} مرحله</span></div>
            <ol className="anim-step-list">
              {scene.steps.map((s, i) => (
                <li key={i}>
                  <button type="button" className={`anim-step-item ${i === current ? 'active' : ''} ${i < current ? 'done' : ''}`} onClick={() => jump(i, 'start')}>
                    <span className="anim-step-number">{num(i + 1, persian, 0)}</span>
                    <span className="anim-step-text"><strong>{s.title}</strong><small>{s.note}</small></span>
                  </button>
                </li>
              ))}
            </ol>
          </section>

          <section className="card tips-card">
            <div className="card-title-row"><h2><Info size={18} /> نکته برای تدریس</h2></div>
            <ul className="tips-list">
              <li>با دکمه‌های «مرحله قبل» و «مرحله بعد» می‌توانی بعد از هر تبدیل، از دانش‌آموزان توضیح مرحله را بپرسی.</li>
              <li>لغزنده زمان را بکش و انیمیشن را در وسط یک تبدیل نگه دار؛ سپس از دانش‌آموز بخواه ادامه را پیش‌بینی کند.</li>
              <li>برای ساختن انیمیشن از یک معادله دلخواه، آن را در «جبر و معادله» حل کن و «نمایش در انیمیشن» را بزن.</li>
            </ul>
          </section>
        </aside>
      </div>

      <AnimationPresets />
    </div>
  );
}
