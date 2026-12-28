import { toPersianDigits } from '../../lib/digits';
import { useApp } from '../../context';

interface AreaModelProps {
  p: number;
  a: number;
  q: number;
  b: number;
}

function coefText(coef: number, variable: string, power: number, persian: boolean): string {
  const abs = Math.abs(coef);
  const rounded = Math.abs(abs - Math.round(abs)) < 1e-9 ? Math.round(abs) : Number(abs.toFixed(2));
  const num = persian ? toPersianDigits(String(rounded)) : String(rounded);
  const sign = coef < 0 ? '−' : '';
  const coefPart = Math.abs(rounded - 1) < 1e-9 && power > 0 ? '' : num;
  if (power === 0) return `${sign}${num}`;
  if (power === 1) return `${sign}${coefPart}${variable}`;
  return `${sign}${coefPart}${variable}²`;
}

/**
 * Rectangle area model for (p·x + a)(q·x + b).
 * The rectangle has width p·x + a and height q·x + b and is divided into four regions.
 */
export function AreaModel({ p, a, q, b }: AreaModelProps) {
  const { persian } = useApp();
  const xLen = 78;
  const u = 24;
  const padL = 54;
  const padT = 46;
  const padR = 16;
  const padB = 16;
  const wX = Math.abs(p) * xLen;
  const wU = Math.abs(a) * u;
  const hX = Math.abs(q) * xLen;
  const hU = Math.abs(b) * u;
  const width = wX + wU;
  const height = hX + hU;
  const vbW = padL + width + padR;
  const vbH = padT + height + padB;

  const F = (v: number) => (persian ? toPersianDigits(String(Number(v.toFixed(2)))) : String(Number(v.toFixed(2))));
  const cells = [
    { x: 0, y: 0, w: wX, h: hX, cls: 'am-x2', label: coefText(p * q, 'x', 2, persian) },
    { x: wX, y: 0, w: wU, h: hX, cls: 'am-a', label: coefText(a * q, 'x', 1, persian) },
    { x: 0, y: hX, w: wX, h: hU, cls: 'am-b', label: coefText(p * b, 'x', 1, persian) },
    { x: wX, y: hX, w: wU, h: hU, cls: 'am-ab', label: coefText(a * b, 'x', 0, persian) }
  ];

  const sideTop = `${Math.abs(p) < 1e-9 ? '' : `${p === 1 ? '' : toPersianDigitsOrEn(p, persian)}x`}${a !== 0 ? `${p !== 0 ? ' + ' : ''}${toPersianDigitsOrEn(Math.abs(a), persian)}` : ''}`;
  const sideRight = `${Math.abs(q) < 1e-9 ? '' : `${q === 1 ? '' : toPersianDigitsOrEn(q, persian)}x`}${b !== 0 ? `${q !== 0 ? ' + ' : ''}${toPersianDigitsOrEn(Math.abs(b), persian)}` : ''}`;

  return (
    <svg viewBox={`0 0 ${vbW} ${vbH}`} className="area-model-svg" role="img" aria-label="مدل مساحتی ضرب دو جمله">
      <text x={padL + width / 2} y={22} textAnchor="middle" className="am-side-label">{sideTop}</text>
      <text x={16} y={padT + height / 2} textAnchor="middle" className="am-side-label" transform={`rotate(-90 16 ${padT + height / 2})`}>{sideRight}</text>
      <g transform={`translate(${padL} ${padT})`}>
        {cells.map((c, i) => (
          <g key={i}>
            {c.w > 0.5 && c.h > 0.5 && (
              <>
                <rect x={c.x} y={c.y} width={c.w} height={c.h} className={`am-cell ${c.cls}`} />
                <g transform={`translate(${c.x + c.w / 2} ${c.y + c.h / 2})`} className="area-anim">
                  <text y={5} textAnchor="middle" className="am-cell-label" style={{ direction: 'ltr' }}>{c.label}</text>
                </g>
              </>
            )}
          </g>
        ))}
        <rect x={0} y={0} width={width} height={height} fill="none" stroke="#1e293b" strokeWidth={2.4} rx={4} />
        {wU > 1 && <line x1={wX} y1={0} x2={wX} y2={height} stroke="#1e293b" strokeWidth={1.6} strokeDasharray="5 4" />}
        {hU > 1 && <line x1={0} y1={hX} x2={width} y2={hX} stroke="#1e293b" strokeWidth={1.6} strokeDasharray="5 4" />}
      </g>
      <text x={vbW - padR} y={vbH - 2} textAnchor="end" className="am-foot">
        {persian
          ? `برای نمونه با x = ۲: مساحت = ${F((p * 2 + a) * (q * 2 + b))}`
          : `For example, x = 2: area = ${F((p * 2 + a) * (q * 2 + b))}`}
      </text>
    </svg>
  );
}

function toPersianDigitsOrEn(v: number, persian: boolean): string {
  const text = String(Number(v.toFixed(2)));
  return persian ? toPersianDigits(text) : text;
}
