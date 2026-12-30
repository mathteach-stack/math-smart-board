import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Triangle, Circle as CircleIcon, Workflow, CornerDownLeft, Grid3X3, Magnet, Play, Pause,
  RotateCcw, Shapes, Activity, Info, Eye, ZoomIn, ZoomOut, Scan, ArrowUpRight,
  Layers, Copy, Scissors, ClipboardPaste, Trash2, Square, Minus, X
} from 'lucide-react';
import { useApp } from '../../context';
import type { GeometryShape, GeometryState, TransformKind, TransformParams } from '../../types';
import type { Point } from '../../lib/geometry';
import {
  angleDeg, distance, distancePointToLine, isRigidTransform, lineIntersection, midpoint, perpendicularFoot, polygonSignedArea,
  snapPoint, transformPartial, triangleArea, triangleFromPoints, trianglePerimeter, DEFAULT_TRANSFORM_PARAMS
} from '../../lib/geometry';
import {
  createGeoMapper, zoomGeoViewAt, panGeoView, fitGeoView, niceGridStep, gridValues, gridLabelEvery, stepDecimals,
  DEFAULT_GEO_VIEW, clampGeoView, type GeoViewport, type ScreenSize
} from '../../lib/viewport';
import { MathText } from '../../components/MathText';
import { describeDirection, pointFromVector, vectorInfo } from '../../lib/vectors';
import { NumberSlider } from '../../components/NumberSlider';
import { InfoTip } from '../../components/InfoTip';
import {
  OBJECT_KIND_LABELS, boundsOfObjects, circleRadius as objectRadius, cloneObjects, findObjectAt, findVertexAt,
  makeObject, normalizeRect, objectMetrics, objectOutlinePoints, objectsInRect, rectangleCorners, summarizeObjects,
  translateObject, type GeoObject, type GeoObjectKind, type WorldRect
} from '../../lib/geoObjects';

const SNAP_STEP = 0.5;
/** Safety limit only: the viewport (not the data) decides what is visible. */
const WORLD_LIMIT = 100000;

type DragKind = 'A' | 'B' | 'C' | 'O' | 'P' | 'V1' | 'V2';

const SHAPES: { id: GeometryShape; label: string; icon: typeof Triangle; hint: string }[] = [
  { id: 'triangle', label: 'مثلث پویا', icon: Triangle, hint: 'رأس‌های A، B و C را بکش' },
  { id: 'circle', label: 'دایره', icon: CircleIcon, hint: 'مرکز O را جابه‌جا کن یا P را روی دایره بلغزان' },
  { id: 'parallel', label: 'خط موازی', icon: Workflow, hint: 'خط AB و نقطه C؛ خط موازی از C می‌گذرد' },
  { id: 'perpendicular', label: 'خط عمود', icon: CornerDownLeft, hint: 'خط AB و نقطه C؛ خط عمود از C می‌گذرد' },
  { id: 'vector', label: 'بردار', icon: ArrowUpRight, hint: 'نقطه‌های P و Q را بکش؛ بردار از P به Q است' },
  { id: 'multi', label: 'چند شکل با هم', icon: Layers, hint: 'چند شکل را هم‌زمان روی یک بوم بگذار، چند شکل را با هم انتخاب کن، جابه‌جا کن، کپی یا کات کن و حذف کن' }
];

/** Buttons that add one new object to the multi-shape board. */
const ADD_OBJECTS: { kind: GeoObjectKind; label: string; icon: typeof Triangle }[] = [
  { kind: 'triangle', label: 'مثلث', icon: Triangle },
  { kind: 'rectangle', label: 'مستطیل', icon: Square },
  { kind: 'circle', label: 'دایره', icon: CircleIcon },
  { kind: 'segment', label: 'پاره‌خط', icon: Minus },
  { kind: 'vector', label: 'بردار', icon: ArrowUpRight }
];

const TRANSFORMS: { id: TransformKind; label: string }[] = [
  { id: 'none', label: 'بدون تبدیل' },
  { id: 'reflectX', label: 'تقارن نسبت به محور xها' },
  { id: 'reflectY', label: 'تقارن نسبت به محور yها' },
  { id: 'origin', label: 'تقارن نسبت به مبدأ' },
  { id: 'rotate90', label: 'دوران ۹۰ درجه حول مبدأ' },
  { id: 'rotate180', label: 'دوران ۱۸۰ درجه حول مبدأ' },
  { id: 'translate', label: 'انتقال با بردار (۲، ۱)' },
  { id: 'rotateAny', label: 'دوران با زاویه دلخواه حول مرکز دلخواه' },
  { id: 'central', label: 'تقارن مرکزی حول نقطه دلخواه' },
  { id: 'reflectAxis', label: 'تقارن نسبت به خط قائم x = k' },
  { id: 'translateVec', label: 'انتقال با بردار دلخواه (dx، dy)' },
  { id: 'scale', label: 'بزرگ‌نمایی / کوچک‌نمایی (نسبت تشابه)' }
];

function clampWorld(p: Point): Point {
  return {
    x: Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, p.x)),
    y: Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, p.y))
  };
}

function numStr(v: number, digits = 2): string {
  const rounded = Math.abs(v) < 1e-10 ? 0 : Number(v.toFixed(digits));
  return String(rounded);
}

function lineExpr(m: number, b: number): string {
  if (Math.abs(m) < 1e-10) return `y = ${numStr(b)}`;
  const mPart = Math.abs(m - 1) < 1e-10 ? 'x' : Math.abs(m + 1) < 1e-10 ? '-x' : `${numStr(m)}x`;
  if (Math.abs(b) < 1e-10) return `y = ${mPart}`;
  return `y = ${mPart} ${b > 0 ? '+' : '-'} ${numStr(Math.abs(b))}`;
}

function verticalExpr(x: number): string {
  return `x = ${numStr(x)}`;
}

function transformPoint(p: Point, kind: TransformKind, t: number, params: TransformParams): Point {
  return transformPartial(p, kind, t, params);
}

interface ParamSlider {
  key: keyof TransformParams;
  label: string;
  min: number;
  max: number;
  step: number;
}

/** Sliders that control the currently selected transformation. */
function slidersFor(kind: TransformKind): ParamSlider[] {
  switch (kind) {
    case 'rotateAny':
      return [
        { key: 'angle', label: 'زاویه دوران (درجه)', min: -360, max: 360, step: 5 },
        { key: 'cx', label: 'طول مرکز دوران x', min: -20, max: 20, step: 0.5 },
        { key: 'cy', label: 'عرض مرکز دوران y', min: -20, max: 20, step: 0.5 }
      ];
    case 'central':
      return [
        { key: 'cx', label: 'طول مرکز تقارن x', min: -20, max: 20, step: 0.5 },
        { key: 'cy', label: 'عرض مرکز تقارن y', min: -20, max: 20, step: 0.5 }
      ];
    case 'reflectAxis':
      return [{ key: 'axis', label: 'محل محور تقارن (خط x = k)', min: -20, max: 20, step: 0.5 }];
    case 'translateVec':
      return [
        { key: 'dx', label: 'مولفه افقی بردار انتقال dx', min: -20, max: 20, step: 0.5 },
        { key: 'dy', label: 'مولفه عمودی بردار انتقال dy', min: -20, max: 20, step: 0.5 }
      ];
    case 'scale':
      return [
        { key: 'scale', label: 'نسبت بزرگ‌نمایی k', min: 0.1, max: 5, step: 0.05 },
        { key: 'cx', label: 'طول مرکز بزرگ‌نمایی x', min: -20, max: 20, step: 0.5 },
        { key: 'cy', label: 'عرض مرکز بزرگ‌نمایی y', min: -20, max: 20, step: 0.5 }
      ];
    default:
      return [];
  }
}

function unitPx(from: { x: number; y: number }, to: { x: number; y: number }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const m = Math.hypot(dx, dy) || 1;
  return { x: dx / m, y: dy / m };
}

interface GeometryTabProps {
  /** Hide the page heading when the lab is shown inside the lesson workspace. */
  embedded?: boolean;
}

