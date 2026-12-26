import type { ReactNode } from 'react';
import type { SolidKind } from '../../types';

interface NetProps {
  solid: SolidKind;
  size: number;
  height: number;
  depth: number;
  color: string;
}

interface Bounds { minX: number; minY: number; maxX: number; maxY: number }

const PAD = 0.7;

/** SVG net (unfolded surface) for each solid. Sphere has no developable net and gets a note instead. */
export function NetDiagram({ solid, size, height, depth, color }: NetProps) {
  if (solid === 'sphere') {
    return (
      <div className="net-sphere-note">
        <div className="net-sphere-icon">◯</div>
        <strong>کره گسترده (تخت‌شده) ندارد</strong>
        <span>سطح کره را نمی‌توان بدون کشیدگی یا پارگی روی یک صفحه تخت باز کرد. به همین دلیل برای کره «گسترده» رسم نمی‌شود؛ اما می‌توانی حجم و مساحت سطح آن را در کنار تخته ببینی.</span>
      </div>
    );
  }

  const shapes: ReactNode[] = [];
  const labels: ReactNode[] = [];
  let bounds: Bounds = { minX: 0, minY: 0, maxX: 1, maxY: 1 };
  const setBounds = (b: Bounds) => { bounds = b; };
  const label = (x: number, y: number, text: string, fs: number, key: string) => (
    <text key={key} x={x} y={y} fontSize={fs} textAnchor="middle" className="net-label">{text}</text>
  );

  if (solid === 'cube' || solid === 'cuboid') {
    const w = size;
    const h = solid === 'cube' ? size : height;
    const d = solid === 'cube' ? size : depth;
    const totalW = 4 * w;
    const totalH = h + 2 * d;
    setBounds({ minX: 0, minY: 0, maxX: totalW, maxY: totalH });
    for (let i = 0; i < 4; i++) {
      shapes.push(<rect key={`side-${i}`} x={i * w} y={d} width={w} height={h} rx={w * 0.03} />);
      labels.push(label(i * w + w / 2, d + h / 2 + h * 0.05, i === 0 ? 'وجه جانبی' : '', Math.min(w, h) * 0.16, `sl-${i}`));
    }
    shapes.push(<rect key="top" x={w} y={0} width={w} height={d} rx={w * 0.03} />);
    shapes.push(<rect key="bottom" x={w} y={d + h} width={w} height={d} rx={w * 0.03} />);
    const fs = Math.min(w, Math.min(h, d) * 1.3) * 0.16;
    labels.push(label(w * 1.5, d / 2 + fs * 0.35, 'قاعده بالا', fs, 'top-l'));
    labels.push(label(w * 1.5, d + h + d / 2 + fs * 0.35, 'قاعده پایین', fs, 'bot-l'));
    labels.push(label(w * 0.5 + w * 0.5, d + h * 0.75, `ارتفاع = ${Number(h.toFixed(2))}`, Math.min(w, h) * 0.14, 'h-l'));
  } else if (solid === 'prism') {
    const s = size;
    const h = height;
    const th = (Math.sqrt(3) / 2) * s;
    setBounds({ minX: 0, minY: 0, maxX: 3 * s, maxY: h + 2 * th });
    for (let i = 0; i < 3; i++) {
      shapes.push(<rect key={`side-${i}`} x={i * s} y={th} width={s} height={h} rx={s * 0.03} />);
    }
    shapes.push(<polygon key="top-tri" points={`0,${th} ${s},${th} ${s / 2},0`} />);
    shapes.push(<polygon key="bottom-tri" points={`${s},${th + h} ${2 * s},${th + h} ${1.5 * s},${th + h + th}`} />);
    labels.push(label(s * 1.5, th + h / 2, 'سه وجه جانبی مستطیلی', s * 0.17, 'prism-l1'));
    labels.push(label(s * 0.5, th * 0.66, 'قاعده', s * 0.18, 'prism-l2'));
    labels.push(label(s * 1.5, th + h + th * 0.66, 'قاعده', s * 0.18, 'prism-l3'));
  } else if (solid === 'cylinder') {
    const r = size;
    const h = height;
    const rw = 2 * Math.PI * r;
    setBounds({ minX: 0, minY: 0, maxX: rw, maxY: h + 4 * r });
    shapes.push(<rect key="rect" x={0} y={2 * r} width={rw} height={h} rx={r * 0.04} />);
    shapes.push(<circle key="top-c" cx={rw / 2} cy={r} r={r} />);
    shapes.push(<circle key="bottom-c" cx={rw / 2} cy={2 * r + h + r} r={r} />);
    const fs = Math.min(r * 0.55, rw * 0.08);
    labels.push(label(rw / 2, r + fs * 0.35, 'قاعده', fs, 'cyl-t'));
    labels.push(label(rw / 2, 2 * r + h / 2 + fs * 0.35, 'طول محیط دایره = ۲πr', fs, 'cyl-r'));
    labels.push(label(rw / 2, 2 * r + h + r + fs * 0.35, 'قاعده', fs, 'cyl-b'));
  } else if (solid === 'cone') {
    const r = size;
    const h = height;
    const l = Math.hypot(r, h);
    const theta = Math.min(2 * Math.PI * 0.96, (2 * Math.PI * r) / l);
    const half = theta / 2;
    const start = Math.PI / 2 - half;
    const end = Math.PI / 2 + half;
    const steps = 48;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = start + ((end - start) * i) / steps;
      pts.push({ x: l * Math.cos(a), y: l * Math.sin(a) });
    }
    const minX = Math.min(-r, ...pts.map((p) => p.x));
    const maxX = Math.max(r, ...pts.map((p) => p.x));
    const maxY = l + 2 * r;
    setBounds({ minX, minY: 0, maxX, maxY });
    const largeArc = theta > Math.PI ? 1 : 0;
    const arcD = `M 0 0 L ${pts[0].x.toFixed(3)} ${pts[0].y.toFixed(3)} A ${l.toFixed(3)} ${l.toFixed(3)} 0 ${largeArc} 1 ${pts[pts.length - 1].x.toFixed(3)} ${pts[pts.length - 1].y.toFixed(3)} Z`;
    shapes.push(<path key="sector" d={arcD} />);
    shapes.push(<circle key="base" cx={0} cy={l + r} r={r} />);
    const fs = Math.min(r * 0.55, l * 0.09);
    labels.push(label(0, l * 0.55, 'سطح جانبی (بخش دایره)', l * 0.07, 'cone-l1'));
    labels.push(label(0, l + r + fs * 0.35, 'قاعده', fs, 'cone-l2'));
  } else if (solid === 'pyramid') {
    const s = size;
    const h = height;
    const l = Math.hypot(s / 2, h);
    setBounds({ minX: -s / 2 - l, minY: -s / 2 - l, maxX: s / 2 + l, maxY: s / 2 + l });
    shapes.push(<rect key="base" x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.03} />);
    shapes.push(<polygon key="top" points={`${-s / 2},${-s / 2} ${s / 2},${-s / 2} 0,${-s / 2 - l}`} />);
    shapes.push(<polygon key="bottom" points={`${-s / 2},${s / 2} ${s / 2},${s / 2} 0,${s / 2 + l}`} />);
    shapes.push(<polygon key="left" points={`${-s / 2},${-s / 2} ${-s / 2},${s / 2} ${-s / 2 - l},0`} />);
    shapes.push(<polygon key="right" points={`${s / 2},${-s / 2} ${s / 2},${s / 2} ${s / 2 + l},0`} />);
    const fs = s * 0.19;
    labels.push(label(0, fs * 0.35, 'قاعده', fs, 'pyr-base'));
    labels.push(label(0, -s / 2 - l * 0.55, 'وجه جانبی', s * 0.17, 'pyr-l1'));
    labels.push(label(0, s / 2 + l * 0.55, 'وجه جانبی', s * 0.17, 'pyr-l2'));
  }

  const pad = Math.max(PAD, (bounds.maxX - bounds.minX) * 0.04);
  const vbX = bounds.minX - pad;
  const vbY = bounds.minY - pad;
  const vbW = bounds.maxX - bounds.minX + 2 * pad;
  const vbH = bounds.maxY - bounds.minY + 2 * pad;
  const stroke = Math.max(vbW, vbH) * 0.0035;

  return (
    <svg viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`} className="net-svg" role="img" aria-label="گسترده شکل سه‌بعدی">
      <g fill={color} fillOpacity={0.38} stroke="#1e293b" strokeWidth={stroke} strokeLinejoin="round">
        {shapes}
      </g>
      <g>{labels}</g>
    </svg>
  );
}
