import type { ReactNode } from 'react';
import type { SceneKind } from '../../data/textbook/types';
import { MathText } from '../../components/MathText';
import { toPersianDigits } from '../../lib/digits';

export interface AnimVisible { stages: boolean; labels: boolean; axes: boolean }
export interface SceneStep { title: string; note: string }
export interface SceneParamDef { key: string; label: string; min: number; max: number; step: number }
interface Ctx { pr: number[]; vis: AnimVisible; p: Record<string, number>; fa: boolean }
interface SceneDef {
  defaults: Record<string, number>;
  params: SceneParamDef[];
  duration?: number;
  formula: (p: Record<string, number>) => string;
  steps: (p: Record<string, number>) => SceneStep[];
  render: (c: Ctx) => ReactNode;
}
export interface ResolvedScene {
  kind: SceneKind; title: string; subtitle: string; formulaTex: string; params: SceneParamDef[];
  defaults: Record<string, number>; steps: SceneStep[]; duration: number;
  render: (pr: number[], vis: AnimVisible, params: Record<string, number>, fa: boolean) => ReactNode;
}

const C = { base: '#4338ca', a: '#6366f1', b: '#f59e0b', c: '#10b981', red: '#ef4444', ink: '#1e293b', mute: '#64748b' };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const F = (v: number, fa: boolean, digits = 2) => {
  const r = Number(v.toFixed(digits));
  const t = Number.isInteger(r) ? String(r) : String(r);
  return fa ? toPersianDigits(t) : t;
};
const gcd = (a: number, b: number): number => { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) { [a, b] = [b, a % b]; } return a || 1; };
const lcm = (a: number, b: number) => Math.abs(a * b) / gcd(a, b);
const primeFactors = (n: number): number[] => {
  const out: number[] = []; let x = Math.abs(Math.round(n));
  for (let d = 2; d * d <= x; d++) { while (x % d === 0) { out.push(d); x /= d; } }
  if (x > 1) out.push(x);
  return out;
};
const primeList = (n: number): number[] => { const o: number[] = []; for (let i = 2; i <= n; i++) if (primeFactors(i).length === 1) o.push(i); return o; };

/** Fit a list of math-space points into an SVG box. */
function fitter(pts: [number, number][], w = 900, h = 460, pad = 46) {
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs); const maxX = Math.max(...xs); const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const s = Math.min((w - 2 * pad) / Math.max(0.001, maxX - minX), (h - 2 * pad) / Math.max(0.001, maxY - minY));
  const ox = (w - (maxX - minX) * s) / 2 - minX * s; const oy = (h + (maxY - minY) * s) / 2 + minY * s;
  return { s, X: (x: number) => ox + x * s, Y: (y: number) => oy - y * s };
}

function Axes({ ox, oy, s, x0, x1, y0, y1 }: { ox: number; oy: number; s: number; x0: number; x1: number; y0: number; y1: number }) {
  const lines: ReactNode[] = [];
  for (let x = Math.ceil(x0); x <= x1; x++) lines.push(<line key={`gx${x}`} x1={ox + x * s} y1={oy - y0 * s} x2={ox + x * s} y2={oy - y1 * s} stroke={x === 0 ? '#94a3b8' : '#e2e8f0'} strokeWidth={x === 0 ? 2 : 1} />);
  for (let y = Math.ceil(y0); y <= y1; y++) lines.push(<line key={`gy${y}`} x1={ox + x0 * s} y1={oy - y * s} x2={ox + x1 * s} y2={oy - y * s} stroke={y === 0 ? '#94a3b8' : '#e2e8f0'} strokeWidth={y === 0 ? 2 : 1} />);
  return <g>{lines}</g>;
}

const Poly = ({ pts, fill = C.a, fillOpacity = 0.25, stroke = C.base, width = 3, dash, opacity = 1 }: { pts: [number, number][]; fill?: string; fillOpacity?: number; stroke?: string; width?: number; dash?: string; opacity?: number }) => (
  <polygon points={pts.map((p) => p.join(',')).join(' ')} fill={fill} fillOpacity={fillOpacity} stroke={stroke} strokeWidth={width} strokeDasharray={dash} strokeLinejoin="round" opacity={opacity} />
);

/** Square built on the outside of segment p1→p2 (away from `away` point). */
function squareOn(p1: [number, number], p2: [number, number], away: [number, number]): [number, number][] {
  const dx = p2[0] - p1[0]; const dy = p2[1] - p1[1];
  let n: [number, number] = [-dy, dx];
  const mid: [number, number] = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const toAway: [number, number] = [away[0] - mid[0], away[1] - mid[1]];
  if (n[0] * toAway[0] + n[1] * toAway[1] > 0) n = [-n[0], -n[1]];
  return [p1, p2, [p2[0] + n[0], p2[1] + n[1]], [p1[0] + n[0], p1[1] + n[1]]];
}

