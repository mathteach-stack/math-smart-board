import { useMemo, useState, type CSSProperties } from 'react';
import { RotateCcw, Info, Shapes, Sparkles } from 'lucide-react';
import { useApp } from '../../context';
import { MathText } from '../../components/MathText';
import { toPersianDigits } from '../../lib/digits';
import { AreaModel } from './AreaModel';

type DemoId = 'identity' | 'distributive' | 'rectangle' | 'diffSquares' | 'fraction' | 'sqrt' | 'pythagoras' | 'polynomial';

const DEMOS: { id: DemoId; label: string }[] = [
  { id: 'identity', label: 'اتحاد مربع (a+b)²' },
  { id: 'polynomial', label: 'ضرب پرانتزها (x+a)(x+b)' },
  { id: 'distributive', label: 'خاصیت توزیع‌پذیری a(b+c)' },
  { id: 'rectangle', label: 'مساحت مستطیل' },
  { id: 'diffSquares', label: 'تفاضل مربع‌ها a²−b²' },
  { id: 'fraction', label: 'کسر با شکل' },
  { id: 'sqrt', label: 'جذر و مربع' },
  { id: 'pythagoras', label: 'قضیه فیثاغورس' }
];

interface Params { a: number; b: number; n: number; num: number; den: number }
const DEFAULTS: Params = { a: 3, b: 2, n: 16, num: 2, den: 5 };

/** Geometry attributes are given both as SVG attributes and CSS properties so that they animate where supported. */
const geo = (x: number, y: number, w: number, h: number): CSSProperties => ({ x, y, width: w, height: h }) as CSSProperties;

