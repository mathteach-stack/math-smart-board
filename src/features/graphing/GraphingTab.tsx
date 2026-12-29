import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Plus, Trash2, Eye, EyeOff, ZoomIn, ZoomOut, RotateCcw, Play, Pause, LineChart as LineChartIcon,
  SlidersHorizontal, Activity, Info, AlertCircle, Move
} from 'lucide-react';
import { useApp } from '../../context';
import type { GraphFunction, GraphState } from '../../types';
import type { GraphView } from '../../lib/graphing';
import {
  GRAPH_MARGIN, analyzeFunction, buildFunctionPath, buildInequalityArea, compileFunction, createMapper,
  findIntersections, niceTicks, parseInequality, tickLabel, type CompiledFunction, type InequalityInfo
} from '../../lib/graphing';
import { variablesInNode } from '../../lib/algebra';
import { mathErrorMessage, parseMath } from '../../lib/coreMath';
import { uid } from '../../lib/defaults';
import { NumberSlider } from '../../components/NumberSlider';

const W = 820;
const H = 540;
const DEFAULT_VIEW: GraphView = { xMin: -8, xMax: 8, yMin: -6, yMax: 10 };
const ALLOWED_VARS = new Set(['x', 'a', 'b', 'c']);
const GRAPH_COLORS = ['var(--graph-1)', 'var(--graph-2)', 'var(--graph-3)', 'var(--graph-4)'];
const FUNCTION_PRESETS = ['x^2', '2x + 1', 'a*x^2 + b*x + c', 'sin(x)', 'sqrt(x)', '1/x', 'x^3 - 3x', '|x|'];

function clampRange(view: GraphView): GraphView {
  const xRange = view.xMax - view.xMin;
  const yRange = view.yMax - view.yMin;
  if (xRange < 0.2 || xRange > 160 || yRange < 0.2 || yRange > 160) return view;
  return view;
}

interface CompiledEntry {
  item: GraphFunction;
  fn: CompiledFunction | null;
  error: string | null;
}

interface GraphingTabProps {
  /** Hide the page heading when the graph tab is shown inside the lesson workspace. */
  embedded?: boolean;
}

