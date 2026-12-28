import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  addMinutes, buildNumberPattern, clockAngles, clockText, flipCoins, fractionInfo, geoboardMeasure, hour12,
  hundredsHighlights, numberLineJumps, numberLineTicks, parseWheelOptions, rollDice, spinWheelSize,
  type CoinSide, type GridPoint, type PatternKind
} from '../../lib/classTools';
import { faDigits } from '../../lib/boardPages';

/** Format a number with Persian digits and at most `digits` decimals. */
function fmt(value: number, digits = 2): string {
  const rounded = Number(value.toFixed(digits));
  const text = String(rounded).replace('-', '−').replace('.', '٫');
  return faDigits(text);
}

const CLASS_TOOLS = [
  { id: 'fraction', label: 'کسر: نوار و دایره' },
  { id: 'numberline', label: 'محور اعداد و پرش' },
  { id: 'tables', label: 'جدول صدتایی و ضرب' },
  { id: 'chance', label: 'احتمال: تاس، سکه، گردونه' },
  { id: 'clock', label: 'ساعت' },
  { id: 'geoboard', label: 'تخته میخی' },
  { id: 'pattern', label: 'الگویابی' }
] as const;
type ClassToolId = typeof CLASS_TOOLS[number]['id'];

/** Classroom toolbox: interactive manipulatives inspired by Iranian primary and middle school math class boards. */
export function ClassTools() {
  const [toolId, setToolId] = useState<ClassToolId>('fraction');
  return (
    <div className="class-tools">
      <div className="card class-tool-picker">
        <div className="side-label">ابزار کلاس را انتخاب کن</div>
        <div className="lab-chip-grid">
          {CLASS_TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className={`lab-chip-grid-btn ${toolId === tool.id ? 'active' : ''}`}
              onClick={() => setToolId(tool.id)}
              aria-pressed={toolId === tool.id}
            >
              {tool.label}
            </button>
          ))}
        </div>
      </div>

      {toolId === 'fraction' && <FractionTool />}
      {toolId === 'numberline' && <NumberLineTool />}
      {toolId === 'tables' && <TablesTool />}
      {toolId === 'chance' && <ChanceTool />}
      {toolId === 'clock' && <ClockTool />}
      {toolId === 'geoboard' && <GeoboardTool />}
      {toolId === 'pattern' && <PatternTool />}
    </div>
  );
}

/* ----------------------------- Fraction ----------------------------- */