/** SVG arc path (screen coordinates) from angle a1 to a2 (degrees, counter-clockwise, y-up). */
function arcPath(cx: number, cy: number, r: number, a1: number, a2: number): string {
  const to = (a: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy - r * Math.sin((a * Math.PI) / 180)];
  const [x1, y1] = to(a1); const [x2, y2] = to(a2);
  const large = Math.abs(a2 - a1) > 180 ? 1 : 0;
  const sweep = a2 > a1 ? 0 : 1;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

const svgProps = (label: string) => ({ viewBox: '0 0 900 460', className: 'anim-svg cscene-svg', role: 'img', 'aria-label': label } as const);

// ---------------------------------------------------------------------------
// 1. numberLine
// ---------------------------------------------------------------------------
const numberLine: SceneDef = {
  defaults: { start: -2, a: 5, b: -8 }, params: [
    { key: 'start', label: 'نقطهٔ شروع', min: -6, max: 6, step: 1 },
    { key: 'a', label: 'حرکت اول', min: -9, max: 9, step: 1 },
    { key: 'b', label: 'حرکت دوم', min: -9, max: 9, step: 1 }],
  formula: (p) => `${p.start < 0 ? '(' + p.start + ')' : p.start} + ${p.a < 0 ? '(' + p.a + ')' : p.a} + ${p.b < 0 ? '(' + p.b + ')' : p.b} = ${p.start + p.a + p.b}`,
  steps: (p) => {
    const r = p.start + p.a + p.b;
    return [
      { title: 'نقطهٔ شروع', note: `روی محور اعداد نقطهٔ ${p.start} را علامت می‌زنیم.` },
      { title: 'حرکت اول', note: `به اندازهٔ ${p.a} حرکت می‌کنیم؛ ${p.a >= 0 ? 'به سمت راست' : 'به سمت چپ'}. به ${p.start + p.a} می‌رسیم.` },
      { title: 'حرکت دوم', note: `سپس ${Math.abs(p.b)} واحد ${p.b >= 0 ? 'به راست' : 'به چپ'} می‌رویم و به ${r} می‌رسیم.` },
      { title: 'نتیجه', note: `${p.start} + (${p.a}) + (${p.b}) = ${r}. جمع عددهای علامت‌دار یعنی حرکت روی محور اعداد.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const unit = 34; const cx = 450; const cy = 250; const tx = (v: number) => cx + v * unit;
    const pos = pr[2] >= 1 ? p.start + p.a + p.b : pr[1] > 0 ? (pr[1] >= 1 ? p.start + p.a : p.start) : p.start;
    const x1 = p.start; const x2 = p.start + p.a; const x3 = p.start + p.a + p.b;
    const move1 = pr[1] > 0 ? (pr[1] >= 1 ? x2 : p.start) : p.start;
    const move2 = pr[2] > 0 ? (pr[2] >= 1 ? x3 : x2) : x2;
    const cur = pr[2] > 0 ? (pr[2] >= 1 ? x3 : pr[2] > 0 ? move2 : x2) : pr[1] > 0 ? (pr[1] >= 1 ? x2 : move1) : p.start;
    void pos;
    return (
      <svg {...svgProps('محور اعداد و جمع عددهای علامت‌دار')}>
        <line x1={tx(-13)} y1={cy} x2={tx(13)} y2={cy} stroke={C.ink} strokeWidth={3} />
        {Array.from({ length: 27 }, (_, i) => i - 13).map((v) => (
          <g key={v}>
            <line x1={tx(v)} y1={cy - 8} x2={tx(v)} y2={cy + 8} stroke={C.ink} strokeWidth={v === 0 ? 3 : 1.5} />
            {vis.labels && v % 2 === 0 && <text x={tx(v)} y={cy + 32} textAnchor="middle" className="anim-side-label small" style={{ direction: 'ltr' }}>{F(v, fa, 0)}</text>}
          </g>
        ))}
        {pr[1] > 0 && Math.abs(p.a) > 0 && (
          <g opacity={Math.min(1, pr[1] * 3)}>
            <line x1={tx(x1)} y1={cy - 30} x2={tx(x2)} y2={cy - 30} stroke={C.a} strokeWidth={5} strokeLinecap="round" />
            <path d={`M ${tx(x2)} ${cy - 30} l ${p.a >= 0 ? -12 : 12} -7 l 0 14 z`} fill={C.a} />
          </g>
        )}
        {pr[2] > 0 && Math.abs(p.b) > 0 && (
          <g opacity={Math.min(1, pr[2] * 3)}>
            <line x1={tx(x2)} y1={cy - 62} x2={tx(x3)} y2={cy - 62} stroke={C.b} strokeWidth={5} strokeLinecap="round" />
            <path d={`M ${tx(x3)} ${cy - 62} l ${p.b >= 0 ? -12 : 12} -7 l 0 14 z`} fill={C.b} />
          </g>
        )}
        <circle cx={tx(zero(cur, p))} cy={cy} r={11} fill={C.base} />
        <text x={tx(cur)} y={cy - 14} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>{F(cur, fa, 0)}</text>
        <text x={tx(x3)} y={cy + 70} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }} opacity={pr[3]}>{F(x3, fa, 0)}</text>
      </svg>
    );
  }
};
/** The moving dot is between two integer stops while a move animates. */
function zero(cur: number, _p: Record<string, number>) { return cur; }
void numberLine;

// ---------------------------------------------------------------------------
// 2. balance
// ---------------------------------------------------------------------------
const balance: SceneDef = {
  defaults: { a: 2, b: 3, c: 11 }, params: [
    { key: 'a', label: 'ضریب x', min: 1, max: 5, step: 1 },
    { key: 'b', label: 'عدد ثابت', min: -6, max: 9, step: 1 },
    { key: 'c', label: 'عدد مقابل', min: -6, max: 20, step: 1 }],
  formula: (p) => `${p.a}x ${p.b < 0 ? '-' : '+'} ${Math.abs(p.b)} = ${p.c} \\;\\Rightarrow\\; x = ${((p.c - p.b) / p.a).toFixed(2).replace(/\.00$/, '')}`,
  steps: (p) => {
    const x = (p.c - p.b) / p.a; const d = p.c - p.b;
    const bAbs = Math.abs(p.b);
    const bOp = p.b > 0 ? '−' : '+';
    const bWord = p.b > 0 ? 'کم' : 'اضافه';
    const sign = p.b < 0 ? '−' : '+';
    const xText = Number.isInteger(x) ? `${x}` : x.toFixed(2);
    return [
      { title: 'معادله و ترازو', note: `معادلهٔ ${p.a}x ${sign} ${bAbs} = ${p.c} مثل یک ترازوی متعادل است؛ هر کاری روی یک کفه انجام شود باید روی کفهٔ دیگر هم انجام شود.` },
      p.b !== 0
        ? { title: `${bWord} کردن ${bAbs} از دو کفه`, note: `از هر دو سمت ${bAbs} ${bWord} می‌کنیم: ${p.a}x ${sign} ${bAbs} ${bOp} ${bAbs} = ${p.c} ${bOp} ${bAbs}؛ یعنی روی هر دو کفه ${bOp} ${bAbs} می‌نویسیم.` }
        : { title: 'عدد ثابت صفر است', note: `در این معادله عدد ثابت کنار ${p.a}x صفر است؛ پس فقط باید دو طرف را تقسیم کنیم.` },
      { title: 'ساده شدن دو طرف', note: `${p.a}x = ${d}؛ دو کفه هنوز برابرند.` },
      { title: `تقسیم دو کفه بر ${p.a}`, note: `هر دو سمت را بر ${p.a} تقسیم می‌کنیم: ${p.a}x ÷ ${p.a} = ${d} ÷ ${p.a}.` },
      { title: 'بررسی پاسخ', note: `${p.a} × (${xText}) ${sign} ${bAbs} = ${p.c}؛ دو طرف برابر شد.` }
    ];
  },
  render: ({ pr, p, fa }) => {
    const step = pr[1] < 1 ? 0 : pr[2] < 1 ? 1 : pr[3] < 1 ? 2 : pr[4] < 1 ? 3 : 4;
    const x = (p.c - p.b) / p.a; const d = p.c - p.b;
    const bAbs = Math.abs(p.b);
    const bOp = p.b > 0 ? '−' : '+';
    const bSign = p.b < 0 ? '−' : '+';
    const keepConstTiles = step <= 1;
    const xsLeft = step <= 2 ? p.a : 1;
    const tiles = (n: number, x0: number, y: number, color: string, label: string | number) => Array.from({ length: Math.min(Math.max(0, n), 20) }, (_, i) => (
      <g key={`${label}${i}`}>
        <rect x={x0 + i * 34} y={y} width={26} height={26} rx={6} fill={color} />
        <text x={x0 + i * 34 + 13} y={y + 18} textAnchor="middle" fontSize="12" fill="#fff" style={{ direction: 'ltr' }}>{fa ? '۱' : '1'}</text>
      </g>
    ));
    const xTiles = (n: number, x0: number, y: number) => Array.from({ length: Math.min(n, 8) }, (_, i) => (
      <g key={`x${i}`}><rect x={x0 + i * 60} y={y} width={52} height={30} rx={7} fill={C.a} /><text x={x0 + i * 60 + 26} y={y + 21} textAnchor="middle" fill="#fff" fontWeight="700" style={{ direction: 'ltr' }}>x</text></g>
    ));
    const eqs = [
      `${p.a}x ${bSign} ${bAbs} = ${p.c}`,
      p.b !== 0 ? `${p.a}x ${bSign} ${bAbs} ${bOp} ${bAbs} = ${p.c} ${bOp} ${bAbs}` : `${p.a}x = ${p.c}`,
      `${p.a}x = ${d}`,
      `${p.a}x / ${p.a} = ${d} / ${p.a}`,
      `x = ${Number.isInteger(x) ? x : '\\frac{' + d + '}{' + p.a + '}'}`
    ];
    const leftText = step <= 1 ? `${p.a}x ${bSign} ${bAbs}` : step === 2 ? `${p.a}x` : step === 3 ? `${p.a}x` : 'x';
    const rightText = step <= 1 ? `${p.c}` : step === 2 ? `${d}` : step === 3 ? `${d}` : Number.isInteger(x) ? `${x}` : x.toFixed(2);
    const opChip = step === 1 && p.b !== 0 ? `${bOp} ${bAbs}` : step === 3 ? `÷ ${p.a}` : '';
    return (
      <div className="cscene-stack">
        <svg {...svgProps('ترازوی معادله')}>
          <line x1={450} y1={230} x2={450} y2={400} stroke={C.ink} strokeWidth={6} />
          <polygon points="410,410 490,410 450,380" fill={C.ink} />
          <line x1={170} y1={120} x2={730} y2={120} stroke={C.ink} strokeWidth={8} strokeLinecap="round" />
          <line x1={450} y1={120} x2={450} y2={70} stroke={C.ink} strokeWidth={5} />
          <circle cx={450} cy={68} r={10} fill={C.b} />
          <line x1={170} y1={120} x2={170} y2={260} stroke={C.mute} strokeWidth={3} />
          <line x1={730} y1={120} x2={730} y2={260} stroke={C.mute} strokeWidth={3} />
          {opChip && <g><rect x={100} y={82} width={140} height={32} rx={16} fill="#eef2ff" stroke="#c7d2fe" strokeWidth={2} /><text x={170} y={103} textAnchor="middle" className="anim-op-chip-svg" style={{ direction: 'ltr' }}>{opChip}</text></g>}
          {opChip && <g><rect x={660} y={82} width={140} height={32} rx={16} fill="#eef2ff" stroke="#c7d2fe" strokeWidth={2} /><text x={730} y={103} textAnchor="middle" className="anim-op-chip-svg" style={{ direction: 'ltr' }}>{opChip}</text></g>}
          <path d="M 110 260 Q 170 320 230 260 Z" fill={C.base} fillOpacity={0.12} stroke={C.base} strokeWidth={3} />
          <path d="M 670 260 Q 730 320 790 260 Z" fill={C.base} fillOpacity={0.12} stroke={C.base} strokeWidth={3} />
          {xTiles(xsLeft, 105, 222)}
          {keepConstTiles && tiles(Math.max(0, p.b), 105, 258, C.b, 0)}
          {keepConstTiles && p.b < 0 && tiles(Math.max(0, -p.b), 105, 258, '#ef4444', 0)}
          {step <= 1 && tiles(Math.max(0, p.c), 668, 258, C.c, 1)}
          {step === 2 && tiles(Math.max(0, d), 668, 258, C.c, 1)}
          {step === 4 && <g><circle cx={450} cy={150} r={22} fill={C.c} /><path d="M 440 150 l 8 8 l 14 -16" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" /></g>}
          <text x={170} y={300} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{leftText}</text>
          <text x={730} y={300} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{rightText}</text>
        </svg>
        <div className="cscene-eq"><MathText tex={eqs[step]} block /></div>
      </div>
    );
  }
};

// ---------------------------------------------------------------------------
// 3. identity area models: (a+b)^2, (a-b)^2, a^2-b^2
// ---------------------------------------------------------------------------
function identityPlus(): SceneDef {
  const P = { a: 3, b: 2 };
  const def: SceneDef = {
    defaults: P, params: [{ key: 'a', label: 'طول a', min: 2, max: 6, step: 1 }, { key: 'b', label: 'طول b', min: 1, max: 5, step: 1 }],
    formula: (p) => `(a+b)^2 = a^2 + 2ab + b^2 \\;\\Rightarrow\\; (${p.a}+${p.b})^2 = ${p.a * p.a} + ${2 * p.a * p.b} + ${p.b * p.b} = ${(p.a + p.b) ** 2}`,
    steps: (p) => [
      { title: 'مربع بزرگ', note: `مربعی با ضلع a + b رسم می‌کنیم؛ مساحت آن (a + b)² است.` },
      { title: 'تقسیم ضلع‌ها', note: 'هر ضلع را به دو بخش a و b تقسیم می‌کنیم و دو خط می‌کشیم.' },
      { title: 'مربع a²', note: `بخش a×a مساحتش a² = ${p.a * p.a} است.` },
      { title: 'دو مستطیل ab', note: `دو مستطیل a×b داریم؛ مساحت هر کدام ab = ${p.a * p.b} و مجموعشان 2ab = ${2 * p.a * p.b} است.` },
      { title: 'مربع b²', note: `بخش b×b مساحتش b² = ${p.b * p.b} است.` },
      { title: 'اتحاد مربع', note: `جمع چهار بخش: (${p.a}+${p.b})² = ${p.a * p.a} + ${2 * p.a * p.b} + ${p.b * p.b} = ${(p.a + p.b) ** 2}.` }
    ],
    render: ({ pr, vis, p, fa }) => {
      const u = 64; const x0 = 450 - ((p.a + p.b) * u) / 2; const y0 = 40;
      const a = p.a * u; const b = p.b * u; const t = a + b;
      return (
        <svg {...svgProps('مدل مساحت اتحاد مربع')}>
          <rect x={x0} y={y0} width={t} height={t} fill={C.base} opacity={0.1 * pr[0]} />
          <rect x={x0} y={y0} width={t} height={t} fill="none" stroke={C.base} strokeWidth={4} opacity={pr[0]} />
          <rect x={x0} y={y0} width={a} height={a} fill={C.a} opacity={0.75 * pr[2]} />
          <rect x={x0 + a} y={y0} width={b} height={a} fill={C.b} opacity={0.7 * pr[3]} />
          <rect x={x0} y={y0 + a} width={a} height={b} fill="#fbbf24" opacity={0.7 * pr[3]} />
          <rect x={x0 + a} y={y0 + a} width={b} height={b} fill={C.c} opacity={0.75 * pr[4]} />
          <line x1={x0 + a} y1={y0} x2={x0 + a} y2={y0 + t} stroke={C.ink} strokeWidth={3} opacity={pr[1]} />
          <line x1={x0} y1={y0 + a} x2={x0 + t} y2={y0 + a} stroke={C.ink} strokeWidth={3} opacity={pr[1]} />
          {vis.labels && <>
            <text x={x0 + a / 2} y={y0 + a / 2 + 8} textAnchor="middle" className="anim-region-label" opacity={pr[2]}>a²</text>
            <text x={x0 + a + b / 2} y={y0 + a / 2 + 8} textAnchor="middle" className="anim-region-label" opacity={pr[3]}>ab</text>
            <text x={x0 + a / 2} y={y0 + a + b / 2 + 8} textAnchor="middle" className="anim-region-label" opacity={pr[3]}>ab</text>
            <text x={x0 + a + b / 2} y={y0 + a + b / 2 + 8} textAnchor="middle" className="anim-region-label" opacity={pr[4]}>b²</text>
            <text x={x0 + a / 2} y={y0 + t + 28} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.a, fa, 0)}</text>
            <text x={x0 + a + b / 2} y={y0 + t + 28} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.b, fa, 0)}</text>
          </>}
          <g opacity={pr[5]}><text x={450} y={y0 + t + 70} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>({F(p.a, fa, 0)} + {F(p.b, fa, 0)})² = {F(p.a * p.a, fa, 0)} + {F(2 * p.a * p.b, fa, 0)} + {F(p.b * p.b, fa, 0)} = {F((p.a + p.b) ** 2, fa, 0)}</text></g>
        </svg>
      );
    }
  };
  return def;
}

function identityMinus(): SceneDef {
  return {
    defaults: { a: 5, b: 2 }, params: [{ key: 'a', label: 'طول a', min: 3, max: 7, step: 1 }, { key: 'b', label: 'طول b', min: 1, max: 5, step: 1 }],
    formula: (p) => `(a-b)^2 = a^2 - 2ab + b^2 \\;\\Rightarrow\\; (${p.a}-${p.b})^2 = ${p.a * p.a} - ${2 * p.a * p.b} + ${p.b * p.b} = ${(p.a - p.b) ** 2}`,
    steps: (p) => [
      { title: 'مربع بزرگ', note: `مربعی با ضلع a = ${p.a} رسم می‌کنیم؛ مساحت آن a² = ${p.a * p.a} است.` },
      { title: 'بریدن b از دو ضلع', note: `از هر ضلع به اندازهٔ b = ${p.b} کم می‌کنیم. قسمت باقی‌مانده مربعی با ضلع a − b است.` },
      { title: 'کم کردن دو مستطیل', note: `دو مستطیل a×b کم می‌شوند؛ مساحتشان 2ab = ${2 * p.a * p.b} است.` },
      { title: 'اضافه کردن مربع گوشه', note: `مربع کوچک b×b دو بار کم شده بود؛ یک بار اضافه می‌کنیم: + b² = ${p.b * p.b}.` },
      { title: 'اتحاد مربع تفاضل', note: `(${p.a}−${p.b})² = ${p.a * p.a} − ${2 * p.a * p.b} + ${p.b * p.b} = ${(p.a - p.b) ** 2}.` }
    ],
    render: ({ pr, vis, p, fa }) => {
      const u = 62; const x0 = 450 - (p.a * u) / 2; const y0 = 40; const a = p.a * u; const b = p.b * u; const s = a - b;
      const need = Math.min(1, (pr[1] + pr[4]) * 4);
      return (
        <svg {...svgProps('مدل مساحت اتحاد مربع تفاضل')}>
          <rect x={x0} y={y0} width={a} height={a} fill={C.base} opacity={0.12} />
          <rect x={x0} y={y0} width={a} height={a} fill="none" stroke={C.base} strokeWidth={4} />
          <rect x={x0} y={y0} width={b} height={a} fill={C.red} opacity={0.28 * pr[2]} />
          <rect x={x0} y={y0 + a - b} width={a} height={b} fill={C.red} opacity={0.28 * pr[2]} />
          <rect x={x0} y={y0 + a - b} width={b} height={b} fill={C.c} opacity={0.75 * pr[3]} />
          <rect x={x0 + b} y={y0 + b} width={s} height={s} fill={C.a} opacity={0.65 * pr[1]} stroke={C.base} strokeWidth={4} strokeDasharray={need >= 1 ? undefined : '8 6'} />
          {vis.labels && <>
            <text x={x0 + b + s / 2} y={y0 + b + s / 2 + 8} textAnchor="middle" className="anim-region-label">(a−b)²</text>
            <text x={x0 + b / 2} y={y0 + a / 2} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>ab</text>
            <text x={x0 + a / 2} y={y0 + a - b / 2 + 5} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>ab</text>
            <text x={x0 + b / 2} y={y0 + a - b / 2 + 5} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>b²</text>
          </>}
          <g opacity={pr[4]}><text x={450} y={y0 + a + 60} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>({F(p.a, fa, 0)} − {F(p.b, fa, 0)})² = {F(p.a * p.a, fa, 0)} − {F(2 * p.a * p.b, fa, 0)} + {F(p.b * p.b, fa, 0)} = {F((p.a - p.b) ** 2, fa, 0)}</text></g>
        </svg>
      );
    }
  };
}

function diffSquares(): SceneDef {
  return {
    defaults: { a: 5, b: 3 }, params: [{ key: 'a', label: 'طول a', min: 3, max: 7, step: 1 }, { key: 'b', label: 'طول b', min: 1, max: 6, step: 1 }],
    formula: (p) => `a^2 - b^2 = (a-b)(a+b) \\;\\Rightarrow\\; ${p.a ** 2} - ${p.b ** 2} = (${p.a - p.b})(${p.a + p.b}) = ${p.a ** 2 - p.b ** 2}`,
    steps: (p) => [
      { title: 'مربع a²', note: `مربع بزرگ با ضلع a = ${p.a} و مساحت ${p.a * p.a}.` },
      { title: 'حذف مربع b²', note: `مربع کوچک با ضلع b = ${p.b} از گوشه کم می‌شود؛ باقی‌مانده a² − b² است.` },
      { title: 'برش و جابه‌جایی', note: 'باقی‌مانده را به دو مستطیل با عرض (a − b) می‌بریم.' },
      { title: 'مستطیل (a−b)(a+b)', note: `دو مستطیل کنار هم مستطیلی با ابعاد (${p.a}−${p.b}) و (${p.a}+${p.b}) می‌سازند؛ مساحت ${p.a ** 2 - p.b ** 2}.` }
    ],
    render: ({ pr, vis, p, fa }) => {
      const u = 58; const x0 = 260; const y0 = 50; const a = p.a * u; const b = p.b * u;
      const move = pr[2];
      return (
        <svg {...svgProps('مدل مساحت اتحاد مزدوج')}>
          <rect x={x0} y={y0} width={a} height={a} fill={C.a} opacity={0.5} stroke={C.base} strokeWidth={3} />
          <rect x={x0} y={y0 + a - b} width={b} height={b} fill="#f1f5f9" stroke={C.mute} strokeWidth={2} strokeDasharray="6 5" opacity={pr[1]} />
          <line x1={x0} y1={y0 + a - b} x2={x0 + a} y2={y0 + a - b} stroke={C.ink} strokeWidth={2} opacity={pr[1]} />
          <line x1={x0 + b} y1={y0 + a - b} x2={x0 + b} y2={y0 + a} stroke={C.ink} strokeWidth={2} opacity={pr[1]} />
          <g transform={`translate(${move * (a + 30)} ${-move * (y0 + 20)})`} opacity={move}>
            <rect x={x0} y={y0 + a - b} width={a} height={b} fill={C.b} opacity={0.65} stroke={C.base} strokeWidth={3} />
          </g>
          {vis.labels && <>
            <text x={x0 + a / 2} y={y0 + (a - b) / 2 + 10} textAnchor="middle" className="anim-region-label">a² − b²</text>
            <text x={x0 + a / 2} y={y0 + a + 32} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.a, fa, 0)}</text>
            <text x={x0 + a + 26} y={y0 + a / 2} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.a, fa, 0)}</text>
          </>}
          <g opacity={pr[3]}>
            <text x={450} y={y0 + a + 66} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>({F(p.a, fa, 0)} − {F(p.b, fa, 0)})({F(p.a, fa, 0)} + {F(p.b, fa, 0)}) = {F(p.a ** 2 - p.b ** 2, fa, 0)}</text>
          </g>
        </svg>
      );
    }
  };
}

// ---------------------------------------------------------------------------
// 4. factorTiles: ax + ak = a(x+k)
// ---------------------------------------------------------------------------
const factorTiles: SceneDef = {
  defaults: { a: 3, k: 2 }, params: [{ key: 'a', label: 'تعداد دسته‌ها', min: 2, max: 5, step: 1 }, { key: 'k', label: 'واحدهای هر دسته', min: 1, max: 4, step: 1 }],
  formula: (p) => `${p.a}x + ${p.a * p.k} = ${p.a}(x + ${p.k})`,
  steps: (p) => [
    { title: 'کاشی‌های عبارت', note: `عبارت ${p.a}x + ${p.a * p.k} یعنی ${p.a} کاشی x و ${p.a * p.k} کاشی واحد.` },
    { title: 'گروه‌بندی', note: `کاشی‌ها را در ${p.a} گروه مساوی تقسیم می‌کنیم؛ هر گروه یک x و ${p.k} واحد دارد.` },
    { title: 'بیرون کشیدن عامل مشترک', note: `هر گروه (x + ${p.k}) است؛ پس ${p.a} بار (x + ${p.k}) داریم.` },
    { title: 'نتیجه', note: `${p.a}x + ${p.a * p.k} = ${p.a}(x + ${p.k}). با ضرب توزیعی هم بررسی می‌شود.` }
  ],
  render: ({ pr, vis, p, fa }) => {
    const rows = Math.max(1, p.a);
    return (
      <svg {...svgProps('کاشی‌های جبری و تجزیه')}>
        {Array.from({ length: rows }, (_, i) => {
          const y = 24 + i * 82;
          return (
            <g key={i}>
              <rect x={210} y={y} width={500} height={68} rx={14} fill={C.c} fillOpacity={0.08 * pr[1]} stroke={C.c} strokeWidth={2.5} strokeDasharray="9 7" opacity={Math.max(0.25, pr[1])} />
              <g opacity={pr[0]} transform={`translate(0 ${(1 - pr[0]) * 10})`}>
                <rect x={232} y={y + 16} width={150} height={36} rx={7} fill={C.a} />
                <text x={307} y={y + 40} textAnchor="middle" fill="#fff" fontWeight="700" style={{ direction: 'ltr' }}>x</text>
                {Array.from({ length: p.k }, (_, j) => (
                  <g key={j}><rect x={400 + j * 36} y={y + 18} width={30} height={30} rx={6} fill={C.b} /><text x={415 + j * 36} y={y + 38} textAnchor="middle" fontSize="12" fill="#fff" style={{ direction: 'ltr' }}>1</text></g>
                ))}
              </g>
              {vis.labels && <text x={640} y={y + 41} textAnchor="middle" className="anim-group-label" opacity={pr[2]} style={{ direction: 'ltr' }}>x + {F(p.k, fa, 0)}</text>}
            </g>
          );
        })}
        <text x={450} y={430} textAnchor="middle" className="anim-group-label" opacity={pr[3]} style={{ direction: 'ltr' }}>{F(p.a, fa, 0)}x + {F(p.a * p.k, fa, 0)} = {F(p.a, fa, 0)}(x + {F(p.k, fa, 0)})</text>
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 5. fractionBar
// ---------------------------------------------------------------------------
const fractionBar: SceneDef = {
  defaults: { a: 1, b: 2, c: 1, d: 3 }, params: [
    { key: 'a', label: 'صورت کسر اول', min: 1, max: 4, step: 1 }, { key: 'b', label: 'مخرج کسر اول', min: 2, max: 6, step: 1 },
    { key: 'c', label: 'صورت کسر دوم', min: 1, max: 4, step: 1 }, { key: 'd', label: 'مخرج کسر دوم', min: 2, max: 6, step: 1 }],
  formula: (p) => `\\frac{${p.a}}{${p.b}} + \\frac{${p.c}}{${p.d}} = ${(() => { const l = lcm(p.b, p.d); const n = p.a * (l / p.b) + p.c * (l / p.d); const g = gcd(n, l); return `\\frac{${n / g}}{${l / g}}`; })()}`,
  steps: (p) => {
    const l = lcm(p.b, p.d); const n = p.a * (l / p.b) + p.c * (l / p.d); const g = gcd(n, l);
    return [
      { title: 'کسر اول', note: `نوار را به ${p.b} قسمت تقسیم می‌کنیم و ${p.a} قسمت را رنگ می‌کنیم: ${p.a}/${p.b}.` },
      { title: 'کسر دوم', note: `نوار دیگری با ${p.d} قسمت مساوی؛ ${p.c} قسمت رنگ می‌شود: ${p.c}/${p.d}.` },
      { title: 'مخرج مشترک', note: `کوچک‌ترین مخرج مشترک ${l} است. هر کسر را هم‌ارز می‌کنیم تا مخرج ${l} شود.` },
      { title: 'جمع کسرها', note: `صورت‌ها جمع می‌شوند: ${n}/${l}. با ساده کردن، جواب ${n / g}/${l / g} است.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const l = lcm(p.b, p.d); const W = 760; const x0 = 70; const h = 46;
    const bar = (y: number, den: number, num: number, color: string, op: number, label: string) => {
      const w = W / den;
      return (
        <g opacity={op}>
          {Array.from({ length: den }, (_, i) => (
            <rect key={i} x={x0 + i * w} y={y} width={w} height={h} fill={i < num ? color : '#fff'} fillOpacity={i < num ? 0.8 : 1} stroke={C.base} strokeWidth={2} />
          ))}
          <text x={x0 - 14} y={y + h / 2 + 6} textAnchor="end" className="anim-side-label" style={{ direction: 'ltr' }}>{label}</text>
        </g>
      );
    };
    const n1 = p.a * (l / p.b); const n2 = p.c * (l / p.d);
    return (
      <svg {...svgProps('نوار کسرها برای جمع')}>
        {bar(50, p.b, p.a, C.a, pr[0], `${p.a}/${p.b}`)}
        {bar(130, p.d, p.c, C.b, pr[1], `${p.c}/${p.d}`)}
        {vis.labels && pr[2] > 0 && (
          <g opacity={pr[2]}>
            {bar(230, l, n1, C.a, 1, `${p.a * (l / p.b)}/${l}`)}
            {bar(300, l, n2, C.b, 1, `${p.c * (l / p.d)}/${l}`)}
          </g>
        )}
        {pr[3] > 0 && (
          <g opacity={pr[3]}>
            {Array.from({ length: l }, (_, i) => {
              const w = W / l; const isFirst = i < n1; const isSecond = i >= n1 && i < n1 + n2;
              return <rect key={i} x={x0 + i * w} y={382} width={w} height={42} fill={isFirst ? C.a : isSecond ? C.b : '#fff'} fillOpacity={0.8} stroke={C.base} strokeWidth={2} />;
            })}
            <text x={450} y={452} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>{F(p.a, fa, 0)}/{F(p.b, fa, 0)} + {F(p.c, fa, 0)}/{F(p.d, fa, 0)} = {F(n1 + n2, fa, 0)}/{F(l, fa, 0)} = {F((n1 + n2) / gcd(n1 + n2, l), fa, 0)}/{F(l / gcd(n1 + n2, l), fa, 0)}</text>
          </g>
        )}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 6. angleRotate
// ---------------------------------------------------------------------------
const angleRotate: SceneDef = {
  defaults: { deg: 60 }, params: [{ key: 'deg', label: 'اندازهٔ زاویه', min: 10, max: 180, step: 5 }],
  formula: (p) => `\\angle = ${p.deg}^{\\circ}`,
  steps: (p) => {
    const d = p.deg; const kind = d < 90 ? 'تند' : d === 90 ? 'راست' : d < 180 ? 'باز' : 'نیم‌صفحه';
    return [
      { title: 'دو نیم‌خط', note: 'زاویه از دو نیم‌خط با رأس مشترک ساخته می‌شود؛ نیم‌خط پایه را ثابت نگه می‌داریم.' },
      { title: 'چرخش نیم‌خط دوم', note: `نیم‌خط دوم را ${d} درجه می‌چرخانیم؛ کمان بین دو نیم‌خط اندازهٔ زاویه را نشان می‌دهد.` },
      { title: 'نوع زاویه', note: `زاویهٔ ${d} درجه ${kind} است.` },
      { title: 'مکمل و متمم', note: d < 90 ? `متمم: 90 − ${d} = ${90 - d} درجه؛ مکمل: 180 − ${d} = ${180 - d} درجه.` : `مکمل: 180 − ${d} = ${180 - d} درجه.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const vx = 260; const vy = 360; const r = 280;
    const cur = p.deg * clamp(pr[1], 0, 1);
    const ex = vx + r * Math.cos((cur * Math.PI) / 180); const ey = vy - r * Math.sin((cur * Math.PI) / 180);
    const kind = p.deg < 90 ? 'تند' : p.deg === 90 ? 'راست' : p.deg < 180 ? 'باز' : 'نیم‌صفحه';
    return (
      <svg {...svgProps('چرخش نیم‌خط و اندازهٔ زاویه')}>
        <line x1={vx} y1={vy} x2={vx + r + 40} y2={vy} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
        <line x1={vx} y1={vy} x2={ex} y2={ey} stroke={C.a} strokeWidth={4} strokeLinecap="round" />
        {pr[1] > 0 && <path d={arcPath(vx, vy, 78, 0, cur)} fill="none" stroke={C.b} strokeWidth={4} />}
        {pr[1] > 0 && <path d={arcPath(vx, vy, 96, 0, cur)} fill="none" stroke={C.b} strokeWidth={1} strokeDasharray="4 4" opacity={0.5} />}
        {cur > 0 && (
          <text x={vx + 128 * Math.cos(((cur / 2) * Math.PI) / 180)} y={vy - 128 * Math.sin(((cur / 2) * Math.PI) / 180) + 6} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }}>{F(cur, fa, 0)}°</text>
        )}
        {vis.labels && pr[0] > 0 && <text x={vx - 18} y={vy + 26} textAnchor="middle" className="anim-side-label">رأس</text>}
        {pr[2] > 0 && <text x={640} y={120} textAnchor="middle" className="anim-group-label" opacity={pr[2]}>زاویهٔ {kind}</text>}
        {pr[3] > 0 && p.deg < 90 && <text x={640} y={170} textAnchor="middle" className="anim-side-label" opacity={pr[3]} style={{ direction: 'ltr' }}>90° − {F(p.deg, fa, 0)}° = {F(90 - p.deg, fa, 0)}°</text>}
        {pr[3] > 0 && <text x={640} y={210} textAnchor="middle" className="anim-side-label" opacity={pr[3]} style={{ direction: 'ltr' }}>180° − {F(p.deg, fa, 0)}° = {F(180 - p.deg, fa, 0)}°</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 7. transversal
// ---------------------------------------------------------------------------
const transversal: SceneDef = {
  defaults: { slope: 0.6 }, params: [{ key: 'slope', label: 'شیب خط مورب', min: 0.3, max: 1.2, step: 0.05 }],
  formula: (p) => `\\alpha = ${(Math.atan(p.slope) * 180 / Math.PI).toFixed(1)}^{\\circ} \\quad,\\quad \\text{زاویه‌های متناظر برابرند}`,
  steps: (p) => {
    const al = (Math.atan(p.slope) * 180 / Math.PI).toFixed(1);
    return [
      { title: 'دو خط موازی', note: 'دو خط موازی هیچ‌گاه یکدیگر را قطع نمی‌کنند؛ فاصلهٔ آن‌ها ثابت است.' },
      { title: 'خط مورب (عرضی)', note: 'خط سومی هر دو خط موازی را قطع می‌کند و ۸ زاویه می‌سازد.' },
      { title: 'زاویه‌های متناظر', note: `زاویه‌های متناظر در دو محل تقاطع برابرند؛ هر دو ${al} درجه‌اند.` },
      { title: 'زاویه‌های متقابل به رأس', note: 'زاویه‌های متقابل به رأس برابرند؛ زاویه‌های مجاور روی یک خط مکمل‌اند (جمعشان ۱۸۰ درجه).' }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const al = Math.atan(p.slope); const m = p.slope;
    const yTop = 150; const yBot = 320; const xc = 450; const yc = (yTop + yBot) / 2;
    const xTop = xc - (yc - yTop) / m * 1; // y = yc + m (x - xc) → x = xc + (y - yc)/m
    const xt = xc + (yTop - yc) / m; const xb = xc + (yBot - yc) / m;
    const deg = (al * 180) / Math.PI;
    const xa = xt + 110; const ya = yTop; // ray to the right along top line
    const tx = xt + 140 * Math.cos(al); const ty = yTop - 140 * Math.sin(al); // transversal direction up-right
    const arc1 = `M ${xa} ${ya} A 70 70 0 0 0 ${xt + 70 * Math.cos(al)} ${yTop - 70 * Math.sin(al)}`;
    return (
      <svg {...svgProps('دو خط موازی و خط مورب')}>
        <line x1={60} y1={yTop} x2={840} y2={yTop} stroke={C.ink} strokeWidth={4} opacity={pr[0]} />
        <line x1={60} y1={yBot} x2={840} y2={yBot} stroke={C.ink} strokeWidth={4} opacity={pr[0]} />
        <line x1={xc - 260 * Math.cos(al)} y1={yc + 260 * Math.sin(al)} x2={xc + 260 * Math.cos(al)} y2={yc - 260 * Math.sin(al)} stroke={C.a} strokeWidth={4} opacity={pr[1]} />
        {pr[2] > 0 && <path d={arc1} fill="none" stroke={C.b} strokeWidth={5} opacity={pr[2]} />}
        {pr[2] > 0 && <path d={`M ${xb + 110} ${yBot} A 70 70 0 0 0 ${xb + 70 * Math.cos(al)} ${yBot - 70 * Math.sin(al)}`} fill="none" stroke={C.b} strokeWidth={5} opacity={pr[2]} />}
        <circle cx={xt} cy={yTop} r={6} fill={C.base} /><circle cx={xb} cy={yBot} r={6} fill={C.base} />
        {vis.labels && pr[2] > 0 && <>
          <text x={xt + 92} y={yTop - 20} className="anim-region-label" style={{ direction: 'ltr' }} opacity={pr[2]}>{F(deg, fa, 1)}°</text>
          <text x={xb + 92} y={yBot - 20} className="anim-region-label" style={{ direction: 'ltr' }} opacity={pr[2]}>{F(deg, fa, 1)}°</text>
        </>}
        {pr[3] > 0 && <>
          <path d={`M ${xt - 110} ${yTop} A 70 70 0 0 1 ${xt - 70 * Math.cos(al)} ${yTop + 70 * Math.sin(al)}`} fill="none" stroke={C.c} strokeWidth={5} opacity={pr[3]} />
          <text x={xt - 110} y={yTop + 32} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }} opacity={pr[3]}>{F(deg, fa, 1)}°</text>
          <text x={xt + 130} y={yTop + 30} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }} opacity={pr[3]}>{F(180 - deg, fa, 1)}°</text>
        </>}
        <text x={xt + 6} y={yTop - 12} className="anim-side-label small" opacity={pr[1]}>A</text>
        <text x={xb + 6} y={yBot - 12} className="anim-side-label small" opacity={pr[1]}>B</text>
        <text x={460} y={ty + 120} className="anim-side-label" opacity={pr[3]}>{vis.labels ? 'زاویه‌های مجاور مکمل‌اند' : ''}</text>
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 8. triangleSum
// ---------------------------------------------------------------------------
const triangleSum: SceneDef = {
  defaults: { A: 60, B: 60 }, params: [{ key: 'A', label: 'زاویهٔ A', min: 45, max: 65, step: 5 }, { key: 'B', label: 'زاویهٔ B', min: 45, max: 65, step: 5 }],
  formula: (p) => `A + B + C = 180^{\\circ} \\;\\Rightarrow\\; ${p.A} + ${p.B} + ${180 - p.A - p.B} = 180`,
  steps: (p) => {
    const c = 180 - p.A - p.B;
    return [
      { title: 'رسم مثلث', note: `مثلثی با زاویه‌های A = ${p.A}° و B = ${p.B}° رسم می‌کنیم.` },
      { title: 'زاویهٔ سوم', note: `زاویهٔ C برابر ${c}° می‌شود.` },
      { title: 'کنار هم گذاشتن زاویه‌ها', note: `سه زاویه را کنار هم روی یک خط راست می‌گذاریم: ${p.A}° + ${p.B}° + ${c}° = 180°.` },
      { title: 'نتیجه', note: 'مجموع زاویه‌های هر مثلث همیشه ۱۸۰ درجه است.' }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const Ax = 230; const Ay = 400; const Bx = 590; const By = 400;
    const c = 180 - p.A - p.B; const base = Bx - Ax;
    const AC = (base * Math.sin((p.B * Math.PI) / 180)) / Math.sin((c * Math.PI) / 180);
    const Cx = Ax + AC * Math.cos((p.A * Math.PI) / 180); const Cy = Ay - AC * Math.sin((p.A * Math.PI) / 180);
    const arcAt = (x: number, y: number, a1: number, a2: number, r: number) => arcPath(x, y, r, a1, a2);
    return (
      <svg {...svgProps('مجموع زاویه‌های مثلث')}>
        <g opacity={1 - pr[2] * 0.85}>
          <Poly pts={[[Ax, Ay], [Bx, By], [Cx, Cy]]} fill={C.a} fillOpacity={0.14} />
          {pr[1] > 0 && <>
            <path d={arcAt(Ax, Ay, 0, p.A, 46)} fill="none" stroke={C.red} strokeWidth={5} opacity={pr[1]} />
            <path d={arcAt(Bx, By, 180 - p.B, 180, 46)} fill="none" stroke={C.b} strokeWidth={5} opacity={pr[1]} />
            <path d={arcAt(Cx, Cy, 180 + (90 - (p.A + p.B) + 90) - 0, 0, 1)} fill="none" stroke="none" />
            <path d={arcAt(Cx, Cy, -p.B + 0, 0, 1)} fill="none" stroke="none" />
            <path d={arcAt(Cx, Cy, p.A - 180, 180 - p.B, 40)} fill="none" stroke={C.c} strokeWidth={5} opacity={pr[1]} />
          </>}
          {vis.labels && <>
            <text x={Ax - 12} y={Ay - 14} className="anim-side-label">A</text>
            <text x={Bx + 4} y={By - 14} className="anim-side-label">B</text>
            <text x={Cx} y={Cy - 14} textAnchor="middle" className="anim-side-label">C</text>
            {pr[1] > 0 && <>
              <text x={Ax + 58} y={Ay - 12} className="anim-region-label" style={{ direction: 'ltr' }} opacity={pr[1]}>{F(p.A, fa, 0)}°</text>
              <text x={Bx - 60} y={By - 12} textAnchor="end" className="anim-region-label" style={{ direction: 'ltr' }} opacity={pr[1]}>{F(p.B, fa, 0)}°</text>
              <text x={Cx} y={Cy + 44} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }} opacity={pr[1]}>{F(c, fa, 0)}°</text>
            </>}
          </>}
        </g>
        {pr[2] > 0 && (
          <g opacity={pr[2]}>
            <line x1={150} y1={400} x2={750} y2={400} stroke={C.ink} strokeWidth={3} />
            <path d={`M 450 400 L ${450 - 120} 400 A 120 120 0 0 1 ${450 - 120 * Math.cos((p.A * Math.PI) / 180)} ${400 - 120 * Math.sin((p.A * Math.PI) / 180)} Z`} fill={C.red} fillOpacity={0.55} />
            <path d={`M 450 400 L 450 280 A 120 120 0 0 1 ${450 + 120 * Math.cos((p.B * Math.PI) / 180)} ${400 - 120 * Math.sin((p.B * Math.PI) / 180)} Z`} fill={C.b} fillOpacity={0.55} />
            <path d={`M 450 400 L ${450 + 120 * Math.cos((p.B * Math.PI) / 180)} ${400 - 120 * Math.sin((p.B * Math.PI) / 180)} A 120 120 0 0 1 ${450 + 120} 400 Z`} fill={C.c} fillOpacity={0.55} />
            <text x={330} y={360} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.A, fa, 0)}°</text>
            <text x={478} y={310} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.B, fa, 0)}°</text>
            <text x={585} y={360} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(c, fa, 0)}°</text>
          </g>
        )}
        {pr[3] > 0 && <text x={450} y={448} textAnchor="middle" className="anim-group-label" opacity={pr[3]} style={{ direction: 'ltr' }}>{F(p.A, fa, 0)}° + {F(p.B, fa, 0)}° + {F(c, fa, 0)}° = 180°</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 9. pythagoras
// ---------------------------------------------------------------------------
const pythagoras: SceneDef = {
  defaults: { a: 3, b: 4 }, params: [{ key: 'a', label: 'ضلع اول', min: 2, max: 7, step: 1 }, { key: 'b', label: 'ضلع دوم', min: 2, max: 7, step: 1 }],
  formula: (p) => `a^2 + b^2 = c^2 \\;\\Rightarrow\\; ${p.a ** 2} + ${p.b ** 2} = c^2 \\;\\Rightarrow\\; c = ${Number.isInteger(Math.sqrt(p.a ** 2 + p.b ** 2)) ? Math.sqrt(p.a ** 2 + p.b ** 2) : '\\sqrt{' + (p.a ** 2 + p.b ** 2) + '}'}`,
  steps: (p) => {
    const c2 = p.a ** 2 + p.b ** 2; const c = Math.sqrt(c2);
    return [
      { title: 'مثلث قائم‌الزاویه', note: `دو ضلع مجاور زاویهٔ راست ${p.a} و ${p.b} هستند؛ ضلع روبه‌روی زاویهٔ راست وتر است.` },
      { title: 'مربع ضلع‌های مجاور', note: `مساحت مربع روی ضلع اول ${p.a ** 2} و روی ضلع دوم ${p.b ** 2} است.` },
      { title: 'مربع وتر', note: `مساحت مربع روی وتر ${c2} است؛ برابر مجموع دو مربع دیگر.` },
      { title: 'رابطهٔ فیثاغورس', note: `${p.a}² + ${p.b}² = ${c2}؛ پس وتر c = ${Number.isInteger(c) ? c : '√' + c2} ≈ ${c.toFixed(2)}.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const A: [number, number] = [0, 0]; const B: [number, number] = [p.a, 0]; const Cc: [number, number] = [0, p.b];
    const sA = squareOn(A, B, Cc); const sB = squareOn(A, Cc, B); const sC = squareOn(B, Cc, A);
    const all: [number, number][] = [A, B, Cc, ...sA, ...sB, ...sC];
    const { X, Y } = fitter(all, 900, 440, 30);
    const P2 = (q: [number, number]): [number, number] => [X(q[0]), Y(q[1])];
    const c2 = p.a ** 2 + p.b ** 2; const c = Math.sqrt(c2);
    return (
      <svg {...svgProps('مربع‌های سه ضلع مثلث قائم‌الزاویه')}>
        <g opacity={pr[1]}>
          <Poly pts={sA.map(P2)} fill={C.a} fillOpacity={0.45} stroke={C.base} />
          <text x={X((sA[2][0] + sA[3][0]) / 2)} y={Y((sA[2][1] + sA[3][1]) / 2) + 6} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }}>{F(p.a ** 2, fa, 0)}</text>
        </g>
        <g opacity={pr[1]}>
          <Poly pts={sB.map(P2)} fill={C.b} fillOpacity={0.45} stroke="#b45309" />
          <text x={X((sB[2][0] + sB[3][0]) / 2)} y={Y((sB[2][1] + sB[3][1]) / 2) + 6} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }}>{F(p.b ** 2, fa, 0)}</text>
        </g>
        <g opacity={pr[2]}>
          <Poly pts={sC.map(P2)} fill={C.c} fillOpacity={0.4} stroke="#047857" />
          <text x={X((sC[2][0] + sC[3][0]) / 2)} y={Y((sC[2][1] + sC[3][1]) / 2) + 6} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }}>{F(c2, fa, 0)}</text>
        </g>
        <g opacity={pr[0]}>
          <Poly pts={[A, B, Cc].map(P2)} fill="#fff" fillOpacity={0.85} stroke={C.ink} width={4} />
          <rect x={X(0)} y={Y(0) - 16} width={16} height={16} fill="none" stroke={C.ink} strokeWidth={2} />
        </g>
        {vis.labels && <>
          <text x={X(p.a / 2)} y={Y(0) + 30} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.a, fa, 0)}</text>
          <text x={X(0) - 16} y={Y(p.b / 2)} textAnchor="end" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.b, fa, 0)}</text>
          <text x={X(c / 2)} y={Y(p.b / 2) - 10} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{Number.isInteger(c) ? F(c, fa, 0) : 'c'}</text>
        </>}
        <g opacity={pr[3]}><text x={450} y={440} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>{F(p.a, fa, 0)}² + {F(p.b, fa, 0)}² = {F(c2, fa, 0)} = c²</text></g>
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 10. polygonAngles
// ---------------------------------------------------------------------------
const polygonAngles: SceneDef = {
  defaults: { n: 5 }, params: [{ key: 'n', label: 'تعداد ضلع‌ها', min: 3, max: 10, step: 1 }],
  formula: (p) => `S = (n-2)\\times 180^{\\circ} \\;\\Rightarrow\\; (${p.n}-2)\\times 180^{\\circ} = ${(p.n - 2) * 180}^{\\circ}`,
  steps: (p) => {
    const sum = (p.n - 2) * 180; const each = sum / p.n; const ext = 360 / p.n;
    return [
      { title: 'چندضلعی منتظم', note: `یک ${p.n}ضلعی منتظم رسم می‌کنیم؛ همهٔ ضلع‌ها و زاویه‌ها برابرند.` },
      { title: 'تقسیم به مثلث', note: `از یک رأس، ${p.n - 3} قطر رسم می‌کنیم؛ چندضلعی به ${p.n - 2} مثلث تقسیم می‌شود.` },
      { title: 'مجموع زاویه‌های داخلی', note: `هر مثلث ۱۸۰ درجه است؛ پس مجموع زاویه‌های داخلی (${p.n}−2)×۱۸۰ = ${sum} درجه می‌شود.` },
      { title: 'زاویهٔ داخلی و خارجی', note: `در ${p.n}ضلعی منتظم هر زاویهٔ داخلی ${sum}/${p.n} = ${Number.isInteger(each) ? each : each.toFixed(1)} درجه و هر زاویهٔ خارجی ۳۶۰/${p.n} = ${Number.isInteger(ext) ? ext : ext.toFixed(1)} درجه است.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const n = Math.round(p.n); const cx = 430; const cy = 225; const R = 165;
    const pts: [number, number][] = Array.from({ length: n }, (_, i) => {
      const a = Math.PI / 2 + (2 * Math.PI * i) / n;
      return [cx + R * Math.cos(a), cy - R * Math.sin(a)];
    });
    const sum = (n - 2) * 180; const each = sum / n; const ext = 360 / n;
    return (
      <svg {...svgProps('زاویه‌های چندضلعی منتظم')}>
        <Poly pts={pts} fill={C.a} fillOpacity={0.12} stroke={C.base} width={4} />
        {pr[1] > 0 && Array.from({ length: Math.max(0, n - 3) }, (_, i) => (
          <line key={i} x1={pts[0][0]} y1={pts[0][1]} x2={pts[i + 2][0]} y2={pts[i + 2][1]} stroke={C.b} strokeWidth={3} opacity={pr[1]} />
        ))}
        {pr[1] > 0 && Array.from({ length: Math.max(0, n - 2) }, (_, i) => {
          const cxp = (pts[0][0] + pts[i + 1][0] + pts[i + 2][0]) / 3; const cyp = (pts[0][1] + pts[i + 1][1] + pts[i + 2][1]) / 3;
          return <text key={i} x={cxp} y={cyp + 5} textAnchor="middle" className="anim-side-label small" opacity={pr[1]}>{F(i + 1, fa, 0)}</text>;
        })}
        {vis.labels && <text x={cx} y={cy + 6} textAnchor="middle" className="anim-card-label" opacity={pr[0]}>{F(n, fa, 0)} ضلعی</text>}
        {pr[2] > 0 && <text x={430} y={60} textAnchor="middle" className="anim-group-label" opacity={pr[2]} style={{ direction: 'ltr' }}>({F(n, fa, 0)} − 2) × 180° = {F(sum, fa, 0)}°</text>}
        {pr[3] > 0 && <text x={720} y={200} textAnchor="middle" className="anim-side-label" opacity={pr[3]}>داخلی: {F(each, fa, 1)}°</text>}
        {pr[3] > 0 && <text x={720} y={240} textAnchor="middle" className="anim-side-label" opacity={pr[3]}>خارجی: {F(ext, fa, 1)}°</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 11-13. transformations on a grid
// ---------------------------------------------------------------------------
function transformScene(kind: 'symmetry' | 'rotation' | 'translation'): SceneDef {
  const params: SceneParamDef[] = kind === 'rotation'
    ? [{ key: 'angle', label: 'زاویهٔ دوران', min: 90, max: 270, step: 90 }]
    : kind === 'translation'
      ? [{ key: 'dx', label: 'حرکت افقی', min: -4, max: 4, step: 1 }, { key: 'dy', label: 'حرکت عمودی', min: -3, max: 4, step: 1 }]
      : [];
  const defaults: Record<string, number> = kind === 'rotation' ? { angle: 90 } : kind === 'translation' ? { dx: 3, dy: 2 } : {};
  const T: [number, number][] = [[1, 1], [3, 1], [1, 2]];
  const mapPt = (q: [number, number], p: Record<string, number>): [number, number] => {
    if (kind === 'symmetry') return [-q[0], q[1]];
    if (kind === 'rotation') { const r = (p.angle * Math.PI) / 180; return [q[0] * Math.cos(r) - q[1] * Math.sin(r), q[0] * Math.sin(r) + q[1] * Math.cos(r)]; }
    return [q[0] + p.dx, q[1] + p.dy];
  };
  const fmt = (q: [number, number], fa: boolean) => `(${F(q[0], fa, 1)}, ${F(q[1], fa, 1)})`;
  return {
    defaults, params,
    formula: () => kind === 'symmetry' ? '(x, y) \\mapsto (-x, y)' : kind === 'rotation' ? '(x, y) \\mapsto (x\\cos\\theta - y\\sin\\theta,\\; x\\sin\\theta + y\\cos\\theta)' : '(x, y) \\mapsto (x + a,\\; y + b)',
    steps: (p) => {
      const img = T.map((q) => mapPt(q, p));
      if (kind === 'symmetry') return [
        { title: 'مثلث اولیه', note: `مثلث با رأس‌های A${fmt(T[0], false)}، B${fmt(T[1], false)} و C${fmt(T[2], false)}.` },
        { title: 'محور تقارن', note: 'محور yها مانند آینه است؛ هر نقطه و قرینه‌اش به یک فاصله از محورند.' },
        { title: 'قرینهٔ رأس‌ها', note: `قرینهٔ هر رأس: A′${fmt(img[0], false)}، B′${fmt(img[1], false)} و C′${fmt(img[2], false)}.` },
        { title: 'ویژگی تقارن', note: 'طول ضلع‌ها و اندازهٔ زاویه‌ها تغییر نمی‌کند؛ فقط جهت شکل برعکس می‌شود.' }
      ];
      if (kind === 'rotation') return [
        { title: 'مثلث اولیه', note: 'مثلث ABC و مرکز دوران O (مبدأ مختصات) را مشخص می‌کنیم.' },
        { title: 'چرخش رأس‌ها', note: `هر رأس روی دایره‌ای به مرکز O می‌چرخد؛ فاصله تا O ثابت می‌ماند.` },
        { title: 'مثلث تصویر', note: `پس از دوران ${p.angle} درجه: A′${fmt(img[0], false)}، B′${fmt(img[1], false)}، C′${fmt(img[2], false)}.` },
        { title: 'ویژگی دوران', note: 'دوران یک تبدیل طول‌پایستار است: شکل هم‌نهشت باقی می‌ماند.' }
      ];
      return [
        { title: 'مثلث اولیه', note: 'مثلث ABC را روی صفحهٔ مختصات رسم می‌کنیم.' },
        { title: 'بردار انتقال', note: `بردار انتقال (${p.dx}، ${p.dy}) است؛ هر رأس به همین اندازه جابه‌جا می‌شود.` },
        { title: 'مثلث تصویر', note: `A′${fmt(img[0], false)}، B′${fmt(img[1], false)}، C′${fmt(img[2], false)}.` },
        { title: 'ویژگی انتقال', note: 'در انتقال شکل و جهت آن تغییر نمی‌کند؛ فقط مکان عوض می‌شود.' }
      ];
    },
    render: ({ pr, vis, p, fa }) => {
      const s = 58; const ox = 450; const oy = 240; const X = (x: number) => ox + x * s; const Y = (y: number) => oy - y * s;
      const img = T.map((q) => mapPt(q, p));
      const move = clamp(pr[1], 0, 1);
      const cur = T.map((q) => {
        if (kind === 'translation') return [q[0] + p.dx * move, q[1] + p.dy * move] as [number, number];
        if (kind === 'rotation') { const r = ((p.angle * move) * Math.PI) / 180; return [q[0] * Math.cos(r) - q[1] * Math.sin(r), q[0] * Math.sin(r) + q[1] * Math.cos(r)] as [number, number]; }
        return [q[0] * (1 - 2 * move), q[1]] as [number, number];
      });
      const S = (pts: [number, number][]) => pts.map((q) => [X(q[0]), Y(q[1])] as [number, number]);
      const labels = ['A', 'B', 'C'];
      return (
        <svg {...svgProps('تبدیل هندسی روی صفحهٔ مختصات')}>
          <Axes ox={ox} oy={oy} s={s} x0={-7} x1={7} y0={-4} y1={4} />
          {kind === 'symmetry' && pr[1] > 0 && <line x1={X(0)} y1={Y(-4)} x2={X(0)} y2={Y(4)} stroke={C.red} strokeWidth={4} strokeDasharray="10 6" opacity={pr[1]} />}
          {kind === 'rotation' && pr[1] > 0 && <circle cx={X(0)} cy={Y(0)} r={Math.hypot(T[0][0], T[0][1]) * s} fill="none" stroke={C.mute} strokeWidth={1.5} strokeDasharray="5 5" />}
          <Poly pts={S(T)} fill={C.a} fillOpacity={0.3} stroke={C.base} opacity={pr[0]} />
          {pr[1] > 0 && kind !== 'symmetry' && <Poly pts={S(cur)} fill={C.b} fillOpacity={0.25} stroke={C.b} width={3} />}
          {kind === 'symmetry' && pr[1] > 0 && <Poly pts={S(cur)} fill={C.b} fillOpacity={0.25} stroke={C.b} width={3} />}
          {pr[2] > 0 && <g opacity={pr[2]}><Poly pts={S(img)} fill={C.c} fillOpacity={0.25} stroke="#047857" dash="8 6" /></g>}
          {kind === 'translation' && pr[1] > 0 && <g opacity={pr[1]}><line x1={X(T[0][0])} y1={Y(T[0][1])} x2={X(T[0][0] + p.dx)} y2={Y(T[0][1] + p.dy)} stroke={C.red} strokeWidth={3} /><path d={`M ${X(T[0][0] + p.dx)} ${Y(T[0][1] + p.dy)} l -12 -2 l 5 10 z`} fill={C.red} /></g>}
          {vis.labels && T.map((q, i) => <g key={i}>
            <text x={X(q[0]) - 8} y={Y(q[1]) - 8} className="anim-side-label small" style={{ direction: 'ltr' }}>{labels[i]}</text>
            {pr[2] > 0 && <text x={X(img[i][0]) - 8} y={Y(img[i][1]) - 8} className="anim-side-label small" opacity={pr[2]} style={{ direction: 'ltr' }}>{labels[i]}′</text>}
          </g>)}
          <circle cx={X(0)} cy={Y(0)} r={4} fill={C.ink} />
        </svg>
      );
    }
  };
}

// ---------------------------------------------------------------------------
// 14. circle: central and inscribed angle
// ---------------------------------------------------------------------------
const circle: SceneDef = {
  defaults: { deg: 120, r: 3 }, params: [{ key: 'deg', label: 'زاویهٔ مرکزی', min: 40, max: 180, step: 10 }, { key: 'r', label: 'شعاع', min: 1, max: 6, step: 1 }],
  formula: (p) => `\\text{زاویهٔ محاطی} = \\frac{1}{2}\\,\\text{زاویهٔ مرکزی} = \\frac{${p.deg}^{\\circ}}{2} = ${p.deg / 2}^{\\circ}`,
  steps: (p) => [
    { title: 'دایره و شعاع', note: `دایره‌ای با شعاع r = ${p.r} رسم می‌کنیم. محیط = 2πr و مساحت = πr².` },
    { title: 'زاویهٔ مرکزی', note: `زاویهٔ AOB با رأس در مرکز، ${p.deg} درجه است؛ اندازهٔ کمان AB هم ${p.deg} درجه است.` },
    { title: 'زاویهٔ محاطی', note: `زاویهٔ ACB با رأس روی دایره، نصف زاویهٔ مرکزی است: ${p.deg / 2} درجه.` },
    { title: 'محیط و مساحت', note: `محیط = 2π×${p.r} ≈ ${(2 * Math.PI * p.r).toFixed(2)} و مساحت = π×${p.r}² ≈ ${(Math.PI * p.r * p.r).toFixed(2)}.` }
  ],
  render: ({ pr, vis, p, fa }) => {
    const cx = 450; const cy = 240; const R = 160;
    const A = 0; const B = -p.deg; // screen angles clockwise negative → counter-clockwise up
    const pt = (deg: number, rad = R): [number, number] => [cx + rad * Math.cos((deg * Math.PI) / 180), cy - rad * Math.sin((deg * Math.PI) / 180)];
    const a = pt(A); const b = pt(B); const c = pt((A + B) / 2 + 180);
    return (
      <svg {...svgProps('دایره، زاویهٔ مرکزی و زاویهٔ محاطی')}>
        <circle cx={cx} cy={cy} r={R} fill={C.a} fillOpacity={0.06} stroke={C.base} strokeWidth={4} />
        <circle cx={cx} cy={cy} r={5} fill={C.ink} />
        {pr[0] > 0 && <g opacity={pr[0]}><line x1={cx} y1={cy} x2={pt(40)[0]} y2={pt(40)[1]} stroke={C.mute} strokeWidth={2} strokeDasharray="6 5" /><text x={pt(40, R / 2)[0] - 6} y={pt(40, R / 2)[1] - 8} className="anim-side-label" style={{ direction: 'ltr' }}>r</text></g>}
        <line x1={cx} y1={cy} x2={a[0]} y2={a[1]} stroke={C.ink} strokeWidth={3} opacity={pr[1]} />
        <line x1={cx} y1={cy} x2={b[0]} y2={b[1]} stroke={C.ink} strokeWidth={3} opacity={pr[1]} />
        {pr[1] > 0 && <path d={arcPath(cx, cy, 52, 0, -p.deg)} fill="none" stroke={C.b} strokeWidth={5} />}
        {pr[1] > 0 && <text x={pt(-p.deg / 2, 78)[0]} y={pt(-p.deg / 2, 78)[1] + 5} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }}>{F(p.deg, fa, 0)}°</text>}
        {pr[2] > 0 && <>
          <line x1={c[0]} y1={c[1]} x2={a[0]} y2={a[1]} stroke={C.c} strokeWidth={3} opacity={pr[2]} />
          <line x1={c[0]} y1={c[1]} x2={b[0]} y2={b[1]} stroke={C.c} strokeWidth={3} opacity={pr[2]} />
        </>}
        <text x={a[0] + 14} y={a[1] + 5} className="anim-side-label">A</text>
        <text x={b[0] - 6} y={b[1] - 10} className="anim-side-label">B</text>
        {pr[2] > 0 && <text x={c[0]} y={c[1] - 12} textAnchor="middle" className="anim-side-label" opacity={pr[2]}>C</text>}
        {vis.labels && pr[2] > 0 && <text x={720} y={200} textAnchor="middle" className="anim-region-label" opacity={pr[2]} style={{ direction: 'ltr' }}>{F(p.deg / 2, fa, 0)}°</text>}
        {pr[3] > 0 && <text x={450} y={448} textAnchor="middle" className="anim-group-label" opacity={pr[3]} style={{ direction: 'ltr' }}>2πr ≈ {F(2 * Math.PI * p.r, fa, 2)} , πr² ≈ {F(Math.PI * p.r * p.r, fa, 2)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 15. solidVolume (prism, cylinder, pyramid, cone)
// ---------------------------------------------------------------------------
const solidVolume: SceneDef = {
  defaults: { shape: 1, b: 4, h: 6 }, params: [
    { key: 'shape', label: 'شکل (۱ منشور، ۲ استوانه، ۳ هرم، ۴ مخروط)', min: 1, max: 4, step: 1 },
    { key: 'b', label: 'ضلع یا قطر قاعده', min: 2, max: 8, step: 1 }, { key: 'h', label: 'ارتفاع', min: 2, max: 10, step: 1 }],
  formula: (p) => {
    const sh = Math.round(p.shape); const r = p.b / 2;
    if (sh === 1) return `V = S_b \\times h = ${p.b * p.b} \\times ${p.h} = ${p.b * p.b * p.h}`;
    if (sh === 2) return `V = \\pi r^2 h = \\pi (${r})^2 (${p.h}) = ${(Math.PI * r * r * p.h).toFixed(2)}`;
    if (sh === 3) return `V = \\frac{1}{3} S_b h = \\frac{1}{3}(${p.b * p.b})(${p.h}) = ${((p.b * p.b * p.h) / 3).toFixed(2)}`;
    return `V = \\frac{1}{3}\\pi r^2 h = \\frac{1}{3}\\pi (${r})^2(${p.h}) = ${((Math.PI * r * r * p.h) / 3).toFixed(2)}`;
  },
  steps: (p) => {
    const sh = Math.round(p.shape); const r = p.b / 2;
    const names = ['', 'منشور', 'استوانه', 'هرم', 'مخروط'];
    const vol = sh === 1 ? p.b * p.b * p.h : sh === 2 ? Math.PI * r * r * p.h : sh === 3 ? (p.b * p.b * p.h) / 3 : (Math.PI * r * r * p.h) / 3;
    const base = sh === 1 || sh === 3 ? p.b * p.b : Math.PI * r * r;
    return [
      { title: `ساختن ${names[sh]}`, note: `قاعده و ارتفاع ${p.h} را مشخص می‌کنیم.` },
      { title: 'مساحت قاعده', note: `مساحت قاعده ≈ ${base.toFixed(2)} است.` },
      { title: 'ضرب در ارتفاع', note: sh <= 2 ? 'حجم = مساحت قاعده × ارتفاع.' : 'هرم و مخروط یک‌سوم منشور یا استوانهٔ هم‌قاعده و هم‌ارتفاع‌اند؛ پس حجم = ⅓ × مساحت قاعده × ارتفاع.' },
      { title: 'حجم', note: `حجم ≈ ${vol.toFixed(2)} واحد مکعب.` }
    ];
  },
  render: ({ pr, p, fa }) => {
    const sh = Math.round(p.shape); const r = p.b / 2; const bw = p.b * 24; const hh = p.h * 20;
    const baseY = 380 - (hh - 120) / 2; const topY = baseY - hh;
    const cx = 450; const E = (extra = 0) => ({ rx: bw / 2 + extra, ry: Math.max(10, bw * 0.14) });
    return (
      <svg {...svgProps('حجم شکل‌های فضایی')}>
        {sh === 1 && <>
          <polygon points={`${cx - bw / 2},${topY} ${cx + bw / 2},${topY} ${cx + bw / 2 + 34},${topY + 22} ${cx - bw / 2 + 34},${topY + 22}`} fill={C.a} fillOpacity={0.3} stroke={C.base} strokeWidth={3} />
          <polygon points={`${cx - bw / 2},${baseY} ${cx + bw / 2},${baseY} ${cx + bw / 2 + 34},${baseY + 22} ${cx - bw / 2 + 34},${baseY + 22}`} fill={C.a} fillOpacity={0.18} stroke={C.base} strokeWidth={3} />
          <line x1={cx - bw / 2} y1={topY} x2={cx - bw / 2} y2={baseY} stroke={C.base} strokeWidth={3} />
          <line x1={cx + bw / 2} y1={topY} x2={cx + bw / 2} y2={baseY} stroke={C.base} strokeWidth={3} />
          <line x1={cx + bw / 2 + 34} y1={topY + 22} x2={cx + bw / 2 + 34} y2={baseY + 22} stroke={C.base} strokeWidth={3} />
        </>}
        {sh === 2 && <>
          <ellipse cx={cx} cy={baseY} rx={bw / 2} ry={E().ry} fill={C.a} fillOpacity={0.2} stroke={C.base} strokeWidth={3} />
          <path d={`M ${cx - bw / 2} ${topY} L ${cx - bw / 2} ${baseY} M ${cx + bw / 2} ${topY} L ${cx + bw / 2} ${baseY}`} stroke={C.base} strokeWidth={3} />
          <ellipse cx={cx} cy={topY} rx={bw / 2} ry={E().ry} fill={C.a} fillOpacity={0.3} stroke={C.base} strokeWidth={3} />
        </>}
        {sh === 3 && <>
          <polygon points={`${cx - bw / 2},${baseY} ${cx + bw / 2},${baseY} ${cx + bw / 2 + 34},${baseY + 22} ${cx - bw / 2 + 34},${baseY + 22}`} fill={C.a} fillOpacity={0.22} stroke={C.base} strokeWidth={3} />
          <line x1={cx - bw / 2} y1={baseY} x2={cx + 12} y2={topY} stroke={C.base} strokeWidth={3} />
          <line x1={cx + bw / 2} y1={baseY} x2={cx + 12} y2={topY} stroke={C.base} strokeWidth={3} />
          <line x1={cx + bw / 2 + 34} y1={baseY + 22} x2={cx + 12} y2={topY} stroke={C.base} strokeWidth={3} />
          <line x1={cx - bw / 2 + 34} y1={baseY + 22} x2={cx + 12} y2={topY} stroke={C.base} strokeWidth={2} strokeDasharray="6 5" />
        </>}
        {sh === 4 && <>
          <ellipse cx={cx} cy={baseY} rx={bw / 2} ry={E().ry} fill={C.a} fillOpacity={0.2} stroke={C.base} strokeWidth={3} />
          <line x1={cx - bw / 2} y1={baseY} x2={cx} y2={topY} stroke={C.base} strokeWidth={3} />
          <line x1={cx + bw / 2} y1={baseY} x2={cx} y2={topY} stroke={C.base} strokeWidth={3} />
        </>}
        {pr[1] > 0 && <line x1={cx} y1={topY} x2={cx} y2={baseY} stroke={C.red} strokeWidth={2.5} strokeDasharray="7 6" opacity={pr[1]} />}
        {pr[1] > 0 && <text x={cx + 14} y={(topY + baseY) / 2} className="anim-side-label" opacity={pr[1]} style={{ direction: 'ltr' }}>h = {F(p.h, fa, 0)}</text>}
        {pr[2] > 0 && <text x={cx} y={baseY + 52} textAnchor="middle" className="anim-side-label" opacity={pr[2]}>قاعده: {sh === 1 || sh === 3 ? F(p.b * p.b, fa, 0) : 'πr² ≈ ' + F(Math.PI * r * r, fa, 1)}</text>}
        {pr[3] > 0 && <text x={cx} y={70} textAnchor="middle" className="anim-group-label" opacity={pr[3]} style={{ direction: 'ltr' }}>V ≈ {sh === 1 ? F(p.b * p.b * p.h, fa, 0) : sh === 2 ? F(Math.PI * r * r * p.h, fa, 2) : sh === 3 ? F((p.b * p.b * p.h) / 3, fa, 2) : F((Math.PI * r * r * p.h) / 3, fa, 2)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 16. netUnfold (cube)
// ---------------------------------------------------------------------------
const netUnfold: SceneDef = {
  defaults: { a: 3 }, params: [{ key: 'a', label: 'یال مکعب', min: 1, max: 6, step: 1 }],
  formula: (p) => `V = a^3 = ${p.a}^3 = ${p.a ** 3} \\quad,\\quad S = 6a^2 = ${6 * p.a ** 2}`,
  steps: (p) => [
    { title: 'گستردهٔ مکعب', note: 'گستردهٔ مکعب از ۶ مربع تشکیل شده است؛ ۴ مربع کنار هم و یکی بالا و یکی پایین.' },
    { title: 'تا کردن', note: 'مربع‌ها را از لبه‌ها تا می‌کنیم تا شکل فضایی بسته شود.' },
    { title: 'مکعب کامل', note: 'مکعب ۶ وجه، ۱۲ یال و ۸ رأس دارد.' },
    { title: 'حجم و مساحت', note: `با یال a = ${p.a}: حجم = ${p.a}³ = ${p.a ** 3} و مساحت کل = 6×${p.a}² = ${6 * p.a ** 2}.` }
  ],
  render: ({ pr, vis, p, fa }) => {
    const u = 64; const x0 = 330; const y0 = 80;
    const cells: [number, number][] = [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]];
    const fold = pr[1];
    return (
      <svg {...svgProps('گسترده و تا کردن مکعب')}>
        <g opacity={1 - Math.max(0, fold - 0.55) * 2}>
          {cells.map(([cx, cy], i) => (
            <rect key={i} x={x0 + cx * u * (1 - 0.25 * fold)} y={y0 + cy * u * (1 - 0.25 * fold) - (cy === 0 ? 0 : 26 * fold)} width={u * (1 - 0.25 * fold)} height={u * (1 - 0.25 * fold)} fill={i === 2 ? C.a : i === 0 || i === 5 ? C.b : '#fde68a'} fillOpacity={0.55} stroke={C.base} strokeWidth={2.5} />
          ))}
          {vis.labels && <text x={x0 + 2.5 * u} y={y0 + 3.1 * u} textAnchor="middle" className="anim-side-label">گستردهٔ مکعب (۶ وجه)</text>}
        </g>
        {fold > 0.55 && (() => {
          const op = clamp((fold - 0.55) / 0.45, 0, 1); const s = 150; const ox = 450 - s / 2; const oy = 250 - s / 2; const d = 46;
          return (
            <g opacity={op}>
              <polygon points={`${ox},${oy} ${ox + s},${oy} ${ox + s + d},${oy - d} ${ox + d},${oy - d}`} fill={C.b} fillOpacity={0.55} stroke={C.base} strokeWidth={3} />
              <rect x={ox} y={oy} width={s} height={s} fill={C.a} fillOpacity={0.35} stroke={C.base} strokeWidth={3} />
              <polygon points={`${ox + s},${oy} ${ox + s + d},${oy - d} ${ox + s + d},${oy + s - d} ${ox + s},${oy + s}`} fill={C.a} fillOpacity={0.22} stroke={C.base} strokeWidth={3} />
            </g>
          );
        })()}
        {pr[2] > 0 && <text x={450} y={438} textAnchor="middle" className="anim-side-label" opacity={pr[2]}>۶ وجه • ۱۲ یال • ۸ رأس</text>}
        {pr[3] > 0 && <text x={760} y={90} textAnchor="middle" className="anim-side-label" opacity={pr[3]} style={{ direction: 'ltr' }}>V = {F(p.a ** 3, fa, 0)} , S = {F(6 * p.a ** 2, fa, 0)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 17. powers
// ---------------------------------------------------------------------------
const powers: SceneDef = {
  defaults: { base: 2, exp: 4 }, params: [{ key: 'base', label: 'پایه', min: 2, max: 5, step: 1 }, { key: 'exp', label: 'توان', min: 1, max: 6, step: 1 }],
  formula: (p) => `a^n = \\underbrace{a \\times a \\times \\cdots \\times a}_{n} \\;\\Rightarrow\\; ${p.base}^{${p.exp}} = ${p.base ** p.exp}`,
  steps: (p) => [
    { title: 'پایه و توان', note: `در ${p.base}^${p.exp}، پایه ${p.base} و توان ${p.exp} است؛ توان تعداد دفعات تکرار پایه در ضرب است.` },
    { title: 'ضرب‌های تکرارشده', note: `${Array.from({ length: p.exp }, () => p.base).join(' × ')} = ${p.base ** p.exp}.` },
    { title: 'مقدار', note: `${p.base}^${p.exp} = ${p.base ** p.exp}.` },
    { title: 'رشد توانی', note: `هر بار که توان یکی زیاد می‌شود، مقدار در ${p.base} ضرب می‌شود: ${Array.from({ length: p.exp }, (_, i) => p.base ** (i + 1)).join('، ')}.` }
  ],
  render: ({ pr, vis, p, fa }) => {
    const val = p.base ** p.exp; const maxVal = p.base ** p.exp;
    const factors = Array.from({ length: Math.round(p.exp) }, (_, i) => <g key={i} opacity={clamp(pr[1] * p.exp - i, 0, 1)}>
      <rect x={120 + i * 100} y={90} width={70} height={64} rx={14} fill={C.a} />
      <text x={155 + i * 100} y={134} textAnchor="middle" fill="#fff" fontSize="26" fontWeight="800" style={{ direction: 'ltr' }}>{F(p.base, fa, 0)}</text>
      {i < Math.round(p.exp) - 1 && <text x={205 + i * 100} y={132} textAnchor="middle" fontSize="26" fill={C.ink}>×</text>}
    </g>);
    return (
      <svg {...svgProps('توان و ضرب‌های تکرارشده')}>
        {factors}
        {pr[2] > 0 && <text x={450} y={240} textAnchor="middle" className="anim-group-label" opacity={pr[2]} style={{ direction: 'ltr' }}>{F(p.base, fa, 0)}<tspan dy={-8} fontSize="16">{F(p.exp, fa, 0)}</tspan><tspan dy={8}> = {F(val, fa, 0)}</tspan></text>}
        {pr[3] > 0 && Array.from({ length: Math.round(p.exp) }, (_, i) => {
          const w = 60 + 560 * ((p.base ** (i + 1)) / maxVal) * 0.9;
          return <g key={i} opacity={pr[3]}><rect x={100} y={290 + (Math.round(p.exp) - 1 - i) * 26} width={w} height={18} rx={8} fill={i % 2 ? C.b : C.a} /><text x={90} y={304 + (Math.round(p.exp) - 1 - i) * 26} textAnchor="end" className="anim-side-label small" style={{ direction: 'ltr' }}>{F(p.base, fa, 0)}<tspan dy={-4} fontSize="9">{F(i + 1, fa, 0)}</tspan><tspan dy={4}>={F(p.base ** (i + 1), fa, 0)}</tspan></text></g>;
        })}
        {vis.labels && pr[3] > 0 && <text x={760} y={448} textAnchor="middle" className="anim-side-label" opacity={pr[3]}>هر پله: ضرب در {F(p.base, fa, 0)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 18. root
// ---------------------------------------------------------------------------
const root: SceneDef = {
  defaults: { n: 49 }, params: [{ key: 'n', label: 'مساحت مربع', min: 4, max: 144, step: 1 }],
  formula: (p) => `\\sqrt{${p.n}} \\approx ${Math.sqrt(p.n).toFixed(3)}`,
  steps: (p) => {
    const n = Math.round(p.n); const s = Math.sqrt(n); const lo = Math.floor(s); const hi = Math.ceil(s); const perfect = lo * lo === n;
    return [
      { title: 'مربع با مساحت n', note: `مربعی با مساحت ${n} می‌کشیم؛ ضلع آن همان ریشهٔ دوم ${n} است.` },
      { title: 'اندازهٔ ضلع', note: `ضلع مربع = √${n}.` },
      { title: 'مقدار تقریبی', note: perfect ? `چون ${lo}×${lo} = ${n}، پس √${n} = ${lo} دقیق است.` : `${lo}² = ${lo * lo} و ${hi}² = ${hi * hi}؛ پس √${n} بین ${lo} و ${hi} و تقریباً ${s.toFixed(2)} است.` },
      { title: 'روی محور اعداد', note: `نقطهٔ √${n} ≈ ${s.toFixed(2)} روی محور بین ${lo} و ${hi} قرار دارد.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const n = Math.round(p.n); const s = Math.sqrt(n); const side = 280; const x0 = 200; const y0 = 50;
    const scale = 1; void scale;
    return (
      <svg {...svgProps('ریشهٔ دوم و مربع')}>
        <rect x={x0} y={y0} width={side} height={side} fill={C.a} fillOpacity={0.18 * pr[0]} stroke={C.base} strokeWidth={4} opacity={Math.max(0.3, pr[0])} />
        {pr[1] > 0 && <g opacity={pr[1]}><line x1={x0} y1={y0 + side + 22} x2={x0 + side} y2={y0 + side + 22} stroke={C.ink} strokeWidth={3} /><text x={x0 + side / 2} y={y0 + side + 52} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }}>√{F(n, fa, 0)} ≈ {F(s, fa, 2)}</text></g>}
        <text x={x0 + side / 2} y={y0 + side / 2 + 10} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>S = {F(n, fa, 0)}</text>
        {pr[2] > 0 && <text x={680} y={120} textAnchor="middle" className="anim-side-label" opacity={pr[2]} style={{ direction: 'ltr' }}>{Math.floor(s)}² = {Math.floor(s) ** 2} , {Math.ceil(s)}² = {Math.ceil(s) ** 2}</text>}
        {vis.labels && pr[3] > 0 && <>
          <line x1={100} y1={410} x2={820} y2={410} stroke={C.ink} strokeWidth={2} />
          {Array.from({ length: 13 }, (_, i) => i).map((i) => <g key={i}><line x1={100 + i * 60} y1={404} x2={100 + i * 60} y2={416} stroke={C.ink} /><text x={100 + i * 60} y={436} textAnchor="middle" className="anim-side-label small" style={{ direction: 'ltr' }}>{F(i, fa, 0)}</text></g>)}
          <circle cx={100 + s * 60} cy={410} r={7} fill={C.red} opacity={pr[3]} />
        </>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 19. scientificNotation
// ---------------------------------------------------------------------------
const scientificNotation: SceneDef = {
  defaults: { mant: 3, exp: 5 }, params: [{ key: 'mant', label: 'رقم اول (۱ تا ۹)', min: 1, max: 9, step: 1 }, { key: 'exp', label: 'توان ۱۰', min: -6, max: 6, step: 1 }],
  formula: (p) => `${p.mant} \\times 10^{${p.exp}} = ${p.exp >= 0 ? (p.mant * 10 ** p.exp).toLocaleString('en-US') : (p.mant * 10 ** p.exp).toString()}`,
  steps: (p) => {
    const v = p.mant * 10 ** p.exp;
    return [
      { title: 'عدد', note: `عدد ${p.exp >= 0 ? 'بزرگ' : 'کوچک'} ${p.exp >= 0 ? (p.mant * 10 ** p.exp).toLocaleString('en-US') : v} را می‌نویسیم.` },
      { title: 'جابه‌جایی ممیز', note: `ممیز را ${Math.abs(p.exp)} رقم ${p.exp >= 0 ? 'به چپ' : 'به راست'} می‌بریم تا عددی بین ۱ و ۱۰ بماند: ${p.mant}.` },
      { title: 'نماد علمی', note: `عدد = ${p.mant} × 10^${p.exp}. در نماد علمی، ضریب بین ۱ و ۱۰ و توان عددی صحیح است.` },
      { title: 'مقایسه', note: `برای مقایسهٔ اعداد علمی، اول توان‌ها و بعد ضریب‌ها را مقایسه می‌کنیم.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const digits = String(p.mant) + '0'.repeat(Math.abs(p.exp));
    const shown = p.exp >= 0 ? digits : '0.' + '0'.repeat(Math.abs(p.exp) - 1) + p.mant;
    return (
      <svg {...svgProps('نماد علمی')}>
        <text x={450} y={110} textAnchor="middle" className="anim-card-label" style={{ direction: 'ltr' }} opacity={pr[0]}>{shown.length > 16 ? shown.slice(0, 16) + '…' : shown}</text>
        {pr[1] > 0 && <g opacity={pr[1]}>
          <line x1={220} y1={150} x2={680} y2={150} stroke={C.mute} strokeWidth={2} strokeDasharray="6 6" />
          <text x={450} y={195} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{p.exp >= 0 ? `ممیز ${F(p.exp, fa, 0)} رقم به چپ` : `ممیز ${F(Math.abs(p.exp), fa, 0)} رقم به راست`}</text>
        </g>}
        {pr[2] > 0 && <text x={450} y={280} textAnchor="middle" className="anim-group-label" opacity={pr[2]} style={{ direction: 'ltr' }}>{F(p.mant, fa, 0)} × 10<tspan dy={-14} fontSize="18">{F(p.exp, fa, 0)}</tspan></text>}
        {vis.labels && pr[3] > 0 && <text x={450} y={380} textAnchor="middle" className="anim-side-label" opacity={pr[3]}>1 ≤ ضریب {'<'} 10</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 20. gcdLcm
// ---------------------------------------------------------------------------
const gcdLcm: SceneDef = {
  defaults: { a: 12, b: 18 }, params: [{ key: 'a', label: 'عدد اول', min: 2, max: 48, step: 1 }, { key: 'b', label: 'عدد دوم', min: 2, max: 48, step: 1 }],
  formula: (p) => `\\gcd(${p.a}, ${p.b}) = ${gcd(p.a, p.b)} \\quad,\\quad \\mathrm{lcm}(${p.a}, ${p.b}) = ${lcm(p.a, p.b)}`,
  steps: (p) => {
    const g = gcd(p.a, p.b); const l = lcm(p.a, p.b);
    return [
      { title: 'تجزیه به عوامل اول', note: `${p.a} = ${primeFactors(p.a).join(' × ')} و ${p.b} = ${primeFactors(p.b).join(' × ')}.` },
      { title: 'بزرگ‌ترین شمارندهٔ مشترک', note: `عوامل مشترک را برمی‌داریم: ب.م.م = ${g}.` },
      { title: 'کوچک‌ترین مضرب مشترک', note: `ک.م.م = (${p.a} × ${p.b}) ÷ ${g} = ${l}.` },
      { title: 'رابطهٔ ب.م.م و ک.م.م', note: `ب.م.م × ک.م.م = ${g} × ${l} = ${g * l} = ${p.a} × ${p.b}.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const row = (n: number, y: number, color: string, op: number, label: string) => (
      <g opacity={op}>
        <text x={130} y={y + 24} textAnchor="middle" className="anim-card-label" style={{ direction: 'ltr' }}>{label} = {F(n, fa, 0)}</text>
        {primeFactors(n).map((f, i) => <g key={i}><rect x={220 + i * 58} y={y} width={46} height={38} rx={8} fill={color} /><text x={243 + i * 58} y={y + 26} textAnchor="middle" fill="#fff" fontWeight="700" style={{ direction: 'ltr' }}>{F(f, fa, 0)}</text></g>)}
      </g>
    );
    const g = gcd(p.a, p.b);
    return (
      <svg {...svgProps('ب.م.م و ک.م.م')}>
        {row(p.a, 70, C.a, pr[0], 'a')}
        {row(p.b, 140, C.b, pr[0], 'b')}
        {pr[1] > 0 && <text x={450} y={260} textAnchor="middle" className="anim-group-label" opacity={pr[1]}>ب.م.م = {F(g, fa, 0)}</text>}
        {pr[2] > 0 && <text x={450} y={320} textAnchor="middle" className="anim-group-label" opacity={pr[2]}>ک.م.م = {F(lcm(p.a, p.b), fa, 0)}</text>}
        {vis.labels && pr[3] > 0 && <text x={450} y={380} textAnchor="middle" className="anim-side-label" opacity={pr[3]} style={{ direction: 'ltr' }}>{F(g, fa, 0)} × {F(lcm(p.a, p.b), fa, 0)} = {F(p.a * p.b, fa, 0)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 21. primeSieve
// ---------------------------------------------------------------------------
const primeSieve: SceneDef = {
  defaults: { n: 30 }, params: [{ key: 'n', label: 'تا عدد', min: 10, max: 60, step: 1 }],
  formula: (p) => `\\text{اعداد اول تا } ${p.n}: \\quad ${primeList(Math.round(p.n)).join(', ')}`,
  steps: (p) => {
    const n = Math.round(p.n);
    return [
      { title: 'فهرست عددها', note: `عددهای ۲ تا ${n} را می‌نویسیم.` },
      { title: 'خط زدن مضرب‌های ۲', note: 'همهٔ مضرب‌های ۲ (به جز خود ۲) مرکب‌اند. غربال اراتوستن ادامه دارد.' },
      { title: 'مضرب‌های ۳، ۵ و ۷', note: 'مضرب‌های هر عدد اول را تا ریشهٔ دوم n خط می‌زنیم.' },
      { title: 'عددهای اول', note: `عددهایی که خط نخوردند اول‌اند: ${primeList(n).join('، ')}.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const n = Math.round(p.n); const cols = 10; const cw = 66; const x0 = 90; const y0 = 40;
    const primes = new Set(primeList(n));
    const isComposite = (v: number) => v < 2 || !primes.has(v);
    return (
      <svg {...svgProps('غربال اعداد اول')}>
        {Array.from({ length: n - 1 }, (_, i) => {
          const v = i + 2; const cx = x0 + (i % cols) * cw + 26; const cy = y0 + Math.floor(i / cols) * 62 + 22;
          const strike = pr[2] >= 1 || (pr[1] >= 1 && v % 2 === 0 && v !== 2) || (pr[1] > 0 && pr[1] < 1 && v % 2 === 0 && v !== 2);
          const isP = primes.has(v);
          return (
            <g key={v}>
              <rect x={cx - 24} y={cy - 22} width={48} height={44} rx={10} fill={pr[3] >= 1 && isP ? C.c : '#fff'} fillOpacity={0.35} stroke={pr[3] >= 1 && isP ? '#047857' : C.base} strokeWidth={2} />
              <text x={cx} y={cy + 7} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(v, fa, 0)}</text>
              {strike && isComposite(v) && pr[1] > 0 && <line x1={cx - 26} y1={cy + 16} x2={cx + 26} y2={cy - 16} stroke={C.red} strokeWidth={3} opacity={pr[1]} />}
            </g>
          );
        })}
        {vis.labels && pr[3] >= 1 && <text x={450} y={440} textAnchor="middle" className="anim-group-label" opacity={pr[3]}>{primeList(n).length} عدد اول تا {F(n, fa, 0)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 22. mean
// ---------------------------------------------------------------------------
const mean: SceneDef = {
  defaults: { v1: 4, v2: 7, v3: 8, v4: 5, v5: 6 }, params: [1, 2, 3, 4, 5].map((i) => ({ key: `v${i}`, label: `دادهٔ ${i}`, min: 0, max: 10, step: 1 })),
  formula: (p) => `\\bar{x} = \\frac{${[p.v1, p.v2, p.v3, p.v4, p.v5].join(' + ')}}{5} = ${((p.v1 + p.v2 + p.v3 + p.v4 + p.v5) / 5).toFixed(2)}`,
  steps: (p) => {
    const vals = [p.v1, p.v2, p.v3, p.v4, p.v5]; const sum = vals.reduce((a, b) => a + b, 0); const m = sum / 5;
    return [
      { title: 'داده‌ها', note: `پنج داده داریم: ${vals.join('، ')}.` },
      { title: 'جمع داده‌ها', note: `جمع = ${sum}.` },
      { title: 'تقسیم بر تعداد', note: `میانگین = ${sum} ÷ 5 = ${Number.isInteger(m) ? m : m.toFixed(2)}.` },
      { title: 'تراز کردن', note: 'اگر داده‌ها را تراز کنیم، ارتفاع همه به اندازهٔ میانگین می‌شود؛ مجموع تغییر نمی‌کند.' }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const vals = [p.v1, p.v2, p.v3, p.v4, p.v5]; const m = vals.reduce((a, b) => a + b, 0) / 5; const baseY = 380; const unit = 26;
    const level = pr[3];
    return (
      <svg {...svgProps('میانگین داده‌ها')}>
        {vals.map((v, i) => {
          const h = (v * (1 - level) + m * level) * unit;
          return <g key={i}><rect x={190 + i * 110} y={baseY - h} width={70} height={h} rx={8} fill={i % 2 ? C.b : C.a} opacity={0.75} /><text x={225 + i * 110} y={baseY - h - 8} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(v * (1 - level) + m * level, fa, 1)}</text></g>;
        })}
        <line x1={150} y1={baseY} x2={760} y2={baseY} stroke={C.ink} strokeWidth={3} />
        {pr[2] > 0 && <g opacity={pr[2]}><line x1={150} y1={baseY - m * unit} x2={760} y2={baseY - m * unit} stroke={C.red} strokeWidth={3} strokeDasharray="10 6" /><text x={790} y={baseY - m * unit + 5} textAnchor="end" className="anim-region-label" style={{ direction: 'ltr' }}>x̄ = {F(m, fa, 2)}</text></g>}
        {vis.labels && pr[1] > 0 && <text x={450} y={60} textAnchor="middle" className="anim-group-label" opacity={pr[1]} style={{ direction: 'ltr' }}>Σx = {F(vals.reduce((a, b) => a + b, 0), fa, 0)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 23. probability spinner
// ---------------------------------------------------------------------------
const probability: SceneDef = {
  defaults: { n: 6 }, params: [{ key: 'n', label: 'تعداد قسمت‌های گردونه', min: 4, max: 12, step: 2 }],
  formula: (p) => `P(\\text{زوج}) = \\frac{\\text{حالت مطلوب}}{\\text{کل حالت‌ها}} = \\frac{${Math.floor(p.n / 2)}}{${p.n}}${Math.floor(p.n / 2) * 2 === p.n ? ' = \\frac{1}{2}' : ''}`,
  steps: (p) => {
    const n = Math.round(p.n); const ev = Math.floor(n / 2);
    return [
      { title: 'فضای نمونه', note: `گردونه ${n} قسمت مساوی دارد؛ کل حالت‌های ممکن ${n} است.` },
      { title: 'پیشامد مطلوب', note: `قسمت‌های زوج ${ev} تا هستند.` },
      { title: 'احتمال', note: `P = مطلوب ÷ کل = ${ev}/${n}${ev * 2 === n ? ' = ۱/۲' : ''}.` },
      { title: 'آزمایش', note: 'هرچه گردونه را بیشتر بچرخانیم، فراوانی نسبی به احتمال نزدیک‌تر می‌شود.' }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const n = Math.round(p.n); const cx = 300; const cy = 230; const R = 150; const ev = Math.floor(n / 2);
    const spin = pr[1] * 300;
    return (
      <svg {...svgProps('گردونهٔ احتمال')}>
        <g transform={`rotate(${spin} ${cx} ${cy})`}>
          {Array.from({ length: n }, (_, i) => {
            const a1 = (i / n) * 2 * Math.PI; const a2 = ((i + 1) / n) * 2 * Math.PI;
            const x1 = cx + R * Math.sin(a1); const y1 = cy - R * Math.cos(a1); const x2 = cx + R * Math.sin(a2); const y2 = cy - R * Math.cos(a2);
            const even = (i + 1) % 2 === 0;
            return <g key={i}><path d={`M ${cx} ${cy} L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`} fill={i < ev && pr[1] > 0 ? (even ? C.c : C.b) : '#fff'} fillOpacity={even ? 0.6 : 1} stroke={C.base} strokeWidth={2} /><text x={cx + R * 0.68 * Math.sin((a1 + a2) / 2)} y={cy - R * 0.68 * Math.cos((a1 + a2) / 2) + 5} textAnchor="middle" className="anim-side-label small" style={{ direction: 'ltr' }}>{F(i + 1, fa, 0)}</text></g>;
          })}
        </g>
        <circle cx={cx} cy={cy} r={9} fill={C.ink} />
        <polygon points={`${cx},${cy - R - 26} ${cx - 12},${cy - R - 4} ${cx + 12},${cy - R - 4}`} fill={C.red} />
        {pr[2] > 0 && <g opacity={pr[2]}><text x={620} y={180} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>{F(ev, fa, 0)} / {F(n, fa, 0)}</text><text x={620} y={225} textAnchor="middle" className="anim-side-label">حالت مطلوب: {F(ev, fa, 0)}</text><text x={620} y={262} textAnchor="middle" className="anim-side-label">کل حالت‌ها: {F(n, fa, 0)}</text></g>}
        {vis.labels && pr[1] > 0 && <text x={300} y={440} textAnchor="middle" className="anim-side-label" opacity={pr[1]}>قسمت‌های زوج: مطلوب</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 24. patternDots
// ---------------------------------------------------------------------------
const patternDots: SceneDef = {
  defaults: { start: 3, diff: 2, n: 5 }, params: [{ key: 'start', label: 'جملهٔ اول', min: 1, max: 6, step: 1 }, { key: 'diff', label: 'اختلاف', min: 1, max: 5, step: 1 }, { key: 'n', label: 'شمارهٔ جمله', min: 2, max: 7, step: 1 }],
  formula: (p) => `a_n = a_1 + (n-1)d \\;\\Rightarrow\\; a_{${p.n}} = ${p.start} + ${p.n - 1}\\times ${p.diff} = ${p.start + (p.n - 1) * p.diff}`,
  steps: (p) => [
    { title: 'جمله‌ها', note: `الگو با ${p.start} شروع می‌شود و هر بار ${p.diff} اضافه می‌شود: ${Array.from({ length: Math.round(p.n) }, (_, i) => p.start + i * p.diff).join('، ')}.` },
    { title: 'اختلاف مشترک', note: `اختلاف هر جمله با جملهٔ قبلی ${p.diff} است.` },
    { title: 'رابطهٔ جملهٔ nام', note: `a_n = a_1 + (n−1)d = ${p.start} + (n−1)×${p.diff}.` },
    { title: 'جملهٔ خواسته‌شده', note: `a_${p.n} = ${p.start} + ${p.n - 1}×${p.diff} = ${p.start + (p.n - 1) * p.diff}.` }
  ],
  render: ({ pr, vis, p, fa }) => {
    const n = Math.round(p.n);
    return (
      <svg {...svgProps('الگوی عددی و تعداد نقطه‌ها')}>
        {Array.from({ length: n }, (_, i) => {
          const count = p.start + i * p.diff; const x0 = 70 + i * 122; const op = clamp(pr[0] * n - i, 0, 1);
          return (
            <g key={i} opacity={op}>
              <rect x={x0} y={70} width={104} height={250} rx={14} fill={i === n - 1 ? C.b : C.a} fillOpacity={0.1} stroke={i === n - 1 ? C.b : C.a} strokeWidth={2.5} />
              {Array.from({ length: count }, (_, j) => <circle key={j} cx={x0 + 24 + (j % 3) * 28} cy={100 + Math.floor(j / 3) * 28} r={9} fill={i === n - 1 ? C.b : C.a} />)}
              <text x={x0 + 52} y={352} textAnchor="middle" className="anim-group-label" style={{ direction: 'ltr' }}>{F(count, fa, 0)}</text>
              {i < n - 1 && pr[1] > 0 && <text x={x0 + 112} y={200} textAnchor="middle" className="anim-side-label" opacity={pr[1]} style={{ direction: 'ltr' }}>+{F(p.diff, fa, 0)}</text>}
            </g>
          );
        })}
        {vis.labels && pr[3] > 0 && <text x={450} y={410} textAnchor="middle" className="anim-group-label" opacity={pr[3]} style={{ direction: 'ltr' }}>a_{F(n, fa, 0)} = {F(p.start + (n - 1) * p.diff, fa, 0)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 25. vectorCoord
// ---------------------------------------------------------------------------
const vectorCoord: SceneDef = {
  defaults: { dx: 4, dy: 3 }, params: [{ key: 'dx', label: 'مؤلفهٔ افقی', min: -5, max: 5, step: 1 }, { key: 'dy', label: 'مؤلفهٔ عمودی', min: -4, max: 5, step: 1 }],
  formula: (p) => `\\vec{v} = \\binom{${p.dx}}{${p.dy}} \\quad,\\quad |\\vec{v}| = \\sqrt{${p.dx}^2 + ${p.dy}^2} = ${Number.isInteger(Math.hypot(p.dx, p.dy)) ? Math.hypot(p.dx, p.dy) : '\\sqrt{' + (p.dx ** 2 + p.dy ** 2) + '}'}`,
  steps: (p) => [
    { title: 'بردار روی صفحه', note: `بردار از مبدأ شروع می‌شود و به نقطهٔ (${p.dx}، ${p.dy}) می‌رسد.` },
    { title: 'مؤلفه‌ها', note: `مؤلفهٔ افقی ${p.dx} و مؤلفهٔ عمودی ${p.dy} است.` },
    { title: 'اندازهٔ بردار', note: `اندازه = √(${p.dx}² + ${p.dy}²) = √${p.dx ** 2 + p.dy ** 2} ≈ ${Math.hypot(p.dx, p.dy).toFixed(2)}.` },
    { title: 'انتقال', note: 'اگر همین بردار را از هر نقطهٔ دیگری رسم کنیم، انتقال به همان اندازهٔ بردار است.' }
  ],
  render: ({ pr, vis, p, fa }) => {
    const s = 44; const ox = 450; const oy = 240; const X = (x: number) => ox + x * s; const Y = (y: number) => oy - y * s;
    const ex = X(p.dx); const ey = Y(p.dy);
    const ang = Math.atan2(ey - oy, ex - ox);
    return (
      <svg {...svgProps('بردار و مؤلفه‌های آن')}>
        <Axes ox={ox} oy={oy} s={s} x0={-7} x1={7} y0={-5} y1={5} />
        {pr[1] > 0 && <g opacity={pr[1]}>
          <line x1={X(0)} y1={Y(0)} x2={ex} y2={Y(0)} stroke={C.b} strokeWidth={4} strokeDasharray="7 5" />
          <line x1={ex} y1={Y(0)} x2={ex} y2={ey} stroke={C.c} strokeWidth={4} strokeDasharray="7 5" />
          <text x={(X(0) + ex) / 2} y={Y(0) + 24} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.dx, fa, 0)}</text>
          <text x={ex + 18} y={(Y(0) + ey) / 2} className="anim-side-label" style={{ direction: 'ltr' }}>{F(p.dy, fa, 0)}</text>
        </g>}
        <g opacity={pr[0]}>
          <line x1={X(0)} y1={Y(0)} x2={ex} y2={ey} stroke={C.base} strokeWidth={5} strokeLinecap="round" />
          <path d={`M ${ex} ${ey} L ${ex - 18 * Math.cos(ang - 0.4)} ${ey - 18 * Math.sin(ang - 0.4)} L ${ex - 18 * Math.cos(ang + 0.4)} ${ey - 18 * Math.sin(ang + 0.4)} Z`} fill={C.base} />
        </g>
        {vis.labels && <text x={ex + 14} y={ey - 12} className="anim-side-label" style={{ direction: 'ltr' }}>({F(p.dx, fa, 0)}, {F(p.dy, fa, 0)})</text>}
        {pr[2] > 0 && <text x={720} y={70} textAnchor="middle" className="anim-group-label" opacity={pr[2]} style={{ direction: 'ltr' }}>|v| ≈ {F(Math.hypot(p.dx, p.dy), fa, 2)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 26. slopeLine
// ---------------------------------------------------------------------------
const slopeLine: SceneDef = {
  defaults: { m: 2, b: 1 }, params: [{ key: 'm', label: 'شیب m', min: -3, max: 3, step: 0.5 }, { key: 'b', label: 'عرض از مبدأ b', min: -4, max: 4, step: 1 }],
  formula: (p) => `y = mx + b \\;\\Rightarrow\\; y = ${p.m === 1 ? '' : p.m === -1 ? '-' : p.m}x ${p.b < 0 ? '- ' + Math.abs(p.b) : p.b === 0 ? '' : '+ ' + p.b}`,
  steps: (p) => [
    { title: 'نقطهٔ برخورد با محور yها', note: `عرض از مبدأ b = ${p.b} است؛ خط از نقطهٔ (۰، ${p.b}) می‌گذرد.` },
    { title: 'شیب', note: `شیب m = ${p.m} یعنی با ۱ واحد حرکت به راست، ${p.m} واحد ${p.m >= 0 ? 'بالا' : 'پایین'} می‌رویم.` },
    { title: 'رسم خط', note: `معادله: y = ${p.m}x ${p.b < 0 ? '− ' + Math.abs(p.b) : '+ ' + p.b}.` },
    { title: 'نکته', note: p.m > 0 ? 'شیب مثبت: خط صعودی است.' : p.m < 0 ? 'شیب منفی: خط نزولی است.' : 'شیب صفر: خط افقی است.' }
  ],
  render: ({ pr, vis, p, fa }) => {
    const s = 46; const ox = 450; const oy = 250; const X = (x: number) => ox + x * s; const Y = (y: number) => oy - y * s;
    const clipLine = () => {
      const pts: [number, number][] = [];
      for (let x = -8; x <= 8; x += 0.25) { const y = p.m * x + p.b; if (y >= -6 && y <= 6) pts.push([x, y]); }
      return pts;
    };
    const pts = clipLine();
    return (
      <svg {...svgProps('خط و شیب')}>
        <Axes ox={ox} oy={oy} s={s} x0={-8} x1={8} y0={-5} y1={5} />
        {pr[0] > 0 && <circle cx={X(0)} cy={Y(p.b)} r={8} fill={C.b} opacity={pr[0]} />}
        {pr[0] > 0 && vis.labels && <text x={X(0) + 14} y={Y(p.b) + 22} className="anim-side-label" opacity={pr[0]} style={{ direction: 'ltr' }}>(0, {F(p.b, fa, 0)})</text>}
        {pr[2] > 0 && pts.length > 1 && <polyline points={pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} fill="none" stroke={C.base} strokeWidth={4} opacity={pr[2]} />}
        {pr[1] > 0 && <>
          <line x1={X(0)} y1={Y(p.b)} x2={X(1)} y2={Y(p.b)} stroke={C.b} strokeWidth={5} opacity={pr[1]} />
          <line x1={X(1)} y1={Y(p.b)} x2={X(1)} y2={Y(p.b + p.m)} stroke={C.c} strokeWidth={5} opacity={pr[1]} />
          <text x={X(0.5)} y={Y(p.b) - 8} textAnchor="middle" className="anim-side-label" opacity={pr[1]} style={{ direction: 'ltr' }}>1</text>
          <text x={X(1) + 22} y={Y(p.b + p.m / 2)} className="anim-side-label" opacity={pr[1]} style={{ direction: 'ltr' }}>{F(p.m, fa, 1)}</text>
        </>}
        {vis.labels && pr[3] > 0 && <text x={720} y={80} textAnchor="middle" className="anim-group-label" opacity={pr[3]} style={{ direction: 'ltr' }}>y = {F(p.m, fa, 1)}x {p.b < 0 ? '− ' + F(Math.abs(p.b), fa, 0) : '+ ' + F(p.b, fa, 0)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 27. linearSystem
// ---------------------------------------------------------------------------
const linearSystem: SceneDef = {
  defaults: { m1: 2, b1: -1, m2: -1, b2: 4 }, params: [
    { key: 'm1', label: 'شیب خط اول', min: 1, max: 3, step: 1 }, { key: 'b1', label: 'عرض خط اول', min: -4, max: 4, step: 1 },
    { key: 'm2', label: 'شیب خط دوم', min: -3, max: -1, step: 1 }, { key: 'b2', label: 'عرض خط دوم', min: -3, max: 6, step: 1 }],
  formula: (p) => `\\begin{cases} y = ${p.m1}x ${p.b1 < 0 ? '-' : '+'} ${Math.abs(p.b1)} \\\\ y = ${p.m2}x ${p.b2 < 0 ? '-' : '+'} ${Math.abs(p.b2)} \\end{cases} \\Rightarrow x = ${((p.b2 - p.b1) / (p.m1 - p.m2)).toFixed(2).replace(/\.00$/, '')}`,
  steps: (p) => {
    const x = (p.b2 - p.b1) / (p.m1 - p.m2); const y = p.m1 * x + p.b1;
    return [
      { title: 'خط اول', note: `نمودار y = ${p.m1}x ${p.b1 < 0 ? '−' : '+'} ${Math.abs(p.b1)} را رسم می‌کنیم.` },
      { title: 'خط دوم', note: `نمودار y = ${p.m2}x ${p.b2 < 0 ? '−' : '+'} ${Math.abs(p.b2)} را رسم می‌کنیم.` },
      { title: 'نقطهٔ تقاطع', note: `دو خط در نقطهٔ (${x.toFixed(2)}، ${y.toFixed(2)}) همدیگر را قطع می‌کنند؛ این نقطه هر دو معادله را ارضا می‌کند.` },
      { title: 'جواب دستگاه', note: `x = ${x.toFixed(2)} و y = ${y.toFixed(2)}; دستگاه یک جواب دارد چون شیب دو خط متفاوت است.` }
    ];
  },
  render: ({ pr, p, fa }) => {
    const s = 42; const ox = 450; const oy = 250; const X = (x: number) => ox + x * s; const Y = (y: number) => oy - y * s;
    const seg = (m: number, b: number) => { const pts: [number, number][] = []; for (let x = -9; x <= 9; x += 0.25) { const y = m * x + b; if (y >= -6 && y <= 6) pts.push([x, y]); } return pts.length > 1 ? pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ') : ''; };
    const x = (p.b2 - p.b1) / (p.m1 - p.m2); const y = p.m1 * x + p.b1;
    return (
      <svg {...svgProps('دستگاه معادله‌های خطی')}>
        <Axes ox={ox} oy={oy} s={s} x0={-9} x1={9} y0={-6} y1={6} />
        {pr[0] > 0 && <polyline points={seg(p.m1, p.b1)} fill="none" stroke={C.a} strokeWidth={4} opacity={pr[0]} />}
        {pr[1] > 0 && <polyline points={seg(p.m2, p.b2)} fill="none" stroke={C.b} strokeWidth={4} opacity={pr[1]} />}
        {pr[2] > 0 && Math.abs(x) <= 9 && Math.abs(y) <= 6 && <g opacity={pr[2]}><circle cx={X(x)} cy={Y(y)} r={9} fill={C.red} /><text x={X(x) + 16} y={Y(y) - 12} className="anim-region-label" style={{ direction: 'ltr' }}>({F(x, fa, 2)}, {F(y, fa, 2)})</text></g>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 28. setVenn
// ---------------------------------------------------------------------------
const setVenn: SceneDef = {
  defaults: { a: 3, b: 2, c: 4 }, params: [
    { key: 'a', label: 'فقط A', min: 0, max: 6, step: 1 }, { key: 'b', label: 'اشتراک', min: 0, max: 5, step: 1 }, { key: 'c', label: 'فقط B', min: 0, max: 6, step: 1 }],
  formula: (p) => `n(A \\cup B) = ${p.a} + ${p.b} + ${p.c} = ${p.a + p.b + p.c} \\quad,\\quad n(A \\cap B) = ${p.b}`,
  steps: (p) => [
    { title: 'دو مجموعه', note: `A دارای ${p.a + p.b} عضو و B دارای ${p.b + p.c} عضو است.` },
    { title: 'اشتراک', note: `اعضای مشترک A ∩ B برابر ${p.b} است.` },
    { title: 'اجتماع', note: `n(A ∪ B) = ${p.a} + ${p.b} + ${p.c} = ${p.a + p.b + p.c}.` },
    { title: 'تفاضل', note: `n(A − B) = ${p.a} و n(B − A) = ${p.c}؛ در A ∪ B چند عضو است؟ ${p.a + p.b + p.c}.` }
  ],
  render: ({ pr, vis, p, fa }) => (
    <svg {...svgProps('نمودار ون')}>
      <rect x={140} y={40} width={620} height={380} rx={16} fill="#f8fafc" stroke={C.mute} strokeDasharray="6 6" />
      <circle cx={370} cy={230} r={140} fill={C.a} fillOpacity={0.14 + 0.12 * pr[1]} stroke={C.base} strokeWidth={3} />
      <circle cx={530} cy={230} r={140} fill={C.b} fillOpacity={0.14 + 0.12 * pr[1]} stroke="#b45309" strokeWidth={3} />
      <text x={210} y={90} className="anim-card-label" style={{ direction: 'ltr' }}>A</text>
      <text x={700} y={90} className="anim-card-label" style={{ direction: 'ltr' }}>B</text>
      <text x={290} y={238} textAnchor="middle" className="anim-group-label" opacity={pr[2] > 0 ? 1 : pr[0]} style={{ direction: 'ltr' }}>{F(p.a, fa, 0)}</text>
      <text x={450} y={238} textAnchor="middle" className="anim-group-label" opacity={pr[1]} style={{ direction: 'ltr' }}>{F(p.b, fa, 0)}</text>
      <text x={610} y={238} textAnchor="middle" className="anim-group-label" opacity={pr[0]} style={{ direction: 'ltr' }}>{F(p.c, fa, 0)}</text>
      {vis.labels && pr[2] > 0 && <text x={450} y={448} textAnchor="middle" className="anim-group-label" opacity={pr[2]}>{F(p.a + p.b + p.c, fa, 0)} عضو در اجتماع</text>}
      {pr[3] > 0 && <text x={800} y={400} textAnchor="end" className="anim-side-label" opacity={pr[3]}>A − B = {F(p.a, fa, 0)}</text>}
    </svg>
  )
};

// ---------------------------------------------------------------------------
// 29. radical
// ---------------------------------------------------------------------------
const radical: SceneDef = {
  defaults: { n: 72 }, params: [{ key: 'n', label: 'عدد زیر رادیکال', min: 2, max: 200, step: 1 }],
  formula: (p) => { const s = simplifyRad(p.n); return `\\sqrt{${p.n}} = ${s.out}`; },
  steps: (p) => {
    const n = Math.round(p.n); const s = simplifyRad(n); const fs = primeFactors(n);
    return [
      { title: 'تجریه به عوامل اول', note: `${n} = ${fs.join(' × ')}.` },
      { title: 'جدا کردن مربع کامل', note: `جفت عامل‌های مساوی از رادیکال بیرون می‌آیند: √${n} = ${s.out}.` },
      { title: 'ساده‌ترین شکل', note: `√${n} = ${s.tex} ≈ ${Math.sqrt(n).toFixed(3)}.` },
      { title: 'نکته', note: 'برای جمع رادیکال‌ها باید قسمت رادیکالی یکسان باشد؛ مثلاً ۲√۳ + ۵√۳ = ۷√۳.' }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const s = simplifyRad(p.n); const n = Math.round(p.n);
    return (
      <svg {...svgProps('ساده کردن رادیکال')}>
        <text x={450} y={110} textAnchor="middle" className="anim-card-label" opacity={pr[0]} style={{ direction: 'ltr' }}>√{F(n, fa, 0)}</text>
        <g opacity={pr[1]}>
          {primeFactors(n).map((f, i) => <g key={i}><rect x={450 - primeFactors(n).length * 30 + i * 60} y={160} width={44} height={40} rx={8} fill={i % 2 ? C.b : C.a} /><text x={472 - primeFactors(n).length * 30 + i * 60} y={187} textAnchor="middle" fill="#fff" fontWeight="700" style={{ direction: 'ltr' }}>{F(f, fa, 0)}</text></g>)}
        </g>
        {pr[2] > 0 && <text x={450} y={290} textAnchor="middle" className="anim-group-label" opacity={pr[2]} style={{ direction: 'ltr' }}>{s.text}</text>}
        {vis.labels && pr[3] > 0 && <text x={450} y={360} textAnchor="middle" className="anim-side-label" opacity={pr[3]} style={{ direction: 'ltr' }}>≈ {F(Math.sqrt(n), fa, 3)}</text>}
      </svg>
    );
  }
};
function simplifyRad(nRaw: number) {
  const n = Math.max(1, Math.round(nRaw)); let out = 1; let inside = n;
  for (let d = 2; d * d <= inside; d++) { while (inside % (d * d) === 0) { out *= d; inside /= d * d; } }
  const tex = inside === 1 ? `${out}` : out === 1 ? `\\sqrt{${inside}}` : `${out}\\sqrt{${inside}}`;
  const text = inside === 1 ? `${out}` : out === 1 ? `√${inside}` : `${out}√${inside}`;
  return { out: tex, tex, text, a: out, b: inside };
}

// ---------------------------------------------------------------------------
// 30. similarTriangles
// ---------------------------------------------------------------------------
const similarTriangles: SceneDef = {
  defaults: { k: 2 }, params: [{ key: 'k', label: 'نسبت تشابه', min: 1, max: 3, step: 0.5 }],
  formula: (p) => `\\frac{A'B'}{AB} = \\frac{B'C'}{BC} = \\frac{A'C'}{AC} = ${p.k} \\;\\Rightarrow\\; \\frac{S'}{S} = ${p.k ** 2}`,
  steps: (p) => [
    { title: 'مثلث اول', note: 'مثلث قائم‌الزاویه با ضلع‌های ۳، ۴ و ۵ واحد.' },
    { title: 'مثلث دوم', note: `مثلثی با ضلع‌های ${3 * p.k}، ${4 * p.k} و ${5 * p.k}؛ نسبت هر ضلع به نظیرش ${p.k} است.` },
    { title: 'زاویه‌ها', note: 'زاویه‌های متناظر برابرند؛ به همین دلیل دو مثلث متشابه‌اند.' },
    { title: 'نسبت محیط و مساحت', note: `نسبت محیط‌ها ${p.k} و نسبت مساحت‌ها ${p.k}² = ${p.k ** 2} است.` }
  ],
  render: ({ pr, vis, p, fa }) => {
    const k = p.k; const u = 34;
    const A: [number, number] = [120, 390]; const B: [number, number] = [120 + 4 * u, 390]; const Cc: [number, number] = [120, 390 - 3 * u];
    const A2: [number, number] = [520, 390]; const B2: [number, number] = [520 + 4 * u * k, 390]; const C2: [number, number] = [520, 390 - 3 * u * k];
    const fits = 520 + 4 * u * k < 880;
    const sh = fits ? 0 : (520 + 4 * u * k - 860) * -1;
    const A3: [number, number] = [A2[0] + sh, A2[1]]; const B3: [number, number] = [B2[0] + sh, B2[1]]; const C3: [number, number] = [C2[0] + sh, C2[1]];
    return (
      <svg {...svgProps('مثلث‌های متشابه')}>
        {pr[0] > 0 && <g opacity={pr[0]}><Poly pts={[A, B, Cc]} fill={C.a} fillOpacity={0.3} />{vis.labels && <><text x={A[0] - 12} y={A[1] + 6} className="anim-side-label" style={{ direction: 'ltr' }}>3</text><text x={(A[0] + B[0]) / 2} y={A[1] + 24} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>4</text><text x={(B[0] + Cc[0]) / 2 + 14} y={(B[1] + Cc[1]) / 2} className="anim-side-label" style={{ direction: 'ltr' }}>5</text></>}</g>}
        {pr[1] > 0 && <g opacity={pr[1]}><Poly pts={[A3, B3, C3]} fill={C.b} fillOpacity={0.3} stroke="#b45309" />{vis.labels && <><text x={A3[0] - 20} y={A3[1] + 6} className="anim-side-label" style={{ direction: 'ltr' }}>{F(3 * k, fa, 1)}</text><text x={(A3[0] + B3[0]) / 2} y={A3[1] + 24} textAnchor="middle" className="anim-side-label" style={{ direction: 'ltr' }}>{F(4 * k, fa, 1)}</text><text x={(B3[0] + C3[0]) / 2 + 18} y={(B3[1] + C3[1]) / 2} className="anim-side-label" style={{ direction: 'ltr' }}>{F(5 * k, fa, 1)}</text></>}</g>}
        {pr[3] > 0 && <text x={450} y={52} textAnchor="middle" className="anim-group-label" opacity={pr[3]} style={{ direction: 'ltr' }}>S′ / S = {F(k * k, fa, 2)}</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 31. congruence
// ---------------------------------------------------------------------------
const congruence: SceneDef = {
  defaults: { dx: 0, dy: 0 }, params: [],
  formula: () => 'AB = A\'B\' \\;,\\; BC = B\'C\' \\;,\\; AC = A\'C\' \\;\\Rightarrow\\; \\triangle ABC \\cong \\triangle A\'B\'C\'',
  steps: () => [
    { title: 'مثلث اول', note: 'ضلع‌های مثلث ABC را اندازه می‌گیریم.' },
    { title: 'مثلث دوم', note: 'مثلث A′B′C′ را روی مثلث اول منطبق می‌کنیم.' },
    { title: 'سه ضلع برابر', note: 'سه ضلع متناظر برابرند (ضلع-ضلع-ضلع)؛ علامت‌های یکسان روی ضلع‌های برابر کشیده شده است.' },
    { title: 'نتیجه', note: 'دو مثلث هم‌نهشت‌اند؛ پس همهٔ زاویه‌های متناظر هم برابرند.' }
  ],
  render: ({ pr, vis }) => {
    const align = clamp(pr[1], 0, 1);
    const T1: [number, number][] = [[200, 360], [440, 360], [300, 160]];
    const T2: [number, number][] = [[520, 360], [760, 360], [620, 160]];
    const cur: [number, number][] = T2.map((q, i) => [q[0] + (T1[i][0] - q[0]) * align, q[1] + (T1[i][1] - q[1]) * align]);
    const marks = (pts: [number, number][], color: string, op: number) => pts.map((q, i) => {
      const n = pts[(i + 1) % 3]; const mx = (q[0] + n[0]) / 2; const my = (q[1] + n[1]) / 2; const ang = Math.atan2(n[1] - q[1], n[0] - q[0]);
      const ticks = i + 1;
      return <g key={i} opacity={op} transform={`translate(${mx} ${my}) rotate(${(ang * 180) / Math.PI})`}>{Array.from({ length: ticks }, (_, j) => <line key={j} x1={-5 + j * 6} y1={-9} x2={-5 + j * 6} y2={9} stroke={color} strokeWidth={3} />)}</g>;
    });
    return (
      <svg {...svgProps('هم‌نهشتی دو مثلث')}>
        <g opacity={pr[0]}><Poly pts={T1} fill={C.a} fillOpacity={0.25} />{marks(T1, C.red, pr[2])}</g>
        <g opacity={pr[1] > 0 ? 1 : 0}><Poly pts={cur} fill={align > 0.98 ? C.c : C.b} fillOpacity={0.28} stroke={align > 0.98 ? '#047857' : '#b45309'} />{marks(cur, C.red, pr[2])}</g>
        {vis.labels && pr[0] > 0 && <g><text x={T1[0][0] - 12} y={T1[0][1] + 6} className="anim-side-label">A</text><text x={T1[1][0] + 6} y={T1[1][1] + 6} className="anim-side-label">B</text><text x={T1[2][0]} y={T1[2][1] - 10} textAnchor="middle" className="anim-side-label">C</text></g>}
        {pr[3] > 0 && <text x={450} y={430} textAnchor="middle" className="anim-group-label" opacity={pr[3]}>دو مثلث هم‌نهشت‌اند</text>}
      </svg>
    );
  }
};

// ---------------------------------------------------------------------------
// 32. inequality
// ---------------------------------------------------------------------------
const inequality: SceneDef = {
  defaults: { a: 2, b: 1, c: 9 }, params: [
    { key: 'a', label: 'ضریب x', min: 1, max: 5, step: 1 }, { key: 'b', label: 'عدد ثابت', min: -6, max: 6, step: 1 }, { key: 'c', label: 'عدد مقابل', min: -6, max: 16, step: 1 }],
  formula: (p) => `${p.a}x ${p.b < 0 ? '-' : '+'} ${Math.abs(p.b)} \\le ${p.c} \\;\\Rightarrow\\; x \\le ${((p.c - p.b) / p.a).toFixed(2).replace(/\.00$/, '')}`,
  steps: (p) => {
    const v = (p.c - p.b) / p.a;
    return [
      { title: 'نامعادله', note: `نامعادلهٔ ${p.a}x ${p.b < 0 ? '−' : '+'} ${Math.abs(p.b)} ≤ ${p.c} را حل می‌کنیم.` },
      { title: 'جابه‌جایی عدد ثابت', note: `${p.b < 0 ? 'اضافه کردن' : 'کم کردن'} ${Math.abs(p.b)} از دو طرف: ${p.a}x ≤ ${p.c - p.b}.` },
      { title: 'تقسیم بر ضریب مثبت', note: `چون ${p.a} مثبت است، جهت نامعادله عوض نمی‌شود: x ≤ ${Number.isInteger(v) ? v : v.toFixed(2)}.` },
      { title: 'نمایش روی محور', note: `همهٔ عددهای کوچک‌تر یا مساوی ${Number.isInteger(v) ? v : v.toFixed(2)} جواب‌اند؛ نقطهٔ ${Number.isInteger(v) ? v : v.toFixed(2)} توپُر است.` }
    ];
  },
  render: ({ pr, vis, p, fa }) => {
    const v = (p.c - p.b) / p.a; const unit = 34; const cx = 450; const cy = 240; const tx = (q: number) => cx + q * unit;
    return (
      <svg {...svgProps('حل نامعادله روی محور اعداد')}>
        <line x1={90} y1={cy} x2={810} y2={cy} stroke={C.ink} strokeWidth={3} />
        {Array.from({ length: 21 }, (_, i) => i - 10).map((q) => <g key={q}><line x1={tx(q)} y1={cy - 8} x2={tx(q)} y2={cy + 8} stroke={C.ink} /><text x={tx(q)} y={cy + 30} textAnchor="middle" className="anim-side-label small" style={{ direction: 'ltr' }}>{F(q, fa, 0)}</text></g>)}
        {pr[3] > 0 && <g opacity={pr[3]}>
          <line x1={Math.max(90, tx(v))} y1={cy - 44} x2={tx(v)} y2={cy - 44} stroke={C.a} strokeWidth={6} strokeLinecap="round" />
          <polygon points={`${tx(v)},${cy - 44} ${tx(v) - 16},${cy - 54} ${tx(v) - 16},${cy - 34}`} fill={C.a} />
          <circle cx={tx(v)} cy={cy} r={10} fill={C.b} />
          <text x={tx(v)} y={cy - 62} textAnchor="middle" className="anim-region-label" style={{ direction: 'ltr' }}>x ≤ {F(v, fa, 2)}</text>
        </g>}
        {vis.labels && <text x={450} y={340} textAnchor="middle" className="anim-side-label">{p.a}x {p.b < 0 ? '−' : '+'} {Math.abs(p.b)} ≤ {p.c}</text>}
      </svg>
    );
  }
};

export const SCENES: Record<SceneKind, SceneDef> = {
  numberLine, balance, identityArea: identityPlus(), identityDiff: identityMinus(), diffSquares: diffSquares(),
  factorTiles, fractionBar, angleRotate, transversal, triangleSum, pythagoras, polygonAngles,
  symmetry: transformScene('symmetry'), rotation: transformScene('rotation'), translation: transformScene('translation'),
  circle, solidVolume, netUnfold, powers, root, scientificNotation, gcdLcm, primeSieve, mean, probability,
  patternDots, vectorCoord, slopeLine, linearSystem, setVenn, radical, similarTriangles, congruence, inequality
};

export type SceneKindWithExtra = SceneKind;

export const SCENE_KIND_LABELS: Record<string, string> = {
  numberLine: 'محور اعداد', balance: 'موازنهٔ معادله', identityArea: 'اتحاد مربع', identityDiff: 'مربع تفاضل', diffSquares: 'اتحاد مزدوج',
  factorTiles: 'کاشی جبری', fractionBar: 'نوار کسر', angleRotate: 'زاویه', transversal: 'خطوط موازی', triangleSum: 'مجموع زاویه‌های مثلث',
  pythagoras: 'فیثاغورس', polygonAngles: 'زاویه‌های چندضلعی', symmetry: 'تقارن محوری', rotation: 'دوران', translation: 'انتقال',
  circle: 'دایره', solidVolume: 'حجم شکل‌ها', netUnfold: 'گسترده و مکعب', powers: 'توان', root: 'ریشه', scientificNotation: 'نماد علمی',
  gcdLcm: 'ب.م.م و ک.م.م', primeSieve: 'اعداد اول', mean: 'میانگین', probability: 'احتمال', patternDots: 'الگوی عددی',
  vectorCoord: 'بردار و مختصات', slopeLine: 'شیب خط', linearSystem: 'دستگاه معادلات', setVenn: 'مجموعه و ون', radical: 'رادیکال',
  similarTriangles: 'مثلث‌های متشابه', congruence: 'هم‌نهشتی', inequality: 'نامعادله'
};

export function resolveScene(kind: SceneKindWithExtra, title: string, subtitle: string, overrides?: Record<string, number>, formulaOverride?: string): ResolvedScene {
  const def = SCENES[kind as SceneKind];
  if (!def) throw new Error(`Unknown scene kind: ${kind}`);
  const params = def.params;
  const defaults = { ...def.defaults };
  const p: Record<string, number> = { ...defaults };
  for (const d of params) { if (overrides && overrides[d.key] !== undefined) p[d.key] = clamp(overrides[d.key], d.min, d.max); }
  return {
    kind: kind as SceneKind, title, subtitle, params, defaults, steps: def.steps(p),
    formulaTex: formulaOverride ?? def.formula(p), duration: def.duration ?? 1500,
    render: (pr, vis, ov, fa) => {
      const pp: Record<string, number> = { ...defaults };
      for (const d of params) { if (ov[d.key] !== undefined) pp[d.key] = clamp(ov[d.key], d.min, d.max); }
      return def.render({ pr, vis, p: pp, fa });
    }
  };
}