export function GraphingTab({ embedded = false }: GraphingTabProps = {}) {
  const { state, update, notify, persian } = useApp();
  const graph = state.graph;
  const graphRef = useRef(graph);
  graphRef.current = graph;
  const svgRef = useRef<SVGSVGElement>(null);
  const panRef = useRef<{ sx: number; sy: number; view: GraphView } | null>(null);
  const [panning, setPanning] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [selectedFunctionId, setSelectedFunctionId] = useState<string | null>(graph.functions[0]?.id ?? null);

  const F = (v: number, digits = 2) => {
    if (!Number.isFinite(v)) return '—';
    const text = Number(v.toFixed(digits));
    return (persian ? text.toLocaleString('fa-IR', { maximumFractionDigits: digits, useGrouping: false }) : text.toLocaleString('en-US', { maximumFractionDigits: digits, useGrouping: false })).replace(/[\u200e\u200f]/g, '');
  };

  const setGraph = (patch: Partial<GraphState>) => update({ graph: { ...graphRef.current, ...patch } });

  const compiled = useMemo<CompiledEntry[]>(() => graph.functions.map((item) => {
    const text = item.expr.trim();
    if (!text) return { item, fn: null, error: 'عبارت تابع خالی است.' };
    try {
      const node = parseMath(text);
      const bad = variablesInNode(node).filter((v) => !ALLOWED_VARS.has(v));
      if (bad.length) return { item, fn: null, error: `نمادهای ${bad.join('، ')} پشتیبانی نمی‌شوند؛ فقط x و ضریب‌های a، b، c مجازند.` };
      return { item, fn: compileFunction(text, graph.sliders), error: null };
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      return { item, fn: null, error: /[\u0600-\u06FF]/.test(msg) ? msg : mathErrorMessage(error) };
    }
  }), [graph.functions, graph.sliders]);

  const mapper = useMemo(() => createMapper(graph.view, W, H, GRAPH_MARGIN), [graph.view]);
  const xTicks = useMemo(() => niceTicks(graph.view.xMin, graph.view.xMax, 10), [graph.view]);
  const yTicks = useMemo(() => niceTicks(graph.view.yMin, graph.view.yMax, 8), [graph.view]);

  const paths = useMemo(() => compiled.map(({ item, fn }) => {
    if (!fn || item.visible === false) return null;
    if (!Number.isFinite(fn.evaluate(0)) && !Number.isFinite(fn.evaluate(0.001)) && !Number.isFinite(fn.evaluate(-0.001))) {
      // Some functions are undefined at 0 (e.g. 1/x); they can still be plotted elsewhere.
    }
    return buildFunctionPath(fn.evaluate, graph.view, mapper);
  }), [compiled, graph.view, mapper]);

  const features = useMemo(() => compiled.map(({ item, fn }) => fn && item.visible !== false ? analyzeFunction(fn.evaluate, graph.view) : null), [compiled, graph.view]);

  const intersections = useMemo(() => {
    const visible = compiled.filter(({ item, fn }) => fn && item.visible !== false) as (CompiledEntry & { fn: CompiledFunction })[];
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < visible.length; i++) {
      for (let j = i + 1; j < visible.length; j++) {
        const found = findIntersections(visible[i].fn.evaluate, visible[j].fn.evaluate, graph.view);
        for (const p of found) {
          if (!points.some((q) => Math.abs(q.x - p.x) < 1e-4 && Math.abs(q.y - p.y) < 1e-4)) points.push(p);
        }
      }
    }
    return points.sort((a, b) => a.x - b.x);
  }, [compiled, graph.view]);

  const inequality = useMemo<{ info: InequalityInfo | null; error: string | null; area: string }>(() => {
    if (!graph.inequality.enabled) return { info: null, error: null, area: '' };
    try {
      const text = graph.inequality.text.trim();
      if (!text) return { info: null, error: 'نامساوی را وارد کنید؛ مثلاً y >= x^2 - 2.', area: '' };
      const rhs = text.match(/^y\s*(?:<=|>=|<|>)\s*(.+)$/i)?.[1] ?? '';
      const bad = variablesInNode(parseMath(rhs)).filter((v) => !ALLOWED_VARS.has(v));
      if (bad.length) return { info: null, error: `نمادهای ${bad.join('، ')} در نامساوی پشتیبانی نمی‌شوند.`, area: '' };
      const info = parseInequality(text, graph.sliders);
      return { info, error: null, area: buildInequalityArea(info, graph.view, mapper) };
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      return { info: null, error: /[\u0600-\u06FF]/.test(msg) ? msg : mathErrorMessage(error), area: '' };
    }
  }, [graph.inequality, graph.sliders, graph.view, mapper]);

  const inequalityBoundary = useMemo(() => {
    if (!inequality.info) return '';
    return buildFunctionPath(inequality.info.fn, graph.view, mapper).d;
  }, [inequality.info, graph.view, mapper]);

  // One smooth animation of coefficient a: start -> 3 -> -3 -> start.
  useEffect(() => {
    if (!animating) return;
    let raf = 0;
    const start = performance.now();
    const startA = graphRef.current.sliders.a;
    const ease = (t: number) => t * t * (3 - 2 * t);
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      let a: number;
      if (t < 1.5) a = startA + (3 - startA) * ease(Math.min(1, t / 1.5));
      else if (t < 4.5) a = 3 + (-3 - 3) * ease((t - 1.5) / 3);
      else if (t < 5.6) a = -3 + (startA + 3) * ease((t - 4.5) / 1.1);
      else {
        setGraph({ sliders: { ...graphRef.current.sliders, a: startA } });
        setAnimating(false);
        return;
      }
      const rounded = Math.round(a * 10) / 10;
      if (rounded !== graphRef.current.sliders.a) setGraph({ sliders: { ...graphRef.current.sliders, a: rounded } });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animating]);

  const updateFunction = (id: string, patch: Partial<GraphFunction>) => {
    setGraph({ functions: graphRef.current.functions.map((fn) => (fn.id === id ? { ...fn, ...patch } : fn)) });
  };

  const addFunction = () => {
    if (graphRef.current.functions.length >= 4) { notify('حداکثر چهار تابع را می‌توان هم‌زمان رسم کرد.', 'info'); return; }
    const used = new Set(graphRef.current.functions.map((f) => f.color));
    let color = 0;
    while (used.has(color) && color < 3) color++;
    const item: GraphFunction = { id: uid('fn'), expr: 'x^3 - 3x', color: color % 4, visible: true };
    setGraph({ functions: [...graphRef.current.functions, item] });
    setSelectedFunctionId(item.id);
  };

  const removeFunction = (id: string) => {
    if (graphRef.current.functions.length <= 1) { notify('دست‌کم یک تابع باید در نمودار بماند؛ می‌توانی عبارت آن را تغییر دهی.', 'info'); return; }
    const next = graphRef.current.functions.filter((f) => f.id !== id);
    setGraph({ functions: next });
    if (selectedFunctionId === id) setSelectedFunctionId(next[0]?.id ?? null);
  };

  const setSlider = (key: 'a' | 'b' | 'c', value: number) => {
    setAnimating(false);
    setGraph({ sliders: { ...graphRef.current.sliders, [key]: value } });
  };

  const resetSliders = () => {
    setAnimating(false);
    setGraph({ sliders: { a: 1, b: 0, c: 0 } });
  };

  const zoomAt = useCallback((factor: number, worldPt?: { x: number; y: number }) => {
    const current = graphRef.current.view;
    const cx = worldPt?.x ?? (current.xMin + current.xMax) / 2;
    const cy = worldPt?.y ?? (current.yMin + current.yMax) / 2;
    const next = clampRange({
      xMin: cx - (cx - current.xMin) * factor,
      xMax: cx + (current.xMax - cx) * factor,
      yMin: cy - (cy - current.yMin) * factor,
      yMax: cy + (current.yMax - cy) * factor
    });
    setGraph({ view: next });
  }, []);

  const resetView = () => setGraph({ view: { ...DEFAULT_VIEW } });

  const onWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const py = ((e.clientY - rect.top) / rect.height) * H;
    const world = mapper.toWorld(px, py);
    zoomAt(e.deltaY > 0 ? 1.12 : 0.89, world);
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    panRef.current = { sx: e.clientX, sy: e.clientY, view: graphRef.current.view };
    setPanning(true);
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* optional */ }
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const pan = panRef.current;
    if (!pan) return;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dxPx = ((e.clientX - pan.sx) / rect.width) * W;
    const dyPx = ((e.clientY - pan.sy) / rect.height) * H;
    const dxWorld = (dxPx / mapper.plotWidth) * (pan.view.xMax - pan.view.xMin);
    const dyWorld = (dyPx / mapper.plotHeight) * (pan.view.yMax - pan.view.yMin);
    setGraph({ view: { xMin: pan.view.xMin - dxWorld, xMax: pan.view.xMax - dxWorld, yMin: pan.view.yMin + dyWorld, yMax: pan.view.yMax + dyWorld } });
  };

  const endPan = (e: ReactPointerEvent<SVGSVGElement>) => {
    panRef.current = null;
    setPanning(false);
    try { svgRef.current?.releasePointerCapture(e.pointerId); } catch { /* optional */ }
  };

  const axisXVisible = graph.view.xMin <= 0 && graph.view.xMax >= 0;
  const axisYVisible = graph.view.yMin <= 0 && graph.view.yMax >= 0;
  const axisXPos = mapper.yToPx(0);
  const axisYPos = mapper.xToPx(0);
  const plotLeft = mapper.margin.left;
  const plotTop = mapper.margin.top;
  const plotRight = plotLeft + mapper.plotWidth;
  const plotBottom = plotTop + mapper.plotHeight;

  const handleKeyZoom = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(0.85); }
    else if (e.key === '-') { e.preventDefault(); zoomAt(1.18); }
    else if (e.key === '0') { e.preventDefault(); resetView(); }
  };

  const visibleFeatures = compiled.map((entry, index) => ({ entry, index, feat: features[index] })).filter((x) => x.feat && x.entry.item.visible !== false);

  return (
    <div className={`tab-panel graph-tab ${embedded ? 'embedded' : ''}`}>
      {!embedded && (
        <div className="page-heading">
          <div>
            <h1>نمودارها</h1>
            <p>تابع‌ها را هم‌زمان رسم کن، ضریب‌ها را با لغزنده تغییر بده، تقاطع‌ها را ببین و ناحیه نامساوی را سایه بزن.</p>
          </div>
          <div className="heading-stats">
            <span><Activity size={16} /> محاسبه دقیق نقطه‌ها</span>
            <span><Move size={16} /> جابه‌جایی و بزرگ‌نمایی</span>
          </div>
        </div>
      )}

      <div className="graph-layout">
        <section className="card graph-canvas-card">
          <div className="graph-head">
            <div className="graph-legend">
              {compiled.map(({ item, error }, i) => (
                <button
                  key={item.id} type="button" className={`legend-item ${selectedFunctionId === item.id ? 'active' : ''} ${item.visible === false ? 'muted' : ''}`}
                  onClick={() => setSelectedFunctionId(item.id)} title={item.expr}
                >
                  <span className="legend-swatch" style={{ background: error ? 'var(--danger)' : GRAPH_COLORS[item.color % 4] }} />
                  <span dir="ltr">{item.expr || '—'}</span>
                  {error && <AlertCircle size={14} />}
                </button>
              ))}
            </div>
            <div className="btn-row">
              <button type="button" className="icon-btn icon-btn-bordered" onClick={() => zoomAt(0.8)} title="بزرگ‌نمایی" aria-label="بزرگ‌نمایی"><ZoomIn size={18} /></button>
              <button type="button" className="icon-btn icon-btn-bordered" onClick={() => zoomAt(1.25)} title="کوچک‌نمایی" aria-label="کوچک‌نمایی"><ZoomOut size={18} /></button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetView}><RotateCcw size={16} /> نمای پیش‌فرض</button>
            </div>
          </div>

          <div className="graph-canvas-wrap">
            <svg
              ref={svgRef} viewBox={`0 0 ${W} ${H}`} className={`graph-svg ${panning ? 'panning' : ''}`}
              onWheel={onWheel} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endPan} onPointerCancel={endPan}
              onKeyDown={handleKeyZoom} tabIndex={0} role="application"
              aria-label="نمودار توابع؛ با کلیدهای جهت‌دار یا کشیدن ماوس جابه‌جا کن و با بعلاوه و منها بزرگ‌نمایی کن"
            >
              <defs>
                <clipPath id="graph-plot-clip">
                  <rect x={plotLeft} y={plotTop} width={mapper.plotWidth} height={mapper.plotHeight} />
                </clipPath>
              </defs>
              <rect x="0" y="0" width={W} height={H} fill="#ffffff" rx="18" />
              <rect x={plotLeft} y={plotTop} width={mapper.plotWidth} height={mapper.plotHeight} fill="#fbfcff" />

              {graph.showGrid && (
                <g className="graph-grid" aria-hidden="true">
                  {xTicks.map((x) => {
                    const px = mapper.xToPx(x);
                    return <line key={`gx-${x}`} x1={px} y1={plotTop} x2={px} y2={plotBottom} className="graph-grid-line" />;
                  })}
                  {yTicks.map((y) => {
                    const py = mapper.yToPx(y);
                    return <line key={`gy-${y}`} x1={plotLeft} y1={py} x2={plotRight} y2={py} className="graph-grid-line" />;
                  })}
                </g>
              )}

              {axisXVisible && <line x1={plotLeft} y1={axisXPos} x2={plotRight} y2={axisXPos} className="graph-axis" />}
              {axisYVisible && <line x1={axisYPos} y1={plotTop} x2={axisYPos} y2={plotBottom} className="graph-axis" />}

              <g clipPath="url(#graph-plot-clip)">
                {inequality.info && inequality.area && (
                  <>
                    <path d={inequality.area} fill="var(--graph-ineq)" opacity={0.2} />
                    <path d={inequalityBoundary} fill="none" stroke="var(--graph-ineq)" strokeWidth={2.5} strokeDasharray={inequality.info.strict ? '10 7' : undefined} />
                  </>
                )}
                {compiled.map(({ item, fn }, i) => {
                  const path = paths[i];
                  if (!fn || !path || item.visible === false) return null;
                  return <path key={item.id} d={path.d} fill="none" stroke={GRAPH_COLORS[item.color % 4]} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />;
                })}
                {intersections.map((p, i) => {
                  const px = mapper.xToPx(p.x);
                  const py = mapper.yToPx(p.y);
                  return (
                    <g key={i} className="graph-intersection">
                      <circle cx={px} cy={py} r={6} />
                      <title>{`(${p.x.toFixed(2)} , ${p.y.toFixed(2)})`}</title>
                    </g>
                  );
                })}
              </g>

              <rect x={plotLeft} y={plotTop} width={mapper.plotWidth} height={mapper.plotHeight} fill="none" stroke="#cbd5e1" strokeWidth="1.2" />

              <g className="graph-ticks" aria-hidden="true">
                {xTicks.map((x) => {
                  const px = mapper.xToPx(x);
                  const labelY = axisYVisible ? Math.max(plotTop + 16, Math.min(plotBottom - 7, axisXPos + 19)) : plotBottom + 22;
                  return (
                    <g key={`tx-${x}`}>
                      <line x1={px} y1={axisYVisible ? axisXPos - 4 : plotBottom} x2={px} y2={axisYVisible ? axisXPos + 4 : plotBottom + 6} className="graph-tick-mark" />
                      <text x={px} y={labelY} textAnchor="middle" className="graph-tick-label">{F(x, 2)}</text>
                    </g>
                  );
                })}
                {yTicks.map((y) => {
                  const py = mapper.yToPx(y);
                  const labelX = axisXVisible ? Math.max(plotLeft + 28, Math.min(plotRight - 8, axisYPos - 10)) : plotLeft - 10;
                  return (
                    <g key={`ty-${y}`}>
                      <line x1={axisXVisible ? axisYPos - 4 : plotLeft} y1={py} x2={axisXVisible ? axisYPos + 4 : plotLeft - 6} y2={py} className="graph-tick-mark" />
                      <text x={labelX} y={py + 4} textAnchor="end" className="graph-tick-label">{F(y, 2)}</text>
                    </g>
                  );
                })}
                <text x={plotRight - 16} y={axisYVisible ? axisXPos - 10 : plotBottom - 10} className="graph-axis-name" style={{ direction: 'ltr' }}>x</text>
                <text x={axisXVisible ? axisYPos + 12 : plotLeft + 12} y={plotTop + 18} className="graph-axis-name" style={{ direction: 'ltr' }}>y</text>
              </g>

              <text x={plotRight - 12} y={plotBottom - 10} textAnchor="end" className="graph-range-note">
                x ∈ [{F(graph.view.xMin, 1)} , {F(graph.view.xMax, 1)}] • y ∈ [{F(graph.view.yMin, 1)} , {F(graph.view.yMax, 1)}]
              </text>
            </svg>
          </div>
          <p className="hint-text graph-help"><Info size={15} /> برای جابه‌جایی نمودار بکش؛ با چرخ ماوس، دکمه‌های + و − یا کلیدهای صفحه‌کلید بزرگ‌نمایی کن. دکمه «نمای پیش‌فرض» همه‌چیز را برمی‌گرداند.</p>
        </section>

        <aside className="graph-side">
          <section className="card">
            <div className="card-title-row">
              <h2><LineChartIcon size={18} /> توابع</h2>
              <button type="button" className="btn btn-soft btn-sm" onClick={addFunction} disabled={graph.functions.length >= 4}><Plus size={15} /> تابع جدید</button>
            </div>
            <div className="function-list">
              {compiled.map(({ item, error }, index) => (
                <div key={item.id} className={`function-row ${selectedFunctionId === item.id ? 'active' : ''}`} onClick={() => setSelectedFunctionId(item.id)}>
                  <div className="function-row-top">
                    <span className="legend-swatch" style={{ background: error ? 'var(--danger)' : GRAPH_COLORS[item.color % 4] }} />
                    <span className="function-name">تابع {F(index + 1, 0)}</span>
                    <span className="function-name" dir="ltr">f(x) =</span>
                    <button
                      type="button" className="mini-icon" onClick={(e) => { e.stopPropagation(); updateFunction(item.id, { visible: item.visible === false }); }}
                      title={item.visible === false ? 'نمایش تابع' : 'پنهان کردن تابع'} aria-label="نمایش یا پنهان کردن تابع"
                    >
                      {item.visible === false ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                    <button
                      type="button" className="mini-icon danger" onClick={(e) => { e.stopPropagation(); removeFunction(item.id); }}
                      title="حذف تابع" aria-label="حذف تابع" disabled={graph.functions.length <= 1}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <input
                    className={`input math-input ${error ? 'invalid' : ''}`} dir="ltr" spellCheck={false} value={item.expr}
                    onChange={(e) => updateFunction(item.id, { expr: e.target.value })}
                    placeholder="مثلاً x^2 - 1" aria-label={`عبارت تابع ${index + 1}`}
                  />
                  {error && <p className="error-text">{error}</p>}
                  {selectedFunctionId === item.id && (
                    <div className="preset-chips">
                      {FUNCTION_PRESETS.map((preset) => (
                        <button key={preset} type="button" className="example-chip" dir="ltr" onClick={() => updateFunction(item.id, { expr: preset })}>{preset}</button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><SlidersHorizontal size={18} /> ضریب‌های پویا</h2></div>
            <p className="hint-text">در عبارت تابع می‌توانی از a، b و c استفاده کنی؛ مثلاً <span dir="ltr">a*x^2 + b*x + c</span>. با تغییر لغزنده‌ها نمودار همان لحظه تغییر می‌کند.</p>
            {(['a', 'b', 'c'] as const).map((key) => (
              <NumberSlider
                key={key}
                label={`ضریب ${key}`}
                value={graph.sliders[key]}
                min={-10}
                max={10}
                step={0.1}
                digits={2}
                resetValue={key === 'a' ? 1 : 0}
                persian={persian}
                compact
                hint={`ضریب ${key} می‌تواند منفی، صفر یا مثبت باشد. بازهٔ لغزنده ۱۰− تا ۱۰+ است و می‌توانی مقدار اعشاری را مستقیم هم بنویسی.`}
                onChange={(value) => setSlider(key, value)}
              />
            ))}
            <div className="btn-row">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setAnimating((v) => !v)}>
                {animating ? <Pause size={16} /> : <Play size={16} />} {animating ? 'توقف انیمیشن' : 'انیمیشن ضریب a'}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetSliders}><RotateCcw size={16} /> بازنشانی ضرایب</button>
            </div>
            <p className="hint-text">در انیمیشن، a از مقدار فعلی به ۳ و سپس به ۳− می‌رود و برمی‌گردد؛ ببین بازشدن یا بسته‌شدن سهمی و جهت آن چطور عوض می‌شود.</p>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><Activity size={18} /> ناحیه نامساوی</h2></div>
            <label className="switch-row compact">
              <input
                type="checkbox" checked={graph.inequality.enabled}
                onChange={(e) => setGraph({ inequality: { ...graphRef.current.inequality, enabled: e.target.checked } })}
              />
              <span><strong>نمایش ناحیه نامساوی</strong><small>نیم‌صفحه‌ای را که جواب‌های نامساوی است، سایه می‌زنیم.</small></span>
            </label>
            <input
              className={`input math-input ${inequality.error ? 'invalid' : ''}`} dir="ltr" spellCheck={false}
              value={graph.inequality.text}
              onChange={(e) => setGraph({ inequality: { ...graphRef.current.inequality, text: e.target.value } })}
              placeholder="y >= x^2 - 2" aria-label="عبارت نامساوی" disabled={!graph.inequality.enabled}
            />
            {inequality.error && <p className="error-text">{inequality.error}</p>}
            <p className="hint-text">شکل‌های مجاز: <span dir="ltr">y &gt; ...</span> ، <span dir="ltr">y &gt;= ...</span> ، <span dir="ltr">y &lt; ...</span> ، <span dir="ltr">y &lt;= ...</span>. خط مرزی توپر برای ≥ و ≤ و خط‌چین برای &gt; و &lt; است.</p>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><Info size={18} /> تحلیل نمودار</h2></div>
            {visibleFeatures.length === 0 ? (
              <p className="hint-text">تابع معتبری برای تحلیل وجود ندارد. عبارت تابع را درست کن.</p>
            ) : (
              <div className="feature-list">
                {visibleFeatures.map(({ entry, index, feat }) => (
                  <div key={entry.item.id} className="feature-item">
                    <div className="feature-head">
                      <span className="legend-swatch" style={{ background: GRAPH_COLORS[entry.item.color % 4] }} />
                      <span dir="ltr" className="feature-expr">{entry.item.expr}</span>
                    </div>
                    <ul>
                      <li>
                        عرض از مبدأ: {feat!.yIntercept !== null ? <span dir="ltr">(0 , {F(feat!.yIntercept)})</span> : 'روی محور yها تعریف نشده'}
                      </li>
                      <li>
                        طول از مبدأ در بازه نمایش: {feat!.xIntercepts.length ? feat!.xIntercepts.map((x) => <span key={x} dir="ltr">({F(x)}, 0) </span>) : 'دیده نشد'}
                      </li>
                      <li>
                        {feat!.isLinear ? <>خطی است؛ شیب = <span dir="ltr">{F(feat!.slope ?? 0)}</span> و آهنگ تغییر ثابت است.</> : 'خطی نیست؛ شیب در نقطه‌های مختلف تغییر می‌کند.'}
                      </li>
                    </ul>
                  </div>
                ))}
              </div>
            )}
            {intersections.length > 0 && (
              <div className="intersection-box">
                <strong>نقاط تقاطع دیده‌شده ({F(intersections.length, 0)}):</strong>
                <div className="intersection-list">
                  {intersections.map((p, i) => <span key={i} dir="ltr">({F(p.x)}, {F(p.y)})</span>)}
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