export function GeometryTab({ embedded = false }: GeometryTabProps = {}) {
  const { state, update, notify, persian } = useApp();
  const geo = state.geometry;
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DragKind | null>(null);
  const [dragging, setDragging] = useState<DragKind | null>(null);
  const [transformT, setTransformT] = useState(0);
  const [transformPlaying, setTransformPlaying] = useState(false);
  // ---------- multi-shape board: selection, clipboard, drag and marquee ----------
  const [sel, setSel] = useState<string[]>([]);
  const [clipboard, setClipboard] = useState<GeoObject[] | null>(null);
  const [band, setBand] = useState<WorldRect | null>(null);
  const multiRef = useRef<
    | { mode: 'move'; start: Point; before: GeoObject[]; ids: string[] }
    | { mode: 'vertex'; before: GeoObject[]; id: string; index: number }
    | { mode: 'band'; start: Point }
    | null
  >(null);
  const pasteCountRef = useRef(0);

  const F = (v: number, digits = 2) => {
    if (!Number.isFinite(v)) return '—';
    const text = Number(v.toFixed(digits));
    return (persian ? text.toLocaleString('fa-IR', { maximumFractionDigits: digits, useGrouping: false }) : text.toLocaleString('en-US', { maximumFractionDigits: digits, useGrouping: false })).replace(/[\u200e\u200f]/g, '');
  };

  const setGeo = (patch: Partial<GeometryState>) => update({ geometry: { ...geo, ...patch } });
  const { A, B, C } = geo.triangle;
  const { O, P } = geo.circle;
  const vecP = geo.vector.P;
  const vecQ = geo.vector.Q;
  const vec = vectorInfo(vecP, vecQ);

  // ---------- responsive viewport (world coordinates <-> screen pixels) ----------
  const view = useMemo(() => clampGeoView(geo.view), [geo.view]);
  const [size, setSize] = useState<ScreenSize>({ width: 760, height: 520 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<{ sx: number; sy: number; view: GeoViewport } | null>(null);
  const [panning, setPanning] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const apply = () => {
      const rect = el.getBoundingClientRect();
      const width = Math.max(240, Math.round(rect.width));
      const height = Math.max(260, Math.round(rect.height));
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    apply();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', apply);
      return () => window.removeEventListener('resize', apply);
    }
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const mapper = useMemo(() => createGeoMapper(view, size.width, size.height), [view, size]);
  const toPx = (p: Point) => mapper.toPx(p);
  const fromPx = (px: number, py: number) => mapper.fromPx(px, py);
  const setView = (next: GeoViewport) => setGeo({ view: clampGeoView(next) });
  const zoomBy = (factor: number, anchor?: { px: number; py: number }) => setView(zoomGeoViewAt(view, size, factor, anchor));

  /** Extend a line through p in direction (dx, dy) to beyond the visible canvas (screen pixels). */
  const extendToPx = (p: Point, dx: number, dy: number): [Point, Point] => {
    const m = Math.hypot(dx, dy) || 1;
    const ux = dx / m;
    const uy = dy / m;
    const far = Math.max(30, (size.width + size.height) / mapper.scale);
    return [toPx({ x: p.x - ux * far, y: p.y - uy * far }), toPx({ x: p.x + ux * far, y: p.y + uy * far })];
  };

  const tri = useMemo(() => triangleFromPoints(A, B, C), [A, B, C]);
  const degenerate = Math.abs(polygonSignedArea([A, B, C])) < 0.02;

  // ---------- multi-shape board: several shapes together with multi-select, copy, cut, delete ----------
  const objects: GeoObject[] = useMemo(() => geo.objects ?? [], [geo.objects]);
  const selSet = useMemo(() => new Set(sel), [sel]);
  const tolWorld = 12 / Math.max(0.0001, mapper.scale);
  const setObjects = (next: GeoObject[], nextSel?: string[]) => {
    setGeo({ objects: next });
    if (nextSel) setSel(nextSel);
  };
  const newObjectId = (prefix = 'obj') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const addObject = (kind: GeoObjectKind) => {
    if (objects.length >= 40) { notify('حداکثر ۴۰ شکل روی یک بوم جا می‌گیرد؛ چند شکل را حذف کن.', 'info'); return; }
    const center = fromPx(size.width / 2, size.height / 2);
    const n = objects.length % 5;
    const obj = makeObject(kind, newObjectId(), { x: center.x - 2.5 + n, y: center.y + 2 - n });
    setObjects([...objects, obj], [obj.id]);
  };
  const toggleSelect = (id: string, additive = true) => {
    setSel((cur) => (additive ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id]));
  };
  const deleteSelected = (ids: string[] = sel) => {
    if (!ids.length) return;
    const drop = new Set(ids);
    setObjects(objects.filter((o) => !drop.has(o.id)), sel.filter((id) => !drop.has(id)));
    notify(ids.length === 1 ? 'شکل انتخاب‌شده حذف شد.' : `${ids.length} شکل انتخاب‌شده حذف شد.`, 'info');
  };
  const copySelected = (silent = false) => {
    const picked = objects.filter((o) => selSet.has(o.id));
    if (!picked.length) return;
    setClipboard(picked);
    pasteCountRef.current = 0;
    if (!silent) notify(picked.length === 1 ? 'شکل انتخاب‌شده کپی شد. برای چسباندن، Ctrl+V بزن یا «چسباندن» را بزن.' : `${picked.length} شکل انتخاب‌شده کپی شد. برای چسباندن، Ctrl+V بزن یا «چسباندن» را بزن.`, 'info');
  };
  const pasteClipboard = () => {
    if (!clipboard || !clipboard.length) return;
    if (objects.length + clipboard.length > 40) { notify('حداکثر ۴۰ شکل روی یک بوم جا می‌گیرد.', 'info'); return; }
    pasteCountRef.current += 1;
    const off = 0.75 * pasteCountRef.current;
    const stamp = newObjectId('paste');
    const clones = cloneObjects(clipboard, off, -off, (i) => `${stamp}_${i}`);
    setObjects([...objects, ...clones], clones.map((c) => c.id));
  };
  const cutSelected = () => {
    if (!sel.length) return;
    copySelected(true);
    const drop = new Set(sel);
    setObjects(objects.filter((o) => !drop.has(o.id)), []);
    notify(sel.length === 1 ? 'شکل انتخاب‌شده کات شد. برای چسباندن، Ctrl+V بزن یا «چسباندن» را بزن.' : `${sel.length} شکل انتخاب‌شده کات شد. برای چسباندن، Ctrl+V بزن یا «چسباندن» را بزن.`, 'info');
  };
  const multiSummary = summarizeObjects(sel.length ? objects.filter((o) => selSet.has(o.id)) : objects);

  useEffect(() => {
    if (geo.shape !== 'multi') return;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'c') { e.preventDefault(); copySelected(); }
      else if (mod && key === 'x') { e.preventDefault(); cutSelected(); }
      else if (mod && key === 'v') { e.preventDefault(); pasteClipboard(); }
      else if (mod && key === 'a') { e.preventDefault(); setSel(objects.map((o) => o.id)); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { if (sel.length) { e.preventDefault(); deleteSelected(); } }
      else if (e.key === 'Escape') setSel([]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Transform playback (linear steps of ~25ms; stops at t = 1).
  useEffect(() => {
    if (!transformPlaying) return;
    if (transformT >= 1) { setTransformPlaying(false); return; }
    const timer = window.setTimeout(() => setTransformT((t) => Math.min(1, t + 0.022)), 24);
    return () => window.clearTimeout(timer);
  }, [transformPlaying, transformT]);

  const changeShape = (shape: GeometryShape) => {
    dragRef.current = null;
    setDragging(null);
    multiRef.current = null;
    setBand(null);
    if (shape === 'multi') {
      setSel([]);
      const pts = (geo.objects ?? []).flatMap(objectOutlinePoints);
      update({ geometry: pts.length ? { ...geo, shape, view: fitGeoView(pts, size, 64) } : { ...geo, shape } });
      return;
    }
    if (shape === 'vector') {
      // Fit the vector and its two components into the current canvas size.
      const next = { ...geo, shape, view: fitGeoView([vecP, vecQ, { x: vecQ.x, y: vecP.y }], size, 64) };
      update({ geometry: next });
      return;
    }
    setGeo({ shape });
  };

  const chooseTransform = (transform: TransformKind) => {
    setTransformT(0);
    setTransformPlaying(false);
    setGeo({ transform });
  };

  const startDrag = (e: ReactPointerEvent, kind: DragKind) => {
    e.stopPropagation();
    e.preventDefault();
    dragRef.current = kind;
    setDragging(kind);
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* optional */ }
    if (kind === 'P') {
      try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* optional */ }
    }
  };

  const onSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragRef.current) return;
    if (geo.shape === 'multi') {
      const rect = svgRef.current?.getBoundingClientRect();
      if (rect) {
        const raw = fromPx(((e.clientX - rect.left) / rect.width) * size.width, ((e.clientY - rect.top) / rect.height) * size.height);
        const current = state.geometry.objects ?? [];
        const currentSel = new Set(sel);
        const vertex = findVertexAt(current, raw, tolWorld * 1.5);
        if (vertex) {
          e.preventDefault();
          setSel((cur) => (cur.includes(vertex.id) ? cur : [vertex.id]));
          multiRef.current = { mode: 'vertex', before: current, id: vertex.id, index: vertex.index };
          try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* optional */ }
          return;
        }
        const hit = findObjectAt(current, raw, tolWorld);
        if (hit) {
          e.preventDefault();
          let nextSel: string[];
          if (e.shiftKey) {
            nextSel = currentSel.has(hit.id) ? sel.filter((id) => id !== hit.id) : [...sel, hit.id];
            setSel(nextSel);
            if (!nextSel.includes(hit.id)) return; // Shift-click on a selected shape removes it from the selection only.
          } else {
            nextSel = currentSel.has(hit.id) ? sel : [hit.id];
            setSel(nextSel);
          }
          multiRef.current = { mode: 'move', start: raw, before: current, ids: nextSel };
          try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* optional */ }
          return;
        }
        if (!e.shiftKey) {
          // Dragging on empty canvas draws a selection rectangle (marquee) around several shapes.
          e.preventDefault();
          multiRef.current = { mode: 'band', start: raw };
          setBand({ x1: raw.x, y1: raw.y, x2: raw.x, y2: raw.y });
          setSel([]);
          try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* optional */ }
          return;
        }
      }
    }
    // Starting on empty canvas or on a figure: drag pans the view. Points stop propagation.
    panRef.current = { sx: e.clientX, sy: e.clientY, view };
    setPanning(true);
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* optional */ }
  };

  const onSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const md = multiRef.current;
    if (md) {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const raw = fromPx(((e.clientX - rect.left) / rect.width) * size.width, ((e.clientY - rect.top) / rect.height) * size.height);
      if (md.mode === 'move') {
        let dx = raw.x - md.start.x;
        let dy = raw.y - md.start.y;
        if (geo.snap) { dx = Math.round(dx / SNAP_STEP) * SNAP_STEP; dy = Math.round(dy / SNAP_STEP) * SNAP_STEP; }
        const ids = new Set(md.ids);
        setGeo({ objects: md.before.map((o) => (ids.has(o.id) ? translateObject(o, dx, dy) : o)) });
      } else if (md.mode === 'vertex') {
        const p = clampWorld(geo.snap ? snapPoint(raw, SNAP_STEP) : raw);
        setGeo({ objects: md.before.map((o) => (o.id === md.id ? { ...o, points: o.points.map((q, i) => (i === md.index ? p : q)) } : o)) });
      } else {
        const r = normalizeRect(md.start, raw);
        setBand(r);
        setSel(objectsInRect(objects, r));
      }
      return;
    }
    const pan = panRef.current;
    if (pan) {
      setView(panGeoView(pan.view, e.clientX - pan.sx, e.clientY - pan.sy));
      return;
    }
    const kind = dragRef.current;
    if (!kind) return;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const raw = fromPx(((e.clientX - rect.left) / rect.width) * size.width, ((e.clientY - rect.top) / rect.height) * size.height);

    if (geo.shape === 'vector' && (kind === 'V1' || kind === 'V2')) {
      const current = state.geometry.vector;
      const world = geo.snap ? snapPoint(raw, SNAP_STEP) : raw;
      if (kind === 'V1') setGeo({ vector: { P: clampWorld(world), Q: current.Q } });
      else setGeo({ vector: { P: current.P, Q: clampWorld(world) } });
      return;
    }

    if (geo.shape === 'circle' && (kind === 'O' || kind === 'P')) {
      const current = state.geometry.circle;
      if (kind === 'P') {
        // P is constrained to the circle: only its angle changes, radius stays constant.
        const radius = Math.max(0.2, distance(current.O, current.P));
        let dx = raw.x - current.O.x;
        let dy = raw.y - current.O.y;
        let m = Math.hypot(dx, dy);
        if (m < 0.05) { dx = current.P.x - current.O.x; dy = current.P.y - current.O.y; m = radius; }
        const nextP = clampWorld({ x: current.O.x + (dx / m) * radius, y: current.O.y + (dy / m) * radius });
        setGeo({ circle: { ...current, P: nextP } });
      } else {
        // Moving the center translates the whole circle, so the radius constraint is preserved.
        const delta = { x: raw.x - current.O.x, y: raw.y - current.O.y };
        const nextO = clampWorld({ x: current.O.x + delta.x, y: current.O.y + delta.y });
        const nextP = clampWorld({ x: current.P.x + delta.x, y: current.P.y + delta.y });
        setGeo({ circle: { O: nextO, P: nextP } });
      }
      return;
    }

    const point = geo.snap ? snapPoint(raw, SNAP_STEP) : raw;
    if (kind === 'A') setGeo({ triangle: { ...geo.triangle, A: clampWorld(point) } });
    else if (kind === 'B') setGeo({ triangle: { ...geo.triangle, B: clampWorld(point) } });
    else if (kind === 'C') setGeo({ triangle: { ...geo.triangle, C: clampWorld(point) } });
  };

  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (multiRef.current) { multiRef.current = null; setBand(null); }
    dragRef.current = null;
    panRef.current = null;
    setDragging(null);
    setPanning(false);
    try { svgRef.current?.releasePointerCapture(e.pointerId); } catch { /* optional */ }
  };

  const onWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    // Plain wheel keeps scrolling the page; Ctrl/Cmd + wheel (or pinch on a trackpad) zooms the canvas.
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const anchor = { px: ((e.clientX - rect.left) / rect.width) * size.width, py: ((e.clientY - rect.top) / rect.height) * size.height };
    zoomBy(e.deltaY > 0 ? 0.9 : 1.1, anchor);
  };

  const changeRadius = (value: number) => {
    const safe = Math.max(0.05, Math.min(500, value));
    const dx = P.x - O.x;
    const dy = P.y - O.y;
    const m = Math.hypot(dx, dy) || 1;
    const nextP = clampWorld({ x: O.x + (dx / m) * safe, y: O.y + (dy / m) * safe });
    setGeo({ circle: { O, P: nextP } });
  };

  // ---------- derived drawing data ----------
  const world = mapper.worldBounds();
  const gridStep = geo.gridStep === 'auto' ? niceGridStep(mapper.scale, 44) : geo.gridStep;
  const gridXs = useMemo(() => gridValues(world.xMin, world.xMax, gridStep), [world.xMin, world.xMax, gridStep]);
  const gridYs = useMemo(() => gridValues(world.yMin, world.yMax, gridStep), [world.yMin, world.yMax, gridStep]);
  const gridDecimals = stepDecimals(gridStep);
  const labelEvery = gridLabelEvery(gridStep, mapper.scale, 36);

  const px = { A: toPx(A), B: toPx(B), C: toPx(C), O: toPx(O), P: toPx(P) };

  const angleAt = (vertex: Point, p1: Point, p2: Point) => {
    const v = toPx(vertex);
    const a = toPx(p1);
    const b = toPx(p2);
    const u1 = unitPx(v, a);
    const u2 = unitPx(v, b);
    const r = 25;
    const start = { x: v.x + u1.x * r, y: v.y + u1.y * r };
    const end = { x: v.x + u2.x * r, y: v.y + u2.y * r };
    const cross = u1.x * u2.y - u1.y * u2.x;
    const sweep = cross > 0 ? 1 : 0;
    const bis = { x: u1.x + u2.x, y: u1.y + u2.y };
    const bm = Math.hypot(bis.x, bis.y) || 1;
    const label = { x: v.x + (bis.x / bm) * (r + 19), y: v.y + (bis.y / bm) * (r + 19) };
    return { d: `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 0 ${sweep} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`, label };
  };

  const sideLabelPos = (p: Point, q: Point) => {
    const m = midpoint(p, q);
    const mp = toPx(m);
    const centroidPx = { x: (px.A.x + px.B.x + px.C.x) / 3, y: (px.A.y + px.B.y + px.C.y) / 3 };
    const u = unitPx(centroidPx, mp);
    return { x: mp.x + u.x * 18, y: mp.y + u.y * 18 + 4 };
  };

  const perpInfo = useMemo(() => {
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return null;
    const m = dy / dx;
    const vertical = Math.abs(dx) < 1e-9;
    const foot = perpendicularFoot(C, A, B);
    const dist = distancePointToLine(C, A, B);
    let perpExpr: string;
    if (vertical) perpExpr = `y = ${numStr(C.y)}`;
    else if (Math.abs(dy) < 1e-9) perpExpr = verticalExpr(C.x);
    else perpExpr = lineExpr(-1 / m, C.y - (-1 / m) * C.x);
    return {
      dx, dy, len, m, vertical, foot, dist,
      baseExpr: vertical ? verticalExpr(A.x) : lineExpr(m, A.y - m * A.x),
      parallelExpr: vertical ? verticalExpr(C.x) : lineExpr(m, C.y - m * C.x),
      perpExpr,
      baseSlopeText: vertical ? 'تعریف‌نشده (خط قائم)' : F(m)
    };
  }, [A, B, C, persian]);

  const midpoints = useMemo(() => ({
    D: midpoint(A, B), E: midpoint(B, C), Fm: midpoint(C, A)
  }), [A, B, C]);

  const circum = useMemo(() => {
    if (degenerate) return null;
    const D = midpoint(A, B);
    const E = midpoint(B, C);
    const d1 = { x: -(B.y - A.y), y: B.x - A.x };
    const d2 = { x: -(C.y - B.y), y: C.x - B.x };
    const center = lineIntersection(D, { x: D.x + d1.x, y: D.y + d1.y }, E, { x: E.x + d2.x, y: E.y + d2.y });
    if (!center) return null;
    return { center, radius: distance(center, A), D, E, d1, d2 };
  }, [A, B, C, degenerate]);

  const circleRadius = distance(O, P);
  const circleOpacity = geo.shape === 'circle' ? 1 : 0;
  const tp = geo.transformParams;
  const ghostPoints = useMemo(() => {
    if (geo.transform === 'none') return null;
    return [transformPoint(A, geo.transform, transformT, tp), transformPoint(B, geo.transform, transformT, tp), transformPoint(C, geo.transform, transformT, tp)] as const;
  }, [A, B, C, geo.transform, transformT, tp]);
  const ghostFinal = useMemo(() => {
    if (geo.transform === 'none') return null;
    return [transformPoint(A, geo.transform, 1, tp), transformPoint(B, geo.transform, 1, tp), transformPoint(C, geo.transform, 1, tp)] as const;
  }, [A, B, C, geo.transform, tp]);
  const imageMetrics = useMemo(() => {
    if (!ghostFinal) return null;
    const [A2, B2, C2] = ghostFinal;
    return {
      sides: { AB: distance(A2, B2), BC: distance(B2, C2), CA: distance(C2, A2) },
      angles: { A: angleDeg(B2, A2, C2), B: angleDeg(A2, B2, C2), C: angleDeg(A2, C2, B2) }
    };
  }, [ghostFinal]);
  const showCenterMarker = ['rotateAny', 'central', 'scale'].includes(geo.transform);
  const showAxisLine = geo.transform === 'reflectAxis';

  const PointHandle = ({ kind, p, label, className }: { kind: DragKind; p: Point; label: string; className: string }) => {
    const pos = toPx(p);
    return (
      <g
        className={`geo-point ${className} ${dragging === kind ? 'dragging' : ''}`}
        transform={`translate(${pos.x} ${pos.y})`}
        onPointerDown={(e) => startDrag(e, kind)}
        role="slider"
        aria-label={`نقطه ${label}`}
        aria-valuetext={`x=${F(p.x, 1)}, y=${F(p.y, 1)}`}
      >
        <circle r={22} className="geo-point-hit" />
        <circle r={9} className="geo-point-ring" />
        <circle r={5.5} className="geo-point-core" />
        <text y={-17} textAnchor="middle" className="geo-point-label" style={{ direction: 'ltr' }}>{label}</text>
      </g>
    );
  };

  const transformLabel = TRANSFORMS.find((t) => t.id === geo.transform)?.label ?? '';
  const shapeInfo = SHAPES.find((s) => s.id === geo.shape)!;

  const parallelPoint = { x: C.x, y: C.y };
  const baseDir = { x: B.x - A.x, y: B.y - A.y };
  const perpDir = { x: -(B.y - A.y), y: B.x - A.x };

  const fitAll = () => {
    const points: Point[] = [];
    if (geo.shape === 'multi') {
      const pts = objects.flatMap(objectOutlinePoints);
      if (pts.length) setView(fitGeoView(pts, size, 64));
      return;
    }
    if (geo.shape === 'vector') {
      points.push(vecP, vecQ, { x: vecQ.x, y: vecP.y });
    } else if (geo.shape === 'circle') {
      const r = Math.max(0.05, distance(O, P));
      points.push(O, P, { x: O.x - r, y: O.y - r }, { x: O.x + r, y: O.y + r });
    } else {
      points.push(A, B, C);
      if (ghostFinal) points.push(...ghostFinal);
    }
    setView(fitGeoView(points, size, 64));
  };

  const renderGrid = () => {
    if (!geo.showGrid) return null;
    const axisY = toPx({ x: 0, y: 0 }).y;
    const axisX = toPx({ x: 0, y: 0 }).x;
    const labelY = Math.min(size.height - 8, Math.max(16, axisY + 17));
    const labelX = Math.min(size.width - 6, Math.max(30, axisX - 8));
    const isLabelled = (value: number) => Math.round(value / gridStep) % labelEvery === 0;
    return (
      <g className="geo-grid" aria-hidden="true" pointerEvents="none">
        {gridXs.map((x) => {
          const a = toPx({ x, y: world.yMax });
          const b = toPx({ x, y: world.yMin });
          return <line key={`gx${x}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={x === 0 ? 'geo-axis-line' : 'geo-grid-line'} />;
        })}
        {gridYs.map((y) => {
          const a = toPx({ x: world.xMin, y });
          const b = toPx({ x: world.xMax, y });
          return <line key={`gy${y}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={y === 0 ? 'geo-axis-line' : 'geo-grid-line'} />;
        })}
        {gridXs.filter((x) => x !== 0 && isLabelled(x)).map((x) => (
          <text key={`tx${x}`} x={toPx({ x, y: 0 }).x} y={labelY} textAnchor="middle" className="geo-tick">{F(x, gridDecimals)}</text>
        ))}
        {gridYs.filter((y) => y !== 0 && isLabelled(y)).map((y) => (
          <text key={`ty${y}`} x={labelX} y={toPx({ x: 0, y }).y + 4} textAnchor="end" className="geo-tick">{F(y, gridDecimals)}</text>
        ))}
        <text x={size.width - 16} y={Math.min(size.height - 8, Math.max(18, axisY - 9))} className="geo-axis-name" style={{ direction: 'ltr' }}>x</text>
        <text x={Math.min(size.width - 14, Math.max(16, axisX + 10))} y={18} className="geo-axis-name" style={{ direction: 'ltr' }}>y</text>
      </g>
    );
  };

  const renderTriangle = () => (
    <g>
      {!degenerate && (
        <polygon points={`${px.A.x},${px.A.y} ${px.B.x},${px.B.y} ${px.C.x},${px.C.y}`} className="geo-triangle-fill" />
      )}
      <line x1={px.A.x} y1={px.A.y} x2={px.B.x} y2={px.B.y} className="geo-side side-ab" />
      <line x1={px.B.x} y1={px.B.y} x2={px.C.x} y2={px.C.y} className="geo-side side-bc" />
      <line x1={px.C.x} y1={px.C.y} x2={px.A.x} y2={px.A.y} className="geo-side side-ca" />

      {!degenerate && (
        <>
          {[
            { key: 'A', v: A, p1: B, p2: C, value: tri.angles.A },
            { key: 'B', v: B, p1: A, p2: C, value: tri.angles.B },
            { key: 'C', v: C, p1: A, p2: B, value: tri.angles.C }
          ].map(({ key, v, p1, p2, value }) => {
            const arc = angleAt(v, p1, p2);
            return (
              <g key={`angle-${key}`} className={`geo-angle angle-${key}`}>
                <path d={arc.d} fill="none" />
                <text x={arc.label.x} y={arc.label.y} textAnchor="middle" className="geo-angle-label">{F(value, 1)}°</text>
              </g>
            );
          })}
          {[
            { p: A, q: B, value: tri.sides.AB, cls: 'side-ab' },
            { p: B, q: C, value: tri.sides.BC, cls: 'side-bc' },
            { p: C, q: A, value: tri.sides.CA, cls: 'side-ca' }
          ].map(({ p, q, value, cls }) => {
            const lp = sideLabelPos(p, q);
            return <text key={cls} x={lp.x} y={lp.y} textAnchor="middle" className={`geo-side-label ${cls}`}>{F(value, 1)}</text>;
          })}
        </>
      )}

      {geo.showMidpoints && (
        <g className="geo-midpoints">
          {!degenerate && (
            <polygon
              points={`${toPx(midpoints.D).x},${toPx(midpoints.D).y} ${toPx(midpoints.E).x},${toPx(midpoints.E).y} ${toPx(midpoints.Fm).x},${toPx(midpoints.Fm).y}`}
              className="geo-medial-triangle"
            />
          )}
          {[{ p: midpoints.D, l: 'D' }, { p: midpoints.E, l: 'E' }, { p: midpoints.Fm, l: 'F' }].map(({ p, l }) => {
            const pos = toPx(p);
            return (
              <g key={l} className="geo-midpoint">
                <circle cx={pos.x} cy={pos.y} r={5} />
                <text x={pos.x} y={pos.y - 11} textAnchor="middle">{l}</text>
              </g>
            );
          })}
        </g>
      )}

      {geo.showBisector && circum && (
        <g className="geo-bisectors">
          {[extendToPx(circum.D, circum.d1.x, circum.d1.y), extendToPx(circum.E, circum.d2.x, circum.d2.y)].map(([p1, p2], i) => (
            <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className="geo-bisector-line" />
          ))}
          {Number.isFinite(circum.radius) && (() => {
            const c = toPx(circum.center);
            return <circle cx={c.x} cy={c.y} r={circum.radius * mapper.scale} className="geo-circumcircle" />;
          })()}
          <g transform={`translate(${toPx(circum.center).x} ${toPx(circum.center).y})`} className="geo-circumcenter">
            <circle r={5} /><text y={16} textAnchor="middle">O</text>
          </g>
        </g>
      )}

      {showAxisLine && (() => {
        const top = toPx({ x: tp.axis, y: world.yMax });
        const bottom = toPx({ x: tp.axis, y: world.yMin });
        return (
          <g className="geo-mirror-group">
            <line x1={top.x} y1={top.y} x2={bottom.x} y2={bottom.y} className="geo-mirror-line" />
            <text x={top.x + 8} y={top.y + 20} className="geo-mirror-label" style={{ direction: 'ltr' }}>x = {F(tp.axis, 2)}</text>
          </g>
        );
      })()}

      {showCenterMarker && (() => {
        const c = toPx({ x: tp.cx, y: tp.cy });
        return (
          <g className="geo-center-marker">
            <circle cx={c.x} cy={c.y} r={6} />
            <line x1={c.x - 12} y1={c.y} x2={c.x + 12} y2={c.y} />
            <line x1={c.x} y1={c.y - 12} x2={c.x} y2={c.y + 12} />
            <text x={c.x + 10} y={c.y + 20} className="geo-center-label">مرکز</text>
          </g>
        );
      })()}

      {ghostPoints && geo.transform !== 'none' && (
        <g className="geo-ghost" opacity={transformT > 0.005 ? 1 : 0.25}>
          {ghostPoints.map((p, i) => {
            const from = toPx([A, B, C][i]);
            const to = toPx(p);
            return <line key={`path-${i}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="geo-move-path" />;
          })}
          <polygon
            points={ghostPoints.map((p) => { const q = toPx(p); return `${q.x},${q.y}`; }).join(' ')}
            className="geo-ghost-shape"
          />
          {ghostPoints.map((p, i) => {
            const q = toPx(p);
            return <text key={i} x={q.x + 8} y={q.y - 8} className="geo-ghost-label">{['A′', 'B′', 'C′'][i]}</text>;
          })}
        </g>
      )}

      <PointHandle kind="A" p={A} label="A" className="pt-a" />
      <PointHandle kind="B" p={B} label="B" className="pt-b" />
      <PointHandle kind="C" p={C} label="C" className="pt-c" />
    </g>
  );

  const renderCircle = () => {
    const o = toPx(O);
    const r = circleRadius * mapper.scale;
    const p = toPx(P);
    const tangentDir = { x: -(P.y - O.y), y: P.x - O.x };
    const t1 = toPx({ x: P.x - tangentDir.x, y: P.y - tangentDir.y });
    const t2 = toPx({ x: P.x + tangentDir.x, y: P.y + tangentDir.y });
    return (
      <g>
        <circle cx={o.x} cy={o.y} r={r} className="geo-circle" />
        <line x1={o.x} y1={o.y} x2={p.x} y2={p.y} className="geo-radius-line" />
        {geo.showBisector && (
          <g className="geo-tangent-group">
            <line x1={t1.x} y1={t1.y} x2={t2.x} y2={t2.y} className="geo-tangent-line" />
            <text x={t2.x - 48} y={t2.y - 12} className="geo-tangent-label">خط مماس</text>
            <path
              d={(() => {
                const vx = unitPx(p, o);
                const tx = unitPx(p, t2);
                const s = 14;
                return `M ${p.x + vx.x * s} ${p.y + vx.y * s} L ${p.x + vx.x * s + tx.x * s} ${p.y + vx.y * s + tx.y * s} L ${p.x + tx.x * s} ${p.y + tx.y * s}`;
              })()}
              className="geo-right-angle"
            />
          </g>
        )}
        <PointHandle kind="O" p={O} label="O" className="pt-o" />
        <PointHandle kind="P" p={P} label="P" className="pt-p" />
        <text x={midpoint(toPx(O), toPx(P)).x} y={midpoint(toPx(O), toPx(P)).y - 10} textAnchor="middle" className="geo-side-label side-ab">{F(circleRadius, 1)}</text>
      </g>
    );
  };

  const renderVector = () => {
    const p = toPx(vecP);
    const q = toPx(vecQ);
    const dxPx = q.x - p.x;
    const dyPx = q.y - p.y;
    const lenPx = Math.hypot(dxPx, dyPx);
    const ux = lenPx > 1e-6 ? dxPx / lenPx : 0;
    const uy = lenPx > 1e-6 ? dyPx / lenPx : 0;
    const head = 16;
    const base = { x: q.x - ux * head, y: q.y - uy * head };
    const normal = { x: -uy, y: ux };
    const wing = head * 0.5;
    const corner = toPx({ x: vecQ.x, y: vecP.y });
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const label = { x: mid.x + normal.x * 22, y: mid.y + normal.y * 22 };
    const hasArrow = lenPx > 4;
    return (
      <g>
        <line x1={p.x} y1={p.y} x2={corner.x} y2={corner.y} className="geo-vector-component" />
        <line x1={corner.x} y1={corner.y} x2={q.x} y2={q.y} className="geo-vector-component" />
        {Math.abs(vec.dx) > 1e-9 && Math.abs(vec.dy) > 1e-9 && (
          <g className="geo-vector-corner"><circle cx={corner.x} cy={corner.y} r={3.5} /></g>
        )}
        {hasArrow && (
          <polygon
            points={`${q.x},${q.y} ${base.x + normal.x * wing},${base.y + normal.y * wing} ${base.x - normal.x * wing},${base.y - normal.y * wing}`}
            className="geo-vector-head"
          />
        )}
        <line x1={p.x} y1={p.y} x2={hasArrow ? base.x : q.x} y2={hasArrow ? base.y : q.y} className="geo-vector-line" />
        {lenPx > 46 && (
          <text x={label.x} y={label.y} textAnchor="middle" className="geo-vector-label">{`|v| = ${F(vec.magnitude, 2)}`}</text>
        )}
        <PointHandle kind="V1" p={vecP} label="P" className="pt-p" />
        <PointHandle kind="V2" p={vecQ} label="Q" className="pt-q" />
      </g>
    );
  };

  const renderParallel = () => {
    if (!perpInfo) return null;
    const [b1, b2] = extendToPx(A, baseDir.x, baseDir.y);
    const [l1, l2] = extendToPx(parallelPoint, baseDir.x, baseDir.y);
    // A corresponding-angle arc at C to show equal angles visually.
    const u = { x: baseDir.x / perpInfo.len, y: baseDir.y / perpInfo.len };
    const pC = toPx(C);
    const arcR = 24;
    const direction = { x: -u.x, y: u.y }; // screen-space direction along the base line (y is flipped)
    const start = { x: pC.x - direction.x * arcR, y: pC.y - direction.y * arcR };
    const end = { x: pC.x, y: pC.y - arcR };
    return (
      <g>
        <line x1={b1.x} y1={b1.y} x2={b2.x} y2={b2.y} className="geo-line-base" />
        <line x1={l1.x} y1={l1.y} x2={l2.x} y2={l2.y} className="geo-line-parallel" />
        <path d={`M ${start.x} ${start.y} A ${arcR} ${arcR} 0 0 1 ${end.x} ${end.y}`} className="geo-parallel-arc" />
        <text x={pC.x + 30} y={pC.y - 8} className="geo-inline-note">زاویه متناظر برابر</text>
        <PointHandle kind="A" p={A} label="A" className="pt-a" />
        <PointHandle kind="B" p={B} label="B" className="pt-b" />
        <PointHandle kind="C" p={C} label="C" className="pt-c" />
      </g>
    );
  };

  const renderPerpendicular = () => {
    if (!perpInfo) return null;
    const [b1, b2] = extendToPx(A, baseDir.x, baseDir.y);
    const [p1, p2] = extendToPx(C, perpDir.x, perpDir.y);
    const Fp = perpInfo.foot;
    const fp = toPx(Fp);
    const u1 = unitPx(fp, toPx(C)); // from foot to C in pixels
    const u2 = unitPx(fp, toPx(B));
    const s = 13;
    const square = [
      { x: fp.x + u1.x * s, y: fp.y + u1.y * s },
      { x: fp.x + u1.x * s + u2.x * s, y: fp.y + u1.y * s + u2.y * s },
      { x: fp.x + u2.x * s, y: fp.y + u2.y * s }
    ];
    return (
      <g>
        <line x1={b1.x} y1={b1.y} x2={b2.x} y2={b2.y} className="geo-line-base" />
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className="geo-line-perpendicular" />
        <line x1={fp.x} y1={fp.y} x2={toPx(C).x} y2={toPx(C).y} className="geo-height-line" />
        <polyline points={square.map((p) => `${p.x},${p.y}`).join(' ')} className="geo-right-angle" />
        <g className="geo-foot" transform={`translate(${fp.x} ${fp.y})`}>
          <circle r={4.5} /><text y={18} textAnchor="middle">H</text>
        </g>
        <PointHandle kind="A" p={A} label="A" className="pt-a" />
        <PointHandle kind="B" p={B} label="B" className="pt-b" />
        <PointHandle kind="C" p={C} label="C" className="pt-c" />
      </g>
    );
  };

  const renderMulti = () => (
    <g className="geo-multi">
      {objects.map((obj) => {
        const selected = selSet.has(obj.id);
        const cls = `multi-obj ${selected ? 'selected' : ''}`;
        if (obj.kind === 'triangle') {
          const q = obj.points.map(toPx);
          const pts = q.map((p) => `${p.x},${p.y}`).join(' ');
          return (
            <g key={obj.id} className={cls}>
              <polygon points={pts} className="multi-fill" />
              <polyline points={pts} className="multi-stroke" />
            </g>
          );
        }
        if (obj.kind === 'rectangle') {
          const q = rectangleCorners(obj).map(toPx);
          return (
            <g key={obj.id} className={cls}>
              <polygon points={q.map((p) => `${p.x},${p.y}`).join(' ')} className="multi-shape-rect" />
            </g>
          );
        }
        if (obj.kind === 'circle') {
          const c = toPx(obj.points[0]);
          const edge = toPx(obj.points[1]);
          const r = objectRadius(obj) * mapper.scale;
          return (
            <g key={obj.id} className={cls}>
              <circle cx={c.x} cy={c.y} r={r} className="multi-shape-rect" />
              <line x1={c.x} y1={c.y} x2={edge.x} y2={edge.y} className="multi-radius" />
              <circle cx={c.x} cy={c.y} r={3.5} className="multi-center" />
            </g>
          );
        }
        const p = toPx(obj.points[0]);
        const q = toPx(obj.points[1]);
        if (obj.kind === 'vector') {
          const dxPx = q.x - p.x;
          const dyPx = q.y - p.y;
          const lenPx = Math.hypot(dxPx, dyPx);
          const ux = lenPx > 1e-6 ? dxPx / lenPx : 0;
          const uy = lenPx > 1e-6 ? dyPx / lenPx : 0;
          const head = 14;
          const base = { x: q.x - ux * head, y: q.y - uy * head };
          const nx = -uy;
          const ny = ux;
          return (
            <g key={obj.id} className={cls}>
              <line x1={p.x} y1={p.y} x2={lenPx > 4 ? base.x : q.x} y2={lenPx > 4 ? base.y : q.y} className="multi-stroke" />
              {lenPx > 4 && <polygon points={`${q.x},${q.y} ${base.x + nx * 7},${base.y + ny * 7} ${base.x - nx * 7},${base.y - ny * 7}`} className="multi-head" />}
            </g>
          );
        }
        return <g key={obj.id} className={cls}><line x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="multi-stroke" /></g>;
      })}
      {objects.filter((o) => selSet.has(o.id)).map((obj) => {
        const b = boundsOfObjects([obj]);
        if (!b) return null;
        const a = toPx({ x: b.x1, y: b.y1 });
        const c = toPx({ x: b.x2, y: b.y2 });
        return (
          <rect key={`${obj.id}-box`} x={Math.min(a.x, c.x) - 7} y={Math.min(a.y, c.y) - 7}
            width={Math.abs(c.x - a.x) + 14} height={Math.abs(c.y - a.y) + 14} className="multi-box" rx={6} />
        );
      })}
      {objects.filter((o) => selSet.has(o.id)).flatMap((obj) =>
        obj.points.map((pt, i) => {
          const pos = toPx(pt);
          return <circle key={`${obj.id}-v${i}`} cx={pos.x} cy={pos.y} r={6.5} className="multi-vertex" />;
        })
      )}
      {band && (() => {
        const a = toPx({ x: band.x1, y: band.y2 });
        const b = toPx({ x: band.x2, y: band.y1 });
        return <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} className="multi-band" rx={4} />;
      })()}
    </g>
  );

  return (
    <div className={`tab-panel geo-tab ${embedded ? 'embedded' : ''}`}>
      {!embedded && (
        <div className="page-heading">
          <div>
            <h1>آزمایشگاه هندسه</h1>
            <p>شکل را با دست بکش؛ طول‌ها، زاویه‌ها و رابطه‌های هندسی خودکار به‌روز می‌شوند.</p>
          </div>
          <div className="heading-stats">
            <span><Activity size={16} /> اندازه‌گیری زنده</span>
            <span><Shapes size={16} /> قیدهای هندسی پویا</span>
          </div>
        </div>
      )}

      <section className="card geo-toolbar">
        <div className="shape-tabs" role="tablist" aria-label="نوع شکل هندسی">
          {SHAPES.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={geo.shape === id} className={`shape-tab ${geo.shape === id ? 'active' : ''}`} onClick={() => changeShape(id)}>
              <Icon size={18} /><span>{label}</span>
            </button>
          ))}
        </div>
        <div className="geo-toggles">
          <label className="check-chip"><input type="checkbox" checked={geo.showGrid} onChange={(e) => setGeo({ showGrid: e.target.checked })} /><Grid3X3 size={15} /> شبکه مختصات</label>
          <label className="check-chip"><input type="checkbox" checked={geo.snap} onChange={(e) => setGeo({ snap: e.target.checked })} /><Magnet size={15} /> چسبیدن به شبکه ۰٫۵</label>
        </div>
      </section>

      {geo.shape === 'multi' && (
        <section className="card multi-add-bar" aria-label="افزودن شکل به بوم">
          <span className="multi-add-label"><Layers size={16} /> افزودن شکل:</span>
          {ADD_OBJECTS.map(({ kind, label, icon: Icon }) => (
            <button key={kind} type="button" className="btn btn-ghost btn-sm" onClick={() => addObject(kind)}>
              <Icon size={15} /> {label}
            </button>
          ))}
          <span className="hint-text multi-add-hint">هر شکل با اندازه و جای دلخواه به بوم اضافه می‌شود؛ چند شکل را می‌توانی هم‌زمان نگه داری و جابه‌جا کنی.</span>
        </section>
      )}

      <div className="geo-layout">
        <section className="card geo-canvas-card">
          <div className="geo-canvas-head">
            <span className="badge badge-primary">{shapeInfo.label}</span>
            <span className="hint-text geo-shape-hint">{shapeInfo.hint}</span>
            <div className="geo-canvas-tools">
              <button type="button" className="icon-btn icon-btn-bordered" onClick={() => zoomBy(1.25)} title="بزرگ‌نمایی" aria-label="بزرگ‌نمایی"><ZoomIn size={17} /></button>
              <button type="button" className="icon-btn icon-btn-bordered" onClick={() => zoomBy(0.8)} title="کوچک‌نمایی" aria-label="کوچک‌نمایی"><ZoomOut size={17} /></button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={fitAll} title="همهٔ شکل‌ها در صفحه جا شوند"><Scan size={15} /> تناسب با شکل</button>
              <button type="button" className="icon-btn icon-btn-bordered" onClick={() => setView({ ...DEFAULT_GEO_VIEW })} title="نمای پیش‌فرض" aria-label="نمای پیش‌فرض"><RotateCcw size={16} /></button>
              <select
                className="geo-grid-select" value={geo.gridStep === 'auto' ? 'auto' : String(geo.gridStep)}
                onChange={(e) => setGeo({ gridStep: e.target.value === 'auto' ? 'auto' : Number(e.target.value) })}
                aria-label="فاصلهٔ خطوط شبکه" title="فاصلهٔ خطوط شبکه"
              >
                <option value="auto">شبکه خودکار</option>
                <option value="0.5">شبکه ۰٫۵</option>
                <option value="1">شبکه ۱</option>
                <option value="2">شبکه ۲</option>
                <option value="5">شبکه ۵</option>
                <option value="10">شبکه ۱۰</option>
              </select>
              <InfoTip label="راهنمای جابه‌جایی بوم">
                برای جابه‌جایی نمای بوم، پس‌زمینه را بکش. با دکمه‌های + و − یا Ctrl + چرخ ماوس بزرگ‌نمایی کن.
                «تناسب با شکل» همهٔ نقطه‌ها و تصویر تبدیل را در صفحه جا می‌دهد و «نمای پیش‌فرض» به حالت اول برمی‌گردد.
                مختصات منفی و مثبت هر دو پشتیبانی می‌شوند و شکل هرگز کشیده نمی‌شود.
              </InfoTip>
            </div>
          </div>
          <div className="geo-canvas-wrap geo-responsive" ref={wrapRef}>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${size.width} ${size.height}`}
              className={`geo-svg ${panning ? 'panning' : ''}`}
              onPointerMove={onSvgPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onPointerDown={onSvgPointerDown}
              onWheel={onWheel}
              role="application"
              aria-label="بوم آزمایشگاه هندسه؛ برای جابه‌جایی بکشید و با Ctrl و چرخ ماوس بزرگ‌نمایی کنید"
            >
              {renderGrid()}
              {geo.shape === 'triangle' && renderTriangle()}
              {geo.shape === 'circle' && renderCircle()}
              {geo.shape === 'parallel' && renderParallel()}
              {geo.shape === 'perpendicular' && renderPerpendicular()}
              {geo.shape === 'vector' && renderVector()}
              {geo.shape === 'multi' && renderMulti()}
            </svg>
          </div>
          {geo.shape === 'triangle' && degenerate && (
            <div className="warning-banner"><Info size={17} /><span>سه نقطه روی یک خط راست هستند؛ مثلث تشکیل نمی‌شود. یک رأس را جابه‌جا کن.</span></div>
          )}
        </section>

        <aside className="geo-side">
          {geo.shape === 'triangle' && (
            <>
              <section className="card measure-card">
                <div className="card-title-row"><h2><Activity size={18} /> اندازه‌گیری‌های زنده</h2><span className="badge badge-ok">به‌روزرسانی خودکار</span></div>
                <div className="measure-grid">
                  <div><span>ضلع AB</span><strong>{F(tri.sides.AB)}</strong></div>
                  <div><span>ضلع BC</span><strong>{F(tri.sides.BC)}</strong></div>
                  <div><span>ضلع CA</span><strong>{F(tri.sides.CA)}</strong></div>
                  <div><span>زاویه A</span><strong>{F(tri.angles.A, 1)}°</strong></div>
                  <div><span>زاویه B</span><strong>{F(tri.angles.B, 1)}°</strong></div>
                  <div><span>زاویه C</span><strong>{F(tri.angles.C, 1)}°</strong></div>
                  <div><span>مجموع زاویه‌ها</span><strong>{F(degenerate ? 0 : tri.angles.A + tri.angles.B + tri.angles.C, 1)}°</strong></div>
                  <div><span>مساحت</span><strong>{F(tri.area)}</strong></div>
                  <div><span>محیط</span><strong>{F(tri.perimeter)}</strong></div>
                </div>
                <div className="coords-row">
                  <span dir="ltr">A({F(A.x, 1)}, {F(A.y, 1)})</span>
                  <span dir="ltr">B({F(B.x, 1)}, {F(B.y, 1)})</span>
                  <span dir="ltr">C({F(C.x, 1)}, {F(C.y, 1)})</span>
                </div>
                {!degenerate && (
                  <div className="formula-inline">
                    <MathText tex="S = \\frac{1}{2} b h" />
                    <span className="hint-text">مساحت با قاعده AB و ارتفاع وارد بر آن: {F(0.5 * tri.sides.AB * (2 * tri.area / tri.sides.AB))}</span>
                  </div>
                )}
              </section>

              <section className="card">
                <div className="card-title-row"><h2><Eye size={18} /> ساخت‌های هندسی</h2></div>
                <label className="switch-row compact">
                  <input type="checkbox" checked={geo.showMidpoints} onChange={(e) => setGeo({ showMidpoints: e.target.checked })} />
                  <span><strong>وسط ضلع‌ها و مثلث میانی</strong><small>نقاط D، E و F وسط ضلع‌ها را نشان می‌دهد؛ مثلث DEF با مثلث ABC متشابه است.</small></span>
                </label>
                <label className="switch-row compact">
                  <input type="checkbox" checked={geo.showBisector} onChange={(e) => setGeo({ showBisector: e.target.checked })} />
                  <span><strong>عمودمنصف‌ها و دایره محیطی</strong><small>عمودمنصف دو ضلع رسم می‌شود؛ محل برخورد آن‌ها مرکز دایره گذرنده از سه رأس است.</small></span>
                </label>
                {circum && geo.showBisector && (
                  <p className="hint-text">مرکز دایره محیطی: <span dir="ltr">O({F(circum.center.x, 1)}, {F(circum.center.y, 1)})</span> • شعاع: {F(circum.radius)}</p>
                )}
              </section>

              <section className="card transform-card">
                <div className="card-title-row"><h2><RotateCcw size={18} /> تبدیل‌های هندسی</h2></div>
                <select className="input" value={geo.transform} onChange={(e) => chooseTransform(e.target.value as TransformKind)} aria-label="نوع تبدیل هندسی">
                  {TRANSFORMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
                {geo.transform !== 'none' ? (
                  <>
                    <div className="transform-controls">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => { if (transformT >= 1) setTransformT(0); setTransformPlaying((p) => !p); }}>
                        {transformPlaying ? <Pause size={16} /> : <Play size={16} />} {transformPlaying ? 'توقف' : 'پخش تبدیل'}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTransformPlaying(false); setTransformT(0); }}><RotateCcw size={16} /> بازنشانی</button>
                    </div>
                    <label className="field-label">
                      <span>پیشرفت تبدیل: {F(transformT * 100, 0)}٪</span>
                      <input type="range" min={0} max={1} step={0.01} value={transformT} onChange={(e) => { setTransformPlaying(false); setTransformT(Number(e.target.value)); }} />
                    </label>

                    {slidersFor(geo.transform).map((sl) => (
                      <NumberSlider
                        key={sl.key} label={sl.label} value={tp[sl.key] ?? 0}
                        min={sl.min} max={sl.max} step={sl.step}
                        digits={sl.key === 'scale' ? 2 : 2}
                        resetValue={DEFAULT_TRANSFORM_PARAMS[sl.key]}
                        persian={persian} compact
                        onChange={(value) => setGeo({ transformParams: { ...tp, [sl.key]: value } })}
                      />
                    ))}

                    <p className="hint-text">
                      {transformLabel}: شکل نارنجی تصویر مثلث تحت تبدیل است. خط‌چین بنفش مسیر حرکت هر رأس را نشان می‌دهد و نقطه‌های متناظر با A′، B′ و C′ مشخص شده‌اند.{' '}
                      {isRigidTransform(geo.transform)
                        ? 'این تبدیل طول‌ها و زاویه‌ها را حفظ می‌کند؛ پس تصویر با مثلث اصلی همنهشت است.'
                        : 'در این تبدیل زاویه‌ها حفظ می‌شوند و طول هر ضلع k برابر می‌شود؛ پس تصویر با مثلث اصلی متشابه است.'}
                    </p>

                    {imageMetrics && (
                      <div className="geo-compare">
                        <div className="geo-compare-head">
                          <span>ضلع / زاویه</span><span>شکل اصلی</span><span>تصویر</span><span>رابطه</span>
                        </div>
                        {([['AB', 'AB'], ['BC', 'BC'], ['CA', 'CA']] as const).map(([k]) => (
                          <div key={k} className="geo-compare-row">
                            <span>{k}</span>
                            <span dir="ltr">{F(tri.sides[k], 2)}</span>
                            <span dir="ltr">{F(imageMetrics.sides[k], 2)}</span>
                            <span>{isRigidTransform(geo.transform) ? 'برابر' : `${F(tp.scale, 2)}×`}</span>
                          </div>
                        ))}
                        {(['A', 'B', 'C'] as const).map((k) => (
                          <div key={k} className="geo-compare-row">
                            <span>زاویه {k}</span>
                            <span dir="ltr">{F(tri.angles[k], 1)}°</span>
                            <span dir="ltr">{F(imageMetrics.angles[k], 1)}°</span>
                            <span>برابر</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {ghostFinal && transformT > 0.02 && (
                      <div className="coords-row">
                        <span dir="ltr">A′({F(ghostFinal[0].x, 1)}, {F(ghostFinal[0].y, 1)})</span>
                        <span dir="ltr">B′({F(ghostFinal[1].x, 1)}, {F(ghostFinal[1].y, 1)})</span>
                        <span dir="ltr">C′({F(ghostFinal[2].x, 1)}, {F(ghostFinal[2].y, 1)})</span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="hint-text">یک تبدیل انتخاب کن تا تصویر متحرک مثلث را ببینی؛ می‌توانی با لغزنده، تبدیل را قدم‌به‌قدم جلو ببری.</p>
                )}
              </section>
            </>
          )}

          {geo.shape === 'circle' && (
            <>
              <section className="card measure-card">
                <div className="card-title-row"><h2><CircleIcon size={18} /> اندازه‌گیری‌های دایره</h2><span className="badge badge-ok">شعاع ثابت با کشیدن P</span></div>
                <div className="measure-grid">
                  <div><span>شعاع r</span><strong>{F(circleRadius)}</strong></div>
                  <div><span>قطر d = ۲r</span><strong>{F(2 * circleRadius)}</strong></div>
                  <div><span>محیط C = ۲πr</span><strong>{F(2 * Math.PI * circleRadius)}</strong></div>
                  <div><span>مساحت S = πr²</span><strong>{F(Math.PI * circleRadius * circleRadius)}</strong></div>
                </div>
                <div className="coords-row">
                  <span dir="ltr">O({F(O.x, 1)}, {F(O.y, 1)})</span>
                  <span dir="ltr">P({F(P.x, 1)}, {F(P.y, 1)})</span>
                </div>
                <NumberSlider
                  label="تغییر شعاع (واحد)" value={circleRadius} min={0.25} max={20} step={0.05} digits={2}
                  resetValue={3} persian={persian} compact onChange={changeRadius}
                />
                <div className="formula-inline">
                  <MathText tex="C = 2\pi r \\;,\\quad S = \pi r^2" />
                </div>
              </section>
              <section className="card">
                <div className="card-title-row"><h2><Eye size={18} /> ساخت‌های هندسی</h2></div>
                <label className="switch-row compact">
                  <input type="checkbox" checked={geo.showBisector} onChange={(e) => setGeo({ showBisector: e.target.checked })} />
                  <span><strong>شعاع و خط مماس</strong><small>خط مماس بر دایره در نقطه P بر شعاع OP عمود است. P را روی دایره بلغزان و این ویژگی را ببین.</small></span>
                </label>
                <p className="hint-text">نقطه P با کشیدن، روی دایره می‌ماند و فقط زاویه‌اش تغییر می‌کند؛ شعاع ثابت می‌ماند. برای تغییر شعاع از لغزنده بالا استفاده کن.</p>
              </section>
            </>
          )}

          {geo.shape === 'vector' && (
            <>
              <section className="card measure-card">
                <div className="card-title-row"><h2><ArrowUpRight size={18} /> مشخصات بردار</h2><span className="badge badge-ok">به‌روزرسانی خودکار</span></div>
                <div className="measure-grid">
                  <div><span>مؤلفهٔ افقی dx</span><strong dir="ltr">{F(vec.dx)}</strong></div>
                  <div><span>مؤلفهٔ عمودی dy</span><strong dir="ltr">{F(vec.dy)}</strong></div>
                  <div><span>اندازهٔ بردار |v|</span><strong dir="ltr">{F(vec.magnitude)}</strong></div>
                  <div><span>جهت θ</span><strong dir="ltr">{F(vec.direction, 1)}°</strong></div>
                </div>
                <div className="coords-row">
                  <span dir="ltr">P({F(vecP.x, 1)}, {F(vecP.y, 1)})</span>
                  <span dir="ltr">Q({F(vecQ.x, 1)}, {F(vecQ.y, 1)})</span>
                </div>
                <p className="hint-text">جهت: {describeDirection(vec.dx, vec.dy, vec.magnitude)} • اندازه و جهت از رابطه‌های <MathText tex="|\\vec{v}| = \\sqrt{dx^2 + dy^2}" /> و <MathText tex="\\theta = \\operatorname{atan2}(dy, dx)" /> حساب می‌شوند.</p>
              </section>
              <section className="card">
                <div className="card-title-row"><h2><Activity size={18} /> تغییر عددی بردار</h2></div>
                <NumberSlider
                  label="مؤلفهٔ افقی dx" value={vec.dx} min={-20} max={20} step={0.5} digits={2} resetValue={3} persian compact
                  hint="مؤلفهٔ افقی میتواند منفی، صفر یا مثبت باشد. با تغییر آن، نقطهٔ Q افقی جابه‌جا می‌شود و نقطهٔ P ثابت می‌ماند."
                  onChange={(value) => setGeo({ vector: { P: vecP, Q: clampWorld({ x: vecP.x + value, y: vecQ.y }) } })}
                />
                <NumberSlider
                  label="مؤلفهٔ عمودی dy" value={vec.dy} min={-20} max={20} step={0.5} digits={2} resetValue={2} persian compact
                  hint="مؤلفهٔ عمودی میتواند منفی، صفر یا مثبت باشد. با تغییر آن، نقطهٔ Q عمودی جابه‌جا می‌شود و نقطهٔ P ثابت می‌ماند."
                  onChange={(value) => setGeo({ vector: { P: vecP, Q: clampWorld({ x: vecQ.x, y: vecP.y + value }) } })}
                />
                <NumberSlider
                  label="اندازهٔ بردار |v|" value={vec.magnitude} min={0} max={40} step={0.1} digits={2} resetValue={Math.hypot(3, 2)} persian compact
                  hint="طول بردار همیشه نامنفی است. با تغییر اندازه، جهت ثابت می‌ماند."
                  onChange={(value) => setGeo({ vector: { P: vecP, Q: clampWorld(pointFromVector(vecP, value, vec.direction)) } })}
                />
                <NumberSlider
                  label="جهت بردار θ (درجه)" value={vec.direction} min={-180} max={180} step={5} digits={1} resetValue={0} persian compact
                  hint="زاویهٔ علامت‌دار از محور x مثبت و در خلاف جهت عقربه‌های ساعت؛ منفی یعنی ساعتگرد. با تغییر جهت، اندازه ثابت می‌ماند."
                  onChange={(deg) => setGeo({ vector: { P: vecP, Q: clampWorld(pointFromVector(vecP, vec.magnitude, deg)) } })}
                />
                <div className="formula-inline">
                  <MathText tex="\\vec{v} = \\overrightarrow{PQ} = (dx,\\; dy)" />
                  <MathText tex="\\tan\\theta = \\dfrac{dy}{dx}" />
                </div>
                <p className="hint-text">خط‌چین‌های نارنجی، مؤلفهٔ افقی (dx) و مؤلفهٔ عمودی (dy) را نشان می‌دهند. پیکان از P به Q است؛ اگر Q را از P بگذرانی، جهت بردار ۱۸۰ درجه می‌چرخد و مؤلفه‌ها علامت عوض می‌کنند.</p>
              </section>
            </>
          )}
          {(geo.shape === 'parallel' || geo.shape === 'perpendicular') && perpInfo && (
            <section className="card measure-card">
              <div className="card-title-row"><h2><Workflow size={18} /> رابطه خط‌ها</h2><span className="badge badge-ok">پویا</span></div>
              <div className="line-equations">
                <div><span>خط AB</span><MathText expr={perpInfo.baseExpr} /></div>
                <div><span>{geo.shape === 'parallel' ? 'خط موازی از C' : 'خط عمود از C'}</span><MathText expr={geo.shape === 'parallel' ? perpInfo.parallelExpr : perpInfo.perpExpr} /></div>
              </div>
              <div className="measure-grid">
                <div><span>شیب خط AB</span><strong>{perpInfo.baseSlopeText}</strong></div>
                <div><span>{geo.shape === 'parallel' ? 'فاصله دو خط موازی' : 'فاصله C تا خط AB'}</span><strong>{F(perpInfo.dist)}</strong></div>
              </div>
              {geo.shape === 'perpendicular' && (
                <div className="coords-row">
                  <span dir="ltr">H({F(perpInfo.foot.x, 2)}, {F(perpInfo.foot.y, 2)})</span>
                </div>
              )}
              <p className="hint-text">
                {geo.shape === 'parallel'
                  ? 'خطوط موازی شیب یکسان دارند و هیچ‌گاه یکدیگر را قطع نمی‌کنند. نقطه C را بکش؛ خط موازی همیشه موازی خط AB می‌ماند.'
                  : 'خط عمود بر خط AB، شیبی منفیِ وارون شیب AB دارد؛ ضرب دو شیب ۱− می‌شود. پای عمود H را ببین.'}
              </p>
            </section>
          )}
          {geo.shape === 'parallel' && !perpInfo && (
            <section className="card"><div className="warning-banner"><Info size={17} /><span>نقاط A و B یکی هستند؛ برای ساختن خط، آن‌ها را از هم جدا کن.</span></div></section>
          )}
          {geo.shape === 'perpendicular' && !perpInfo && (
            <section className="card"><div className="warning-banner"><Info size={17} /><span>نقاط A و B یکی هستند؛ برای ساختن خط، آن‌ها را از هم جدا کن.</span></div></section>
          )}
          {geo.shape === 'multi' && (
            <>
              <section className="card measure-card multi-panel">
                <div className="card-title-row">
                  <h2><Layers size={18} /> چند شکل با هم</h2>
                  <span className="badge badge-ok">{F(sel.length, 0)} از {F(objects.length, 0)} انتخاب شده</span>
                </div>
                <div className="multi-actions" role="toolbar" aria-label="عمل‌های شکل‌های انتخاب‌شده">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSel(objects.map((o) => o.id))} disabled={!objects.length}>
                    انتخاب همه
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSel([])} disabled={!sel.length}>
                    <X size={15} /> لغو انتخاب
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => copySelected()} disabled={!sel.length}>
                    <Copy size={15} /> کپی
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={cutSelected} disabled={!sel.length}>
                    <Scissors size={15} /> کات
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={pasteClipboard} disabled={!clipboard || !clipboard.length}>
                    <ClipboardPaste size={15} /> چسباندن
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteSelected()} disabled={!sel.length}>
                    <Trash2 size={15} /> حذف انتخاب
                  </button>
                </div>
                <div className="measure-grid">
                  <div><span>شکل‌های روی بوم</span><strong>{F(objects.length, 0)}</strong></div>
                  <div><span>شکل‌های انتخاب‌شده</span><strong>{F(sel.length, 0)}</strong></div>
                  <div><span>مجموع مساحت‌ها</span><strong>{F(multiSummary.area)}</strong></div>
                  <div><span>مجموع محیط‌ها و طول‌ها</span><strong>{F(multiSummary.perimeter)}</strong></div>
                </div>
                <p className="hint-text">
                  برای انتخاب چند شکل با هم، روی پس‌زمینه بکش تا کادر انتخاب رسم شود، یا با نگه داشتن Shift روی شکل‌ها بزن.
                  برای جابه‌جایی، شکل‌های انتخاب‌شده را بکش؛ برای تغییر رأس‌ها، نقطه‌های آبی را بکش.
                  کلیدها: <span dir="ltr">Ctrl+C</span> کپی، <span dir="ltr">Ctrl+X</span> کات، <span dir="ltr">Ctrl+V</span> چسباندن، <span dir="ltr">Delete</span> حذف، <span dir="ltr">Esc</span> لغو انتخاب.
                  برای جابه‌جایی نمای بوم، Shift را نگه دار و پس‌زمینه را بکش.
                </p>
              </section>
              <section className="card">
                <div className="card-title-row"><h3>فهرست شکل‌ها</h3><span className="badge badge-neutral">{F(objects.length, 0)} شکل</span></div>
                {objects.length === 0 ? (
                  <p className="hint-text">هنوز شکلی روی بوم نیست. از نوار «افزودن شکل» بالای بوم، مثلث، مستطیل، دایره، پاره‌خط یا بردار اضافه کن.</p>
                ) : (
                  <div className="multi-list">
                    {objects.map((obj, i) => (
                      <div key={obj.id} className={`multi-list-row ${selSet.has(obj.id) ? 'active' : ''}`}>
                        <label className="multi-list-check">
                          <input type="checkbox" checked={selSet.has(obj.id)} onChange={() => toggleSelect(obj.id, true)} aria-label={`انتخاب ${OBJECT_KIND_LABELS[obj.kind]} ${F(i + 1, 0)}`} />
                          <span>{OBJECT_KIND_LABELS[obj.kind]} {F(i + 1, 0)}</span>
                        </label>
                        <span className="hint-text multi-list-meta">
                          {obj.kind === 'rectangle' ? 'مستطیل' : obj.kind === 'circle' ? `شعاع ${F(objectRadius(obj), 2)}` : obj.kind === 'vector' ? `بردار (${F(obj.points[1].x - obj.points[0].x, 1)}، ${F(obj.points[1].y - obj.points[0].y, 1)})` : obj.kind === 'segment' ? `طول ${F(objectMetrics(obj).perimeter, 2)}` : `مساحت ${F(objectMetrics(obj).area ?? 0, 2)}`}
                        </span>
                        <button type="button" className="icon-btn icon-btn-bordered" onClick={() => deleteSelected([obj.id])} title="حذف این شکل" aria-label={`حذف ${OBJECT_KIND_LABELS[obj.kind]} ${F(i + 1, 0)}`}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
          <details className="card tips-card geo-tips">
            <summary><Info size={17} /> راهنمای آزمایش</summary>
            <ul className="tips-list">
              <li>هر نقطه را با انگشت، ماوس یا قلم بکش؛ محاسبه‌ها همان لحظه تغییر می‌کنند.</li>
              <li>در مثلث، مجموع زاویه‌ها همیشه ۱۸۰ درجه می‌ماند؛ حتی وقتی رأس‌ها را جابه‌جا می‌کنی.</li>
              <li>قطر و محیط و مساحت دایره از شعاع محاسبه می‌شوند؛ عددها گرد شده‌اند.</li>
              <li>برای جابه‌جایی نمای بوم، پس‌زمینه را بکش؛ با «تناسب با شکل» همهٔ شکل‌ها در صفحه جا می‌شوند.</li>
            </ul>
          </details>
        </aside>
      </div>
    </div>
  );
}