export function MathGeometryLab() {
  const { persian } = useApp();
  const [demo, setDemo] = useState<DemoId>('identity');
  const [p, setP] = useState<Params>(DEFAULTS);
  const F = (v: number, digits = 2) => {
    if (!Number.isFinite(v)) return '—';
    const text = String(Number(v.toFixed(digits)));
    return persian ? toPersianDigits(text) : text;
  };
  const setParam = (patch: Partial<Params>) => setP((prev) => ({ ...prev, ...patch }));
  const reset = () => {
    setP({ ...DEFAULTS, ...(demo === 'fraction' ? { den: 5, num: 2 } : demo === 'sqrt' ? { n: 16 } : demo === 'pythagoras' ? { a: 3, b: 4 } : { a: 3, b: 2 }) });
  };

  const content = useMemo(() => {
    const a = p.a;
    const b = Math.min(p.b, p.a);
    switch (demo) {
      case 'identity': {
        const total = a + p.b;
        const S = Math.min(300 / total, 46);
        const x0 = 70;
        const y0 = 46;
        const w = total * S;
        return {
          viewBox: '0 0 480 400',
          title: 'مربع بزرگ به ضلع a + b به چهار ناحیه تقسیم می‌شود.',
          formula: '(a+b)^2 = a^2 + 2ab + b^2',
          lines: [
            `a = ${F(a)} ، b = ${F(p.b)}`,
            `(a + b)² = ${F(total * total)}`,
            `a² + 2ab + b² = ${F(a * a)} + ${F(2 * a * p.b)} + ${F(p.b * p.b)} = ${F(a * a + 2 * a * p.b + p.b * p.b)}`
          ],
          svg: (
            <svg viewBox="0 0 480 400" role="img" aria-label="مدل مساحتی اتحاد مربع">
              <rect x={x0} y={y0} width={a * S} height={a * S} fill="#6366f1" fillOpacity={0.8} style={geo(x0, y0, a * S, a * S)} rx={4} />
              <rect x={x0 + a * S} y={y0} width={p.b * S} height={a * S} fill="#14b8a6" fillOpacity={0.8} style={geo(x0 + a * S, y0, p.b * S, a * S)} rx={4} />
              <rect x={x0} y={y0 + a * S} width={a * S} height={p.b * S} fill="#f59e0b" fillOpacity={0.8} style={geo(x0, y0 + a * S, a * S, p.b * S)} rx={4} />
              <rect x={x0 + a * S} y={y0 + a * S} width={p.b * S} height={p.b * S} fill="#e11d48" fillOpacity={0.8} style={geo(x0 + a * S, y0 + a * S, p.b * S, p.b * S)} rx={4} />
              <text x={x0 + (a * S) / 2} y={y0 + (a * S) / 2 + 5} textAnchor="middle" className="mg-cell-label">a² = {F(a * a)}</text>
              <text x={x0 + a * S + (p.b * S) / 2} y={y0 + (a * S) / 2 + 5} textAnchor="middle" className="mg-cell-label">ab = {F(a * p.b)}</text>
              <text x={x0 + (a * S) / 2} y={y0 + a * S + (p.b * S) / 2 + 5} textAnchor="middle" className="mg-cell-label">ab = {F(a * p.b)}</text>
              <text x={x0 + a * S + (p.b * S) / 2} y={y0 + a * S + (p.b * S) / 2 + 5} textAnchor="middle" className="mg-cell-label">b² = {F(p.b * p.b)}</text>
              <text x={x0 + w / 2} y={y0 - 14} textAnchor="middle" className="mg-side-label">a + b = {F(total)}</text>
              <text x={x0 - 10} y={y0 + (a * S) / 2} textAnchor="end" className="mg-side-label">a = {F(a)}</text>
              <text x={x0 + a * S / 2} y={y0 + w + 22} textAnchor="middle" className="mg-side-label">a = {F(a)}</text>
              <text x={x0 + a * S + (p.b * S) / 2} y={y0 + w + 22} textAnchor="middle" className="mg-side-label">b = {F(p.b)}</text>
            </svg>
          )
        };
      }
      case 'distributive': {
        const S = Math.min(300 / (a + p.b), 46);
        const x0 = 80;
        const y0 = 60;
        return {
          viewBox: '0 0 480 360',
          title: 'مستطیل به ارتفاع a و طول b + c از دو مستطیل کنار هم ساخته می‌شود.',
          formula: 'a(b+c) = ab + ac',
          lines: [`a = ${F(a)} ، b = ${F(p.b)} ، c = ${F(a)}`, `a(b+c) = ${F(a)} × ${F(p.b + a)} = ${F(a * (p.b + a))}`, `ab + ac = ${F(a * p.b)} + ${F(a * a)} = ${F(a * p.b + a * a)}`],
          svg: (
            <svg viewBox="0 0 480 360" role="img" aria-label="مدل مساحتی خاصیت توزیع‌پذیری">
              <rect x={x0} y={y0} width={p.b * S} height={a * S} fill="#6366f1" fillOpacity={0.8} style={geo(x0, y0, p.b * S, a * S)} rx={4} />
              <rect x={x0 + p.b * S} y={y0} width={a * S} height={a * S} fill="#14b8a6" fillOpacity={0.8} style={geo(x0 + p.b * S, y0, a * S, a * S)} rx={4} />
              <text x={x0 + (p.b * S) / 2} y={y0 + (a * S) / 2 + 5} textAnchor="middle" className="mg-cell-label">ab = {F(a * p.b)}</text>
              <text x={x0 + p.b * S + (a * S) / 2} y={y0 + (a * S) / 2 + 5} textAnchor="middle" className="mg-cell-label">ac = {F(a * a)}</text>
              <text x={x0} y={y0 - 14} textAnchor="middle" className="mg-side-label">b = {F(p.b)}</text>
              <text x={x0 + p.b * S + (a * S) / 2} y={y0 - 14} textAnchor="middle" className="mg-side-label">c = {F(a)}</text>
              <text x={x0 - 12} y={y0 + (a * S) / 2} textAnchor="end" className="mg-side-label">a = {F(a)}</text>
              <text x={x0 + ((p.b + a) * S) / 2} y={y0 + a * S + 26} textAnchor="middle" className="mg-side-label">b + c = {F(p.b + a)}</text>
            </svg>
          )
        };
      }
      case 'rectangle': {
        const S = Math.min(320 / Math.max(a, 1), 220 / Math.max(p.b, 1), 48);
        return {
          viewBox: '0 0 480 340',
          title: 'با تغییر طول و عرض، مساحت و محیط زنده به‌روز می‌شوند.',
          formula: 'S = a \\times b \\;,\\quad P = 2(a+b)',
          lines: [`طول = ${F(a)} ، عرض = ${F(p.b)}`, `مساحت = ${F(a)} × ${F(p.b)} = ${F(a * p.b)}`, `محیط = ۲(${F(a)} + ${F(p.b)}) = ${F(2 * (a + p.b))}`],
          svg: (
            <svg viewBox="0 0 480 340" role="img" aria-label="مستطیل با ابعاد پویا">
              <rect x={90} y={70} width={a * S} height={p.b * S} fill="#6366f1" fillOpacity={0.75} style={geo(90, 70, a * S, p.b * S)} rx={4} />
              <text x={90 + (a * S) / 2} y={70 + (p.b * S) / 2 + 5} textAnchor="middle" className="mg-cell-label">S = {F(a * p.b)}</text>
              <text x={90 + (a * S) / 2} y={54} textAnchor="middle" className="mg-side-label">طول = {F(a)}</text>
              <text x={78} y={70 + (p.b * S) / 2} textAnchor="end" className="mg-side-label">عرض = {F(p.b)}</text>
              <text x={90 + (a * S) / 2} y={70 + p.b * S + 28} textAnchor="middle" className="mg-side-label">محیط = {F(2 * (a + p.b))}</text>
            </svg>
          )
        };
      }
      case 'diffSquares': {
        const S = Math.min(210 / (a + b), 40);
        const leftX = 60;
        const topY = 50;
        const rightX = 400;
        const rightY = 50 + (a - b) * S + b * S;
        return {
          viewBox: '0 0 700 340',
          title: 'مربع b² از گوشه مربع a² جدا و دو قطعه باقی‌مانده به مستطیلی به ابعاد (a−b) و (a+b) چیده می‌شوند.',
          formula: 'a^2 - b^2 = (a-b)(a+b)',
          lines: [`a = ${F(a)} ، b = ${F(b)}`, `a² − b² = ${F(a * a)} − ${F(b * b)} = ${F(a * a - b * b)}`, `(a − b)(a + b) = ${F(a - b)} × ${F(a + b)} = ${F((a - b) * (a + b))}`],
          svg: (
            <svg viewBox="0 0 700 340" role="img" aria-label="مدل مساحتی تفاضل مربع‌ها">
              <rect x={leftX} y={topY} width={a * S} height={(a - b) * S} fill="#6366f1" fillOpacity={0.8} style={geo(leftX, topY + b * S, a * S, (a - b) * S)} rx={4} />
              <rect x={leftX} y={topY + b * S} width={(a - b) * S} height={b * S} fill="#f59e0b" fillOpacity={0.8} style={geo(leftX + (a - b) * S, topY, (a - b) * S, b * S)} rx={4} />
              <rect x={leftX + a * S} y={topY} width={b * S} height={b * S} fill="#e11d48" fillOpacity={0.28} stroke="#e11d48" strokeDasharray="6 4" style={geo(leftX + a * S, topY, b * S, b * S)} />
              <text x={leftX + a * S + (b * S) / 2} y={topY + (b * S) / 2 + 5} textAnchor="middle" className="mg-cell-small">b²</text>
              <text x={leftX + (a * S) / 2} y={topY + b * S + ((a - b) * S) / 2 + 5} textAnchor="middle" className="mg-cell-label">a(a − b) = {F(a * (a - b))}</text>
              <text x={leftX} y={topY + a * S + 24} textAnchor="middle" className="mg-side-label">a = {F(a)}</text>
              <text x={leftX + (a - b) * S / 2} y={topY - 10} textAnchor="middle" className="mg-side-label">a − b</text>
              <text x={leftX + a * S + b * S + 24} y={topY + a * S / 2} textAnchor="middle" className="mg-side-label">→</text>
              <rect x={rightX} y={rightY} width={a * S} height={(a - b) * S} fill="#6366f1" fillOpacity={0.8} style={geo(rightX, rightY, a * S, (a - b) * S)} rx={4} />
              <rect x={rightX + a * S} y={rightY} width={b * S} height={(a - b) * S} fill="#f59e0b" fillOpacity={0.8} style={geo(rightX + a * S, rightY, b * S, (a - b) * S)} rx={4} />
              <text x={rightX + a * S + (b * S) / 2} y={rightY + ((a - b) * S) / 2 + 5} textAnchor="middle" className="mg-cell-small">b(a−b)</text>
              <text x={rightX + ((a + b) * S) / 2} y={rightY + (a - b) * S + 26} textAnchor="middle" className="mg-side-label">a + b = {F(a + b)}</text>
              <text x={rightX + (a * S) / 2} y={rightY - 10} textAnchor="middle" className="mg-side-label">a</text>
              <text x={rightX + a * S + (b * S) / 2} y={rightY - 10} textAnchor="middle" className="mg-side-label">b</text>
              <text x={rightX + ((a + b) * S) / 2} y={rightY + ((a - b) * S) / 2 + 5} textAnchor="middle" className="mg-cell-small">a − b = {F(a - b)}</text>
            </svg>
          )
        };
      }
      case 'fraction': {
        const den = Math.max(2, Math.min(12, Math.round(p.den)));
        const num = Math.max(0, Math.min(den, Math.round(p.num)));
        const x0 = 50;
        const y0 = 110;
        const W = 520;
        const H = 110;
        const part = W / den;
        return {
          viewBox: '0 0 620 320',
          title: 'نوار به چند قسمت مساوی تقسیم شده؛ بخش رنگی صورت کسر را نشان می‌دهد.',
          formula: `\\frac{${num}}{${den}}`,
          lines: [`صورت = ${F(num)} ، مخرج = ${F(den)}`, `مقدار اعشاری = ${F(num / den, 3)}`, `درصد = ${F((num / den) * 100, 1)}٪`],
          svg: (
            <svg viewBox="0 0 620 320" role="img" aria-label="نمایش کسر با نوار تقسیم‌شده">
              {Array.from({ length: den }, (_, i) => (
                <rect key={i} x={x0 + i * part} y={y0} width={part} height={H} fill={i < num ? '#6366f1' : '#e2e8f0'} fillOpacity={i < num ? 0.85 : 1} stroke="#1e293b" strokeWidth={1.6} style={geo(x0 + i * part, y0, part, H)} />
              ))}
              <text x={x0 + W / 2} y={y0 - 18} textAnchor="middle" className="mg-side-label">یک واحد کامل</text>
              <text x={x0 + W / 2} y={y0 + H + 36} textAnchor="middle" className="mg-side-label">{F(num)} قسمت از {F(den)} قسمت</text>
              <text x={x0 + (num * part) / 2} y={y0 + H / 2 + 8} textAnchor="middle" className="mg-cell-label">{num > 0 ? F(num) : ''}</text>
              <text x={x0 + ((num + den) * part) / 2} y={y0 + H / 2 + 8} textAnchor="middle" className="mg-cell-label">{num < den ? F(den - num) : ''}</text>
            </svg>
          )
        };
      }
      case 'sqrt': {
        const n = Math.max(1, Math.round(p.n));
        const side = Math.sqrt(n);
        const S = 200 / 10;
        const sidePx = side * S;
        const bx = 150;
        const by = 300;
        return {
          viewBox: '0 0 560 360',
          title: 'مربعی که مساحتش n است، ضلعش برابر √n می‌شود.',
          formula: `\\sqrt{${n}} \\times \\sqrt{${n}} = ${n}`,
          lines: [`مساحت مربع = ${F(n)}`, `طول ضلع = √${F(n)} ≈ ${F(side, 3)}`, `بررسی: ${F(side, 3)} × ${F(side, 3)} ≈ ${F(side * side, 2)}`],
          svg: (
            <svg viewBox="0 0 560 360" role="img" aria-label="مربع با مساحت n و ضلع رادیکال n">
              <rect x={bx} y={by - sidePx} width={sidePx} height={sidePx} fill="#14b8a6" fillOpacity={0.75} stroke="#0f766e" strokeWidth={2.4} style={geo(bx, by - sidePx, sidePx, sidePx)} rx={4} />
              <text x={bx + sidePx / 2} y={by - sidePx / 2 + 6} textAnchor="middle" className="mg-cell-label">مساحت = {F(n)}</text>
              <text x={bx + sidePx / 2} y={by + 28} textAnchor="middle" className="mg-side-label">ضلع = √{F(n)} ≈ {F(side, 3)}</text>
              <line x1={40} y1={by} x2={bx + sidePx + 40} y2={by} stroke="#64748b" strokeWidth={1.5} />
              <line x1={bx} y1={40} x2={bx} y2={by} stroke="#64748b" strokeWidth={1.5} />
              <text x={40} y={by - sidePx / 2} className="mg-axis-label">√{F(n)}</text>
            </svg>
          )
        };
      }
      case 'pythagoras': {
        const legA = a;
        const legB = Math.max(1, p.b);
        const c = Math.hypot(legA, legB);
        const minX = -legB;
        const maxX = legA + legB;
        const minY = -legA;
        const maxY = legB + legA;
        const S = Math.min(520 / (maxX - minX), 330 / (maxY - minY), 34);
        const pad = 14;
        const px = (x: number) => pad + (x - minX) * S;
        const py = (y: number) => pad + (maxY - y) * S;
        const O = { x: 0, y: 0 };
        const A = { x: legA, y: 0 };
        const B = { x: 0, y: legB };
        const nx = legB / c;
        const ny = legA / c;
        const C1 = { x: B.x + nx * c, y: B.y + ny * c };
        const C2 = { x: A.x + nx * c, y: A.y + ny * c };
        const pts = (arr: { x: number; y: number }[]) => arr.map((q) => `${px(q.x)},${py(q.y)}`).join(' ');
        const vbW = maxX - minX + pad * 2;
        const vbH = maxY - minY + pad * 2;
        const triCentroid = { x: (O.x + A.x + B.x) / 3, y: (O.y + A.y + B.y) / 3 };
        const sqA = { x: (O.x + A.x + A.x) / 3, y: (O.y + A.y + (-legA)) / 3 };
        const sqB = { x: (O.x + B.x + (-legB)) / 3, y: (O.y + B.y + B.y) / 3 };
        const sqC = { x: (A.x + B.x + C1.x + C2.x) / 4, y: (A.y + B.y + C1.y + C2.y) / 4 };
        return {
          viewBox: `0 0 ${vbW} ${vbH}`,
          title: 'روی هر ضلع مثلث قائم‌الزاویه مربعی ساخته شده؛ مساحت مربع بزرگ برابر جمع دو مربع کوچک است.',
          formula: 'a^2 + b^2 = c^2',
          lines: [`a = ${F(legA)} ، b = ${F(legB)}`, `a² + b² = ${F(legA * legA)} + ${F(legB * legB)} = ${F(legA * legA + legB * legB)}`, `c = √(a² + b²) ≈ ${F(c, 3)} و c² ≈ ${F(c * c, 2)}`],
          svg: (
            <svg viewBox={`0 0 ${vbW} ${vbH}`} role="img" aria-label="قضیه فیثاغورس با مربع‌های روی اضلاع">
              <polygon points={pts([O, A, { x: A.x, y: -legA }, { x: 0, y: -legA }])} fill="#6366f1" fillOpacity={0.6} stroke="#312e81" strokeWidth={1.6} style={{ transition: 'all .4s ease' }} />
              <polygon points={pts([O, B, { x: -legB, y: legB }, { x: -legB, y: 0 }])} fill="#f59e0b" fillOpacity={0.6} stroke="#92400e" strokeWidth={1.6} />
              <polygon points={pts([A, B, C1, C2])} fill="#14b8a6" fillOpacity={0.6} stroke="#0f766e" strokeWidth={1.6} />
              <polygon points={pts([O, A, B])} fill="#e11d48" fillOpacity={0.3} stroke="#9f1239" strokeWidth={2.2} />
              <text x={px(sqA.x)} y={py(sqA.y)} textAnchor="middle" className="mg-cell-label">a² = {F(legA * legA)}</text>
              <text x={px(sqB.x)} y={py(sqB.y)} textAnchor="middle" className="mg-cell-label">b² = {F(legB * legB)}</text>
              <text x={px(sqC.x)} y={py(sqC.y)} textAnchor="middle" className="mg-cell-label">c² = {F(c * c, 1)}</text>
              <text x={px(triCentroid.x)} y={py(triCentroid.y) + 4} textAnchor="middle" className="mg-cell-small" style={{ fill: '#881337' }}>c</text>
              <rect x={px(0)} y={py(0)} width={Math.min(14, S * 0.4)} height={Math.min(14, S * 0.4)} fill="none" stroke="#9f1239" strokeWidth={1.8} transform={`translate(${px(0)} ${py(0) - Math.min(14, S * 0.4)})`} />
            </svg>
          )
        };
      }
      default: {
        const pa = Math.max(1, Math.round(p.a));
        const pb = Math.max(1, Math.round(p.b));
        return {
          viewBox: '0 0 420 360',
          title: 'مستطیل به ابعاد (x + a) و (x + b) به چهار ناحیه تقسیم می‌شود.',
          formula: `(x+${pa})(x+${pb}) = x^2 + ${pa + pb}x + ${pa * pb}`,
          lines: [`x² + (a + b)x + ab با a = ${F(pa)} و b = ${F(pb)}`, `ضریب x: a + b = ${F(pa + pb)}`, `عدد ثابت: ab = ${F(pa * pb)}`],
          svg: <AreaModel p={1} a={pa} q={1} b={pb} />
        };
      }
    }
  }, [demo, p, persian]);

  const sliders = demo === 'fraction' ? (
    <>
      <label className="slider-row"><span className="slider-label">مخرج (تعداد قسمت‌ها)</span><input type="range" min={2} max={12} step={1} value={Math.round(p.den)} onChange={(e) => { const den = Number(e.target.value); setParam({ den, num: Math.min(p.num, den) }); }} /><output>{F(Math.round(p.den))}</output></label>
      <label className="slider-row"><span className="slider-label">صورت (قسمت‌های رنگی)</span><input type="range" min={0} max={Math.round(p.den)} step={1} value={Math.min(Math.round(p.num), Math.round(p.den))} onChange={(e) => setParam({ num: Number(e.target.value) })} /><output>{F(Math.round(p.num))}</output></label>
    </>
  ) : demo === 'sqrt' ? (
    <label className="slider-row"><span className="slider-label">عدد زیر رادیکال n (مساحت مربع)</span><input type="range" min={1} max={100} step={1} value={Math.round(p.n)} onChange={(e) => setParam({ n: Number(e.target.value) })} /><output>{F(Math.round(p.n))}</output></label>
  ) : demo === 'pythagoras' ? (
    <>
      <label className="slider-row"><span className="slider-label">ضلع قائم a</span><input type="range" min={1} max={8} step={1} value={p.a} onChange={(e) => setParam({ a: Number(e.target.value) })} /><output>{F(p.a)}</output></label>
      <label className="slider-row"><span className="slider-label">ضلع قائم b</span><input type="range" min={1} max={8} step={1} value={p.b} onChange={(e) => setParam({ b: Number(e.target.value) })} /><output>{F(p.b)}</output></label>
    </>
  ) : (
    <>
      <label className="slider-row"><span className="slider-label">{demo === 'identity' || demo === 'distributive' || demo === 'diffSquares' ? 'مقدار a' : demo === 'rectangle' ? 'طول a' : 'مقدار a (عدد ثابت)'}</span><input type="range" min={1} max={8} step={0.5} value={p.a} onChange={(e) => setParam({ a: Number(e.target.value) })} /><output>{F(p.a)}</output></label>
      <label className="slider-row"><span className="slider-label">{demo === 'identity' || demo === 'distributive' || demo === 'diffSquares' ? 'مقدار b' : demo === 'rectangle' ? 'عرض b' : 'مقدار b (عدد ثابت)'}</span><input type="range" min={0.5} max={demo === 'diffSquares' ? Math.max(0.5, p.a - 0.5) : 8} step={0.5} value={demo === 'diffSquares' ? Math.min(p.b, Math.max(0.5, p.a - 0.5)) : p.b} onChange={(e) => setParam({ b: Number(e.target.value) })} /><output>{F(demo === 'diffSquares' ? Math.min(p.b, Math.max(0.5, p.a - 0.5)) : p.b)}</output></label>
    </>
  );

  return (
    <div className="mg-lab">
      <section className="card">
        <div className="card-title-row">
          <h2><Shapes size={19} /> تبدیل ریاضی به شکل: مفهوم را انتخاب کن</h2>
          <span className="badge badge-ok">لغزنده‌ها و شکل زنده</span>
        </div>
        <div className="lab-chip-grid">
          {DEMOS.map((d) => (
            <button key={d.id} type="button" className={`shape-tab ${demo === d.id ? 'active' : ''}`} onClick={() => { setDemo(d.id); setP({ ...DEFAULTS, ...(d.id === 'fraction' ? { den: 5, num: 2 } : d.id === 'sqrt' ? { n: 16 } : d.id === 'pythagoras' ? { a: 3, b: 4 } : { a: 3, b: 2 }) }); }}>
              {d.label}
            </button>
          ))}
        </div>
      </section>

      <div className="mg-layout">
        <section className="card mg-canvas-card">
          <div className="mg-svg-wrap">{content.svg}</div>
          <p className="hint-text">{content.title}</p>
        </section>

        <aside className="mg-side">
          <section className="card">
            <div className="mg-side-head">
              <h3><Sparkles size={17} /> مقادیر را تغییر بده</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={reset}><RotateCcw size={15} /> بازنشانی</button>
            </div>
            {sliders}
          </section>
          <section className="card">
            <h3 className="mg-side-head">نمایش جبری و عددی</h3>
            <div className="formula-stage mg-formula"><MathText tex={content.formula} block /></div>
            <ul className="mg-lines">
              {content.lines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </section>
          <section className="card tips-card">
            <div className="card-title-row"><h2><Info size={17} /> نکته</h2></div>
            <p className="hint-text">شکل و عددها هم‌زمان تغییر می‌کنند؛ رابطه جبری همیشه با مدل هندسی برابر است. با «بازنشانی» به مقادیر اولیه برگرد.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