function FractionTool() {
  const [total, setTotal] = useState(4);
  const [colored, setColored] = useState<Set<number>>(() => new Set([0]));
  const [shape, setShape] = useState<'bar' | 'circle'>('bar');
  const info = fractionInfo(colored.size, total);
  const colors = ['#0d9488', '#4338ca', '#dc2626', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];

  const changeTotal = (value: number) => {
    const next = Math.max(1, Math.min(12, Math.round(value)));
    setTotal(next);
    setColored((prev) => new Set([...prev].filter((i) => i < next)));
  };
  const toggle = (index: number) => setColored((prev) => {
    const next = new Set(prev);
    if (next.has(index)) next.delete(index); else next.add(index);
    return next;
  });
  const setFirst = (count: number) => setColored(new Set(Array.from({ length: Math.max(0, Math.min(total, count)) }, (_, i) => i)));

  const slices = Array.from({ length: total }, (_, i) => i);
  const R = 86;
  return (
    <div className="card class-tool-card">
      <div className="class-tool-head">
        <h2>کسر با نوار و دایره</h2>
        <p>قسمت‌ها را لمس کن تا رنگی یا بی‌رنگ شوند و کسر، عدد اعشاری و درصد را هم‌زمان ببین.</p>
      </div>
      <div className="class-tool-controls">
        <div className="segmented segmented-sm" role="tablist" aria-label="شکل نمایش کسر">
          <button type="button" className={shape === 'bar' ? 'active' : ''} onClick={() => setShape('bar')}>نوار کسر</button>
          <button type="button" className={shape === 'circle' ? 'active' : ''} onClick={() => setShape('circle')}>دایره کسر</button>
        </div>
        <label className="field-label class-tool-inline">
          <span>تعداد قسمت‌های مساوی: {faDigits(total)}</span>
          <input type="range" min={1} max={12} value={total} onChange={(e) => changeTotal(Number(e.target.value))} aria-label="تعداد قسمت‌های مساوی" />
        </label>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFirst(0)}>هیچ‌کدام</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFirst(Math.floor(total / 2))}>نصف</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFirst(total)}>همه</button>
        </div>
      </div>

      <div className="fraction-stage">
        {shape === 'bar' ? (
          <div className="fraction-bar" dir="ltr" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} role="group" aria-label="نوار کسر">
            {slices.map((i) => {
              const on = colored.has(i);
              return (
                <button
                  key={i}
                  type="button"
                  className={`fraction-cell ${on ? 'on' : ''} ${i === 0 ? 'first' : ''} ${i === total - 1 ? 'last' : ''}`}
                  style={on ? { background: colors[i % colors.length] } : undefined}
                  onClick={() => toggle(i)}
                  aria-pressed={on}
                  aria-label={`قسمت ${faDigits(i + 1)} از ${faDigits(total)}`}
                />
              );
            })}
          </div>
        ) : (
          <svg viewBox="-100 -100 200 200" className="fraction-circle" role="group" aria-label="دایره کسر">
            {total === 1 ? (
              <circle
                r={R}
                className={`fraction-slice ${colored.has(0) ? 'on' : 'off'}`}
                style={colored.has(0) ? { fill: colors[0] } : undefined}
                onClick={() => toggle(0)}
                role="button"
                aria-label="قسمت ۱ از ۱"
              />
            ) : slices.map((i) => {
              const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / total;
              const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / total;
              const x0 = R * Math.cos(a0);
              const y0 = R * Math.sin(a0);
              const x1 = R * Math.cos(a1);
              const y1 = R * Math.sin(a1);
              const on = colored.has(i);
              const d = `M 0 0 L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
              return (
                <path
                  key={i}
                  d={d}
                  className={`fraction-slice ${on ? 'on' : 'off'}`}
                  style={on ? { fill: colors[i % colors.length] } : undefined}
                  onClick={() => toggle(i)}
                  role="button"
                  aria-label={`قسمت ${faDigits(i + 1)} از ${faDigits(total)}`}
                />
              );
            })}
          </svg>
        )}

        <div className="fraction-readout">
          <div className="frac-stack" aria-label={`${faDigits(info.part)} از ${faDigits(info.total)}`}>
            <span>{faDigits(info.part)}</span>
            <i />
            <span>{faDigits(info.total)}</span>
          </div>
          <div className="fraction-facts">
            <p><strong>{faDigits(info.part)}</strong> قسمت از <strong>{faDigits(info.total)}</strong> قسمت مساوی رنگی است.</p>
            {(info.simplified[0] !== info.part || info.simplified[1] !== info.total) && (
              <p>کسر ساده‌شده: <span dir="ltr" className="math-inline">{faDigits(info.simplified[0])}/{faDigits(info.simplified[1])}</span></p>
            )}
            <p>عدد اعشاری: <strong>{fmt(info.decimal, 3)}</strong> • درصد: <strong>{fmt(info.percent, 1)}٪</strong></p>
            <p className="hint-text">{info.isWhole ? 'همه قسمت‌ها رنگی است؛ یعنی یک واحد کامل یا ۱۰۰٪.' : info.part === 0 ? 'هنوز هیچ قسمتی رنگی نیست؛ کسر برابر صفر است.' : 'مخرج تعداد همه قسمت‌های مساوی و صورت تعداد قسمت‌های رنگی است.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Number line ----------------------------- */

function NumberLineTool() {
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(10);
  const [jump, setJump] = useState(2);
  const [count, setCount] = useState(5);

  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  const valid = hi > lo && jump > 0;
  const { ticks } = useMemo(() => numberLineTicks(lo, hi, 12), [lo, hi]);
  const landings = useMemo(() => (valid ? numberLineJumps(start, jump, count, hi) : [start]), [start, jump, count, hi, valid]);
  const W = 760;
  const PAD = 48;
  const AXIS_Y = 150;
  const span = hi - lo || 1;
  const xOf = (value: number) => PAD + ((value - lo) / span) * (W - PAD * 2);

  const numInput = (label: string, value: number, set: (n: number) => void, step = 1, min = -100, max = 100) => (
    <label className="field-label class-tool-num">
      <span>{label}</span>
      <input
        className="input"
        type="number"
        dir="ltr"
        value={value}
        step={step}
        min={min}
        max={max}
        onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) set(Math.max(min, Math.min(max, n))); }}
      />
    </label>
  );

  return (
    <div className="card class-tool-card">
      <div className="class-tool-head">
        <h2>محور اعداد و پرش</h2>
        <p>عدد شروع، عدد پایان، اندازه هر پرش و تعداد پرش‌ها را عوض کن؛ کمان‌ها و عددهای فرود هم‌زمان تغییر می‌کنند.</p>
      </div>
      <div className="class-tool-controls class-tool-grid">
        {numInput('از', start, setStart)}
        {numInput('تا', end, setEnd, 1, -1000, 1000)}
        {numInput('اندازه هر پرش', jump, setJump, 0.5, 0.1, 1000)}
        {numInput('تعداد پرش', count, setCount, 1, 1, 12)}
      </div>

      {!valid ? (
        <p className="info-banner compact"><span>عدد پایان باید از عدد شروع بزرگ‌تر باشد و اندازه پرش مثبت باشد.</span></p>
      ) : (
        <div className="numline-wrap">
          <svg viewBox={`0 0 ${W} 200`} className="numline-svg" role="img" aria-label="محور اعداد با پرش‌ها">
            <line x1={PAD - 18} y1={AXIS_Y} x2={W - PAD + 18} y2={AXIS_Y} stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
            <polygon points={`${W - PAD + 18},${AXIS_Y} ${W - PAD + 6},${AXIS_Y - 7} ${W - PAD + 6},${AXIS_Y + 7}`} fill="#1e293b" />
            {ticks.map((t) => (
              <g key={t}>
                <line x1={xOf(t)} y1={AXIS_Y - 9} x2={xOf(t)} y2={AXIS_Y + 9} stroke="#334155" strokeWidth="2" />
                <text x={xOf(t)} y={AXIS_Y + 30} textAnchor="middle" fontSize="17" fontWeight="700" fill="#334155">{fmt(t, 2)}</text>
              </g>
            ))}
            {landings.slice(1).map((to, i) => {
              const from = landings[i];
              const x0 = xOf(from);
              const x1 = xOf(to);
              const ctrlX = (x0 + x1) / 2;
              return (
                <g key={`${from}-${to}`}>
                  <path d={`M ${x0} ${AXIS_Y - 12} Q ${ctrlX} ${AXIS_Y - 112} ${x1} ${AXIS_Y - 12}`} fill="none" stroke="#4338ca" strokeWidth="2.6" strokeDasharray="7 5" />
                  <text x={ctrlX} y={AXIS_Y - 78} textAnchor="middle" fontSize="15" fontWeight="700" fill="#4338ca">+{fmt(Math.abs(jump), 2)}</text>
                  <circle cx={x1} cy={AXIS_Y} r="5.5" fill="#4338ca" />
                </g>
              );
            })}
            <circle cx={xOf(start)} cy={AXIS_Y} r="7" fill="#0d9488" />
          </svg>
          <p className="class-tool-summary">
            از <strong>{fmt(start, 2)}</strong> شروع می‌کنیم و هر بار <strong>{fmt(Math.abs(jump), 2)}</strong> تا {jump > 0 ? 'جلو' : 'عقب'} می‌رویم:
            {' '}
            <span dir="ltr" className="math-inline">{landings.map((v) => fmt(v, 2)).join(' ، ')}</span>
          </p>
          {landings.length - 1 < count && (
            <p className="hint-text">فقط {faDigits(landings.length - 1)} پرش تا عدد {fmt(hi, 2)} جا می‌شود؛ پرش‌های بعدی از محور بیرون می‌زنند.</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ----------------------------- Hundreds chart & multiplication table ----------------------------- */

function TablesTool() {
  const [mode, setMode] = useState<'hundred' | 'multiply'>('hundred');
  const [multiple, setMultiple] = useState(7);
  const [size, setSize] = useState(10);
  const [hideAnswers, setHideAnswers] = useState(true);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const highlights = useMemo(() => new Set(hundredsHighlights(multiple)), [multiple]);
  const highlighted = [...highlights];

  useEffect(() => { setRevealed(new Set()); }, [size, hideAnswers]);

  const cellKey = (r: number, c: number) => `${r}-${c}`;

  return (
    <div className="card class-tool-card">
      <div className="class-tool-head">
        <h2>جدول صدتایی و جدول ضرب</h2>
        <p>در جدول صدتایی مضرب‌های یک عدد را رنگ کن؛ در جدول ضرب جواب‌ها را پنهان کن و با لمس هر خانه آن را پیدا کن.</p>
      </div>
      <div className="class-tool-controls">
        <div className="segmented segmented-sm" role="tablist" aria-label="نوع جدول">
          <button type="button" className={mode === 'hundred' ? 'active' : ''} onClick={() => setMode('hundred')}>جدول صدتایی</button>
          <button type="button" className={mode === 'multiply' ? 'active' : ''} onClick={() => setMode('multiply')}>جدول ضرب</button>
        </div>
      </div>

      {mode === 'hundred' ? (
        <>
          <div className="class-tool-controls">
            <label className="field-label class-tool-inline">
              <span>رنگ‌کردن مضرب‌های:</span>
              <select className="input" value={multiple} onChange={(e) => setMultiple(Number(e.target.value))} aria-label="مضرب‌های چند رنگ شوند">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>مضرب‌های {faDigits(n)}</option>)}
              </select>
            </label>
          </div>
          <div className="hundred-grid" dir="ltr" role="grid" aria-label="جدول عددهای ۱ تا ۱۰۰">
            {Array.from({ length: 100 }, (_, i) => i + 1).map((n) => (
              <span key={n} className={`hundred-cell ${highlights.has(n) ? 'hl' : ''}`}>{faDigits(n)}</span>
            ))}
          </div>
          <p className="class-tool-summary">
            <strong>{faDigits(highlighted.length)}</strong> عدد از ۱ تا ۱۰۰ مضرب {faDigits(multiple)} است:
            {' '}
            <span dir="ltr" className="math-inline">{highlighted.slice(0, 12).map((n) => faDigits(n)).join(' ، ')}{highlighted.length > 12 ? ' …' : ''}</span>
          </p>
        </>
      ) : (
        <>
          <div className="class-tool-controls">
            <div className="segmented segmented-sm" role="group" aria-label="اندازه جدول ضرب">
              {[5, 10, 12].map((n) => (
                <button key={n} type="button" className={size === n ? 'active' : ''} onClick={() => setSize(n)}>تا {faDigits(n)}</button>
              ))}
            </div>
            <label className="switch-row compact">
              <input type="checkbox" checked={hideAnswers} onChange={(e) => setHideAnswers(e.target.checked)} />
              <span><strong>جواب‌ها پنهان باشند</strong><small>با لمس هر خانه جوابش پیدا می‌شود.</small></span>
            </label>
            {hideAnswers && revealed.size > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRevealed(new Set())}><RotateCcw size={14} /> پنهان کردن دوباره</button>
            )}
          </div>
          <div className="mult-table-wrap">
            <table className="mult-table" dir="ltr" aria-label="جدول ضرب">
              <thead>
                <tr>
                  <th className="corner">×</th>
                  {Array.from({ length: size }, (_, i) => i + 1).map((c) => <th key={c}>{faDigits(c)}</th>)}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: size }, (_, i) => i + 1).map((r) => (
                  <tr key={r}>
                    <th>{faDigits(r)}</th>
                    {Array.from({ length: size }, (_, j) => j + 1).map((c) => {
                      const key = cellKey(r, c);
                      const hidden = hideAnswers && !revealed.has(key);
                      return (
                        <td key={c}>
                          <button
                            type="button"
                            className={`mult-cell ${hidden ? 'hidden-answer' : 'shown'}`}
                            onClick={() => { if (hidden) setRevealed((prev) => new Set(prev).add(key)); }}
                            aria-label={hidden ? `خانه سطر ${faDigits(r)} و ستون ${faDigits(c)}؛ جواب پنهان است` : `${faDigits(r)} ضربدر ${faDigits(c)} مساوی ${faDigits(r * c)}`}
                            title={hidden ? 'برای دیدن جواب لمس کن' : `${faDigits(r)} × ${faDigits(c)} = ${faDigits(r * c)}`}
                          >
                            {hidden ? '؟' : faDigits(r * c)}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint-text">هر خانه جای عددهای {faDigits(1)} تا {faDigits(size)} ضربدر هم است؛ جمعِ سطرها و ستون‌ها همان جدول جمع است.</p>
        </>
      )}
    </div>
  );
}

/* ----------------------------- Chance ----------------------------- */

interface ChanceHistoryItem { label: string; key: string }

function ChanceTool() {
  const [kind, setKind] = useState<'dice' | 'coin' | 'wheel'>('dice');
  const [diceCount, setDiceCount] = useState(1);
  const [dice, setDice] = useState<number[] | null>(null);
  const [coinCount, setCoinCount] = useState(1);
  const [coins, setCoins] = useState<CoinSide[] | null>(null);
  const [wheelText, setWheelText] = useState('گزینه ۱\nگزینه ۲\nگزینه ۳\nگزینه ۴');
  const [wheelIndex, setWheelIndex] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [history, setHistory] = useState<ChanceHistoryItem[]>([]);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => { window.clearInterval(id); window.clearTimeout(id); });
    timersRef.current = [];
  };
  useEffect(() => () => clearTimers(), []);
  useEffect(() => { clearTimers(); setSpinning(false); }, [kind]);

  const pushHistory = (item: ChanceHistoryItem) => setHistory((prev) => [item, ...prev].slice(0, 12));

  const runRoll = () => {
    if (spinning) return;
    setSpinning(true);
    const final = rollDice(diceCount);
    const interval = window.setInterval(() => setDice(rollDice(diceCount).values), 70);
    const timeout = window.setTimeout(() => {
      window.clearInterval(interval);
      setDice(final.values);
      setSpinning(false);
      const label = diceCount === 1
        ? faDigits(final.values[0])
        : `${final.values.map((v) => faDigits(v)).join(' + ')} = ${faDigits(final.sum)}`;
      pushHistory({ label, key: diceCount === 1 ? faDigits(final.values[0]) : faDigits(final.sum) });
      timersRef.current = timersRef.current.filter((id) => id !== interval && id !== timeout);
    }, 650);
    timersRef.current.push(interval, timeout);
  };

  const runFlip = () => {
    if (spinning) return;
    setSpinning(true);
    const final = flipCoins(coinCount);
    const interval = window.setInterval(() => setCoins(flipCoins(coinCount)), 80);
    const timeout = window.setTimeout(() => {
      window.clearInterval(interval);
      setCoins(final);
      setSpinning(false);
      const label = final.join(' و ');
      pushHistory({ label, key: label });
      timersRef.current = timersRef.current.filter((id) => id !== interval && id !== timeout);
    }, 650);
    timersRef.current.push(interval, timeout);
  };

  const wheelOptions = useMemo(() => parseWheelOptions(wheelText), [wheelText]);

  const runSpin = () => {
    if (spinning) return;
    if (wheelOptions.length < 2) return;
    setSpinning(true);
    const finalIndex = spinWheelSize(wheelOptions);
    const interval = window.setInterval(() => {
      setWheelIndex(spinWheelSize(wheelOptions));
    }, 85);
    const timeout = window.setTimeout(() => {
      window.clearInterval(interval);
      setWheelIndex(finalIndex);
      setSpinning(false);
      const option = wheelOptions[finalIndex];
      pushHistory({ label: option, key: option });
      timersRef.current = timersRef.current.filter((id) => id !== interval && id !== timeout);
    }, 900);
    timersRef.current.push(interval, timeout);
  };

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    history.forEach((item) => map.set(item.key, (map.get(item.key) ?? 0) + 1));
    return [...map.entries()];
  }, [history]);

  const sliceColors = ['#0d9488', '#4338ca', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];
  const R = 92;
  const slices = wheelOptions.map((option, i) => {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / wheelOptions.length;
    const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / wheelOptions.length;
    const x0 = R * Math.cos(a0);
    const y0 = R * Math.sin(a0);
    const x1 = R * Math.cos(a1);
    const y1 = R * Math.sin(a1);
    const large = wheelOptions.length <= 2 ? 1 : 0;
    const mid = (a0 + a1) / 2;
    return {
      option, i,
      d: wheelOptions.length === 1
        ? 'M 0 0 m -92 0 a 92 92 0 1 0 184 0 a 92 92 0 1 0 -184 0'
        : `M 0 0 L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`,
      lx: 58 * Math.cos(mid), ly: 58 * Math.sin(mid)
    };
  });

  return (
    <div className="card class-tool-card">
      <div className="class-tool-head">
        <h2>احتمال: تاس، سکه و گردونه</h2>
        <p>آزمایش را چند بار تکرار کن و نتیجه‌ها را بشمار؛ با زیاد شدن تکرارها، فراوانی هر نتیجه به هم نزدیک می‌شود.</p>
      </div>
      <div className="class-tool-controls">
        <div className="segmented segmented-sm" role="tablist" aria-label="نوع آزمایش احتمال">
          <button type="button" className={kind === 'dice' ? 'active' : ''} onClick={() => setKind('dice')}>تاس</button>
          <button type="button" className={kind === 'coin' ? 'active' : ''} onClick={() => setKind('coin')}>سکه</button>
          <button type="button" className={kind === 'wheel' ? 'active' : ''} onClick={() => setKind('wheel')}>گردونه</button>
        </div>
      </div>

      {kind === 'dice' && (
        <div className="chance-stage">
          <div className="segmented segmented-sm" role="group" aria-label="تعداد تاس">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" className={diceCount === n ? 'active' : ''} onClick={() => { setDiceCount(n); setDice(null); }}>{faDigits(n)} تاس</button>
            ))}
          </div>
          <div className="dice-row" aria-live="polite">
            {(dice ?? Array.from({ length: diceCount }, () => null)).map((value, i) => (
              <span key={i} className={`die ${spinning ? 'rolling' : ''}`}>{value === null ? '؟' : faDigits(value)}</span>
            ))}
          </div>
          {dice && dice.length > 1 && (
            <p className="class-tool-summary">مجموع: <strong>{faDigits(dice.reduce((a, b) => a + b, 0))}</strong></p>
          )}
          <button type="button" className="btn btn-primary" onClick={runRoll} disabled={spinning}>{spinning ? 'در حال انداختن…' : 'انداختن تاس'}</button>
        </div>
      )}

      {kind === 'coin' && (
        <div className="chance-stage">
          <div className="segmented segmented-sm" role="group" aria-label="تعداد سکه">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" className={coinCount === n ? 'active' : ''} onClick={() => { setCoinCount(n); setCoins(null); }}>{faDigits(n)} سکه</button>
            ))}
          </div>
          <div className="dice-row" aria-live="polite">
            {(coins ?? Array.from({ length: coinCount }, () => null)).map((side, i) => (
              <span key={i} className={`coin ${spinning ? 'rolling' : ''}`}>{side ?? '؟'}</span>
            ))}
          </div>
          <p className="hint-text">هر سکه دو روی «شیر» و «خط» دارد؛ احتمال هر روی ۱/۲ است.</p>
          <button type="button" className="btn btn-primary" onClick={runFlip} disabled={spinning}>{spinning ? 'در حال انداختن…' : 'انداختن سکه'}</button>
        </div>
      )}

      {kind === 'wheel' && (
        <div className="chance-stage wheel-stage">
          <div className="wheel-side">
            <label className="field-label">
              <span>گزینه‌ها (هر خط یک گزینه، ۲ تا ۸ گزینه)</span>
              <textarea className="input textarea" rows={5} value={wheelText} onChange={(e) => { setWheelText(e.target.value); setWheelIndex(null); }} aria-label="گزینه‌های گردونه" />
            </label>
            {wheelOptions.length < 2 && <p className="error-text">دست‌کم دو گزینه بنویس تا گردونه بچرخد.</p>}
            <button type="button" className="btn btn-primary" onClick={runSpin} disabled={spinning || wheelOptions.length < 2}>{spinning ? 'در حال چرخیدن…' : 'چرخاندن گردونه'}</button>
            {wheelIndex !== null && wheelOptions[wheelIndex] && (
              <p className="class-tool-summary">گردونه روی <strong>{wheelOptions[wheelIndex]}</strong> ایستاد.</p>
            )}
          </div>
          <div className="wheel-wrap">
            <svg viewBox="-112 -112 224 232" className="wheel-svg" role="img" aria-label="گردونه شانس">
              <polygon points="0,-112 -10,-128 10,-128" fill="#1e293b" />
              {slices.map((slice) => (
                <g key={slice.i}>
                  <path
                    d={slice.d}
                    fill={sliceColors[slice.i % sliceColors.length]}
                    fillOpacity={wheelIndex === null ? 0.82 : wheelIndex === slice.i ? 1 : 0.32}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  {wheelOptions.length > 1 && wheelOptions.length <= 8 && (
                    <text x={slice.lx} y={slice.ly + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">{slice.option.slice(0, 8)}</text>
                  )}
                </g>
              ))}
              <circle r="15" fill="#ffffff" stroke="#1e293b" strokeWidth="3" />
            </svg>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="chance-history">
          <div className="side-label">نتیجه‌های اخیر ({faDigits(history.length)})</div>
          <div className="chance-chips">
            {history.map((item, i) => <span key={i} className="chance-chip">{item.label}</span>)}
          </div>
          <div className="side-label">شمارش تکرار</div>
          <div className="chance-chips">
            {counts.map(([key, value]) => <span key={key} className="badge badge-neutral">{key}: {faDigits(value)} بار</span>)}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHistory([])}>پاک کردن نتیجه‌ها</button>
        </div>
      )}
    </div>
  );
}

/* ----------------------------- Clock ----------------------------- */

function ClockTool() {
  const [hour, setHour] = useState(3);
  const [minute, setMinute] = useState(20);
  const angles = clockAngles(hour, minute);
  const h12 = hour12(hour);
  const R = 100;

  return (
    <div className="card class-tool-card">
      <div className="class-tool-head">
        <h2>ساعت</h2>
        <p>عقربه‌ها را با لغزنده‌ها جابه‌جا کن و ساعت را به دو شکل عقربه‌ای و دیجیتال بخوان.</p>
      </div>
      <div className="clock-stage">
        <svg viewBox="-120 -120 240 240" className="clock-svg" role="img" aria-label={`ساعت ${faDigits(h12)} و ${faDigits(minute)} دقیقه`}>
          <circle r={R + 8} fill="#ffffff" stroke="#1e293b" strokeWidth="4" />
          <circle r={R} fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            const x1 = (R - 4) * Math.sin(a);
            const y1 = -(R - 4) * Math.cos(a);
            const x2 = (R - 13) * Math.sin(a);
            const y2 = -(R - 13) * Math.cos(a);
            const lx = (R - 30) * Math.sin(a);
            const ly = -(R - 30) * Math.cos(a) + 6;
            return (
              <g key={i}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#334155" strokeWidth={i % 3 === 0 ? 4 : 2} strokeLinecap="round" />
                <text x={lx} y={ly} textAnchor="middle" fontSize="17" fontWeight="700" fill="#1e293b">{faDigits(i === 0 ? 12 : i)}</text>
              </g>
            );
          })}
          <line x1="0" y1="0" x2={0} y2={-52} stroke="#1e293b" strokeWidth="8" strokeLinecap="round" transform={`rotate(${angles.hour})`} />
          <line x1="0" y1="0" x2={0} y2={-78} stroke="#dc2626" strokeWidth="5" strokeLinecap="round" transform={`rotate(${angles.minute})`} />
          <circle r="7" fill="#1e293b" />
          <circle r="3" fill="#ffffff" />
        </svg>
        <div className="clock-side">
          <div className="clock-digital" dir="ltr">{faDigits(h12)}:{faDigits(String(minute).padStart(2, '0'))}</div>
          <p className="clock-reading">{clockText(hour, minute)}</p>
          <label className="field-label">
            <span>ساعت: {faDigits(h12)}</span>
            <input type="range" min={1} max={12} value={h12} onChange={(e) => setHour(Number(e.target.value))} aria-label="ساعت" />
          </label>
          <label className="field-label">
            <span>دقیقه: {faDigits(minute)}</span>
            <input type="range" min={0} max={59} value={minute} onChange={(e) => setMinute(Number(e.target.value))} aria-label="دقیقه" />
          </label>
          <div className="btn-row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const now = new Date(); setHour(hour12(now.getHours())); setMinute(now.getMinutes()); }}>ساعت الان</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const next = addMinutes(h12, minute, 15); setHour(next.hour); setMinute(next.minute); }}>یک ربع بعد</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const next = addMinutes(h12, minute, 30); setHour(next.hour); setMinute(next.minute); }}>نیم ساعت بعد</button>
          </div>
          <p className="hint-text">عقربه کوتاه ساعت و عقربه بلند دقیقه را نشان می‌دهد؛ هر ساعت ۳۰ درجه و هر دقیقه ۶ درجه است.</p>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Geoboard ----------------------------- */

function GeoboardTool() {
  const SIZE = 5;
  const PAD = 40;
  const SPAN = 360 - PAD * 2;
  const STEP = SPAN / (SIZE - 1);
  const [points, setPoints] = useState<GridPoint[]>([]);
  const [closed, setClosed] = useState(false);
  const measure = geoboardMeasure(points, closed);
  const sx = (x: number) => PAD + x * STEP;
  const sy = (y: number) => PAD + (SIZE - 1 - y) * STEP;

  const clickNail = (x: number, y: number) => {
    if (closed) { setPoints([{ x, y }]); setClosed(false); return; }
    if (points.length >= 3 && points[0].x === x && points[0].y === y) { setClosed(true); return; }
    if (points.some((p) => p.x === x && p.y === y)) return;
    setPoints((prev) => [...prev, { x, y }]);
  };
  const reset = () => { setPoints([]); setClosed(false); };

  const outline = points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ');
  return (
    <div className="card class-tool-card">
      <div className="class-tool-head">
        <h2>تخته میخی</h2>
        <p>روی میخ‌ها به ترتیب بزن تا شکل بسته شود؛ برای بستن، دوباره روی میخ اول بزن یا دکمه «بستن شکل» را فشار بده.</p>
      </div>
      <div className="geoboard-stage">
        <svg viewBox="0 0 360 360" className="geoboard-svg" role="group" aria-label="تخته میخی ۵ در ۵">
          <rect x="6" y="6" width="348" height="348" rx="18" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
          {Array.from({ length: SIZE }, (_, r) => (
            <line key={`h${r}`} x1={PAD} y1={PAD + r * STEP} x2={360 - PAD} y2={PAD + r * STEP} stroke="#e2e8f0" strokeWidth="1" />
          ))}
          {Array.from({ length: SIZE }, (_, c) => (
            <line key={`v${c}`} x1={PAD + c * STEP} y1={PAD} x2={PAD + c * STEP} y2={360 - PAD} stroke="#e2e8f0" strokeWidth="1" />
          ))}
          {closed && points.length >= 3 ? (
            <polygon points={outline} fill="#0d9488" fillOpacity="0.22" stroke="#0d9488" strokeWidth="4" strokeLinejoin="round" />
          ) : points.length >= 2 ? (
            <polyline points={outline} fill="none" stroke="#0d9488" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          ) : null}
          {Array.from({ length: SIZE }, (_, row) => Array.from({ length: SIZE }, (_, col) => {
            const x = col;
            const y = SIZE - 1 - row;
            const used = points.findIndex((p) => p.x === x && p.y === y);
            return (
              <g key={`${x}-${y}`} onClick={() => clickNail(x, y)} style={{ cursor: 'pointer' }} role="button" aria-label={`میخ ستون ${faDigits(x + 1)} و ردیف ${faDigits(y + 1)}`}>
                <circle cx={sx(x)} cy={sy(y)} r="15" fill="transparent" />
                <circle cx={sx(x)} cy={sy(y)} r={used >= 0 ? 8 : 5.5} fill={used >= 0 ? '#0d9488' : '#64748b'} />
                {used >= 0 && <text x={sx(x)} y={sy(y) + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">{faDigits(used + 1)}</text>}
              </g>
            );
          }))}
        </svg>
        <div className="geoboard-side">
          <div className="geoboard-stats">
            <div><span>رأس‌ها</span><strong>{faDigits(points.length)}</strong></div>
            <div><span>مساحت</span><strong>{measure.closed ? `${fmt(measure.area, 2)} واحد مربع` : '—'}</strong></div>
            <div><span>محیط</span><strong>{measure.closed || points.length > 1 ? `${fmt(measure.perimeter, 2)} واحد` : '—'}</strong></div>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setClosed(true)} disabled={points.length < 3 || closed}>بستن شکل</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={reset} disabled={!points.length}><RotateCcw size={14} /> پاک کردن</button>
          </div>
          <p className="hint-text">
            {closed
              ? 'شکل بسته شد. برای ساختن شکل تازه، روی هر میخ بزن.'
              : points.length === 0
                ? 'با زدن روی میخ‌ها، رأس‌های شکل را به ترتیب مشخص کن.'
                : 'رأس بعدی را بزن؛ هر وقت شکل کامل شد، آن را ببند.'}
          </p>
          {closed && (
            <p className="class-tool-summary">مساحت با فرمول مساحت چندضلعی از مختصات رأس‌ها حساب می‌شود؛ مساحت مربع ۲×۲ برابر ۴ واحد مربع است.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Pattern ----------------------------- */

function PatternTool() {
  const [kind, setKind] = useState<PatternKind>('arithmetic');
  const [first, setFirst] = useState(3);
  const [step, setStep] = useState(4);
  const [count, setCount] = useState(7);
  const [hidden, setHidden] = useState<Set<number>>(() => new Set());
  const [showRule, setShowRule] = useState(true);

  const pattern = useMemo(() => buildNumberPattern(kind, first, step, count), [kind, first, step, count]);

  useEffect(() => { setHidden(new Set()); }, [kind, first, step, count]);

  const toggle = (index: number) => setHidden((prev) => {
    const next = new Set(prev);
    if (next.has(index)) next.delete(index); else next.add(index);
    return next;
  });
  const hideLast = () => setHidden((prev) => {
    const next = new Set(prev);
    const startIndex = Math.max(0, pattern.terms.length - 2);
    for (let i = startIndex; i < pattern.terms.length; i++) next.add(i);
    return next;
  });

  return (
    <div className="card class-tool-card">
      <div className="class-tool-head">
        <h2>الگویابی عددی</h2>
        <p>شکل الگو را انتخاب کن؛ روی هر خانه بزن تا پنهان یا پیدا شود و رابطه الگو را کشف کن.</p>
      </div>
      <div className="class-tool-controls class-tool-grid">
        <div className="segmented segmented-sm" role="tablist" aria-label="نوع الگو">
          <button type="button" className={kind === 'arithmetic' ? 'active' : ''} onClick={() => { setKind('arithmetic'); if (step === 2 || step === 3) setStep(4); }}>جمعی (گام ثابت)</button>
          <button type="button" className={kind === 'geometric' ? 'active' : ''} onClick={() => { setKind('geometric'); setStep(2); }}>ضربی (نسبت ثابت)</button>
        </div>
        <label className="field-label class-tool-num">
          <span>عدد اول</span>
          <input className="input" type="number" dir="ltr" value={first} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) setFirst(Math.max(-50, Math.min(50, Math.round(n)))); }} />
        </label>
        <label className="field-label class-tool-num">
          <span>{kind === 'arithmetic' ? 'گام (منفی هم می‌شود)' : 'نسبت ضرب (مثلاً ۲، ۳ یا ‎-۲)'}</span>
          <input className="input" type="number" dir="ltr" value={step} step={1} min={-10} max={10} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) setStep(Math.max(-10, Math.min(10, Math.round(n)))); }} />
        </label>
        <label className="field-label class-tool-num">
          <span>تعداد عددها</span>
          <input className="input" type="number" dir="ltr" value={count} step={1} min={3} max={10} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) setCount(Math.max(3, Math.min(10, Math.round(n)))); }} />
        </label>
      </div>

      <div className="pattern-row">
        {pattern.terms.map((term, i) => {
          const isHidden = hidden.has(i);
          return (
            <button
              key={i}
              type="button"
              className={`pattern-card ${isHidden ? 'hidden-card' : ''} ${i === 0 ? 'first-card' : ''}`}
              onClick={() => toggle(i)}
              aria-pressed={isHidden}
              aria-label={isHidden ? `خانه ${faDigits(i + 1)} پنهان است؛ برای نمایش بزن` : `عدد ${fmt(term, 0)}؛ برای پنهان کردن بزن`}
            >
              {isHidden ? '؟' : fmt(term, 0)}
            </button>
          );
        })}
        <span className="pattern-more">…</span>
      </div>

      <div className="class-tool-controls">
        <div className="btn-row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={hideLast}>پنهان کردن دو عدد آخر</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHidden(new Set())}>نمایش همه</button>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setShowRule((v) => !v)}>{showRule ? 'پنهان کردن رابطه' : 'دیدن رابطه'}</button>
        </div>
        {showRule && <p className="class-tool-summary">رابطه الگو: <strong>{pattern.rule}</strong></p>}
      </div>
    </div>
  );
}
