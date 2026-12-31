import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
  MousePointer2, Pen, Highlighter, Eraser, Type, Slash, Square, Circle as CircleIcon,
  Undo2, Redo2, Trash2, Image as ImageIcon, FileUp, Download, Eye, EyeOff,
  ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Copy, Layers, Sigma, Check, X, Grid3X3, Eraser as ClearIcon, Plus,
  ZoomIn, ZoomOut, Maximize, Minimize, Scale, Shapes, LineChart, Box, RotateCcw, FlaskConical, Palette, Play,
  Bot, BookOpen, FolderOpen, Settings as SettingsIcon, Pin, PinOff, PenLine, Info, Move,
  ChevronsRight, ChevronsLeft, Scissors, ClipboardPaste
} from 'lucide-react';
import { cloneForClipboard, elementsInBox, normalizeRect, pasteElements } from '../../lib/boardSelection';
import { useApp } from '../../context';
import type { AppState, BoardBackground, BoardElement, BoardPage, GeometryShape, SolidKind, TransformKind, AnimationTemplateId } from '../../types';
import { uid } from '../../lib/defaults';
import { expressionToTex, mathErrorMessage, renderKatex } from '../../lib/coreMath';
import { equationToTex, solveEquation, type Solution } from '../../lib/algebra';
import { distancePointToLine, type Point } from '../../lib/geometry';
import { MathText } from '../../components/MathText';
import { HandwritingPad } from '../lab/HandwritingPad';
import {
  activeBoardPage, createBoardPage, duplicateBoardPage, faDigits, pageTitle, patchActiveElements
} from '../../lib/boardPages';
import {
  FIRST_PDF_PAGE, clampPdfPage, fitImageSize, lastPdfPage, resizeImageBox, scaleImageBox, stepPdfPage, type Box as FileBox
} from '../../lib/boardFiles';
import { getBoardPdf, saveBoardPdf } from '../../lib/storage';
import { TEXT_LINE_HEIGHT, layoutBoardText, textWrapWidth, wrapBoardText } from '../../lib/boardText';

type Tool = 'select' | 'pen' | 'highlighter' | 'eraser' | 'text' | 'line' | 'rect' | 'ellipse';
type LeftCat = 'draw' | 'expressions' | 'algebra' | 'geometry' | 'graphs' | 'three' | 'transforms' | 'mathlab';
type RightCat = 'layers' | 'pages' | 'props' | 'animation' | 'assistant' | 'library' | 'projects' | 'settings';

const BOARD_W = 1200;
const BOARD_H = 720;
// Narrow phones, plus phones turned to landscape (wide but short). The same query is used in
// styles.css so the drawers, bottom toolbar and board fit follow the phone's rotation.
const MOBILE_QUERY = '(max-width: 820px), (orientation: landscape) and (max-height: 540px) and (max-width: 1024px)';
const TOOL_LABELS: Record<Tool, string> = {
  select: 'انتخاب و جابه‌جایی', pen: 'قلم', highlighter: 'هایلایت', eraser: 'پاک‌کن',
  text: 'متن', line: 'پاره‌خط', rect: 'مستطیل', ellipse: 'دایره'
};
const TOOL_ICONS: Record<Tool, typeof Pen> = {
  select: MousePointer2, pen: Pen, highlighter: Highlighter, eraser: Eraser,
  text: Type, line: Slash, rect: Square, ellipse: CircleIcon
};
const ELEMENT_LABELS: Record<BoardElement['type'], string> = {
  path: 'خط آزاد', line: 'پاره‌خط', rect: 'مستطیل', ellipse: 'دایره', text: 'متن', formula: 'فرمول', image: 'تصویر'
};
const SWATCHES = ['#1e293b', '#4338ca', '#0d9488', '#dc2626', '#d97706', '#7c3aed', '#facc15', '#ec4899'];

const LEFT_CATS: { id: LeftCat; label: string; icon: typeof Pen }[] = [
  { id: 'draw', label: 'ابزارهای رسم', icon: Pen },
  { id: 'expressions', label: 'عبارت‌های ریاضی', icon: Sigma },
  { id: 'algebra', label: 'جبر و معادله', icon: Scale },
  { id: 'geometry', label: 'ابزارهای هندسه', icon: Shapes },
  { id: 'graphs', label: 'نمودارها', icon: LineChart },
  { id: 'three', label: 'فضای سه‌بعدی', icon: Box },
  { id: 'transforms', label: 'تبدیل‌های هندسی', icon: RotateCcw },
  { id: 'mathlab', label: 'آزمایشگاه ریاضی', icon: FlaskConical }
];

const RIGHT_CATS: { id: RightCat; label: string; icon: typeof Pen }[] = [
  { id: 'layers', label: 'مدیریت اشیا و لایه‌ها', icon: Layers },
  { id: 'pages', label: 'صفحه‌های تخته', icon: Copy },
  { id: 'props', label: 'تنظیمات اشکال و عبارت‌ها', icon: Palette },
  { id: 'animation', label: 'کنترل انیمیشن', icon: Play },
  { id: 'assistant', label: 'دستیار هوشمند', icon: Bot },
  { id: 'library', label: 'کتابخانه ریاضی', icon: BookOpen },
  { id: 'projects', label: 'مدیریت پروژه‌ها', icon: FolderOpen },
  { id: 'settings', label: 'تنظیمات تخته', icon: SettingsIcon }
];

const GEOMETRY_SHAPES: { id: GeometryShape; label: string }[] = [
  { id: 'triangle', label: 'مثلث پویا' }, { id: 'circle', label: 'دایره' },
  { id: 'parallel', label: 'خط موازی' }, { id: 'perpendicular', label: 'خط عمود' }
];
const TRANSFORM_QUICK: { id: TransformKind; label: string }[] = [
  { id: 'rotateAny', label: 'دوران حول مرکز دلخواه' }, { id: 'central', label: 'تقارن مرکزی' },
  { id: 'reflectAxis', label: 'تقارن نسبت به خط قائم' }, { id: 'translateVec', label: 'انتقال با بردار' },
  { id: 'scale', label: 'بزرگ‌نمایی / کوچک‌نمایی' }, { id: 'rotate90', label: 'دوران ۹۰° حول مبدأ' },
  { id: 'reflectX', label: 'تقارن نسبت به محور xها' }, { id: 'origin', label: 'تقارن نسبت به مبدأ' }
];
const SOLIDS: { id: SolidKind; label: string }[] = [
  { id: 'cube', label: 'مکعب' }, { id: 'cuboid', label: 'مکعب مستطیل' }, { id: 'prism', label: 'منشور مثلثی' },
  { id: 'pyramid', label: 'هرم' }, { id: 'cylinder', label: 'استوانه' }, { id: 'cone', label: 'مخروط' }, { id: 'sphere', label: 'کره' }
];
const ANIMATION_TEMPLATES: { id: AnimationTemplateId; label: string }[] = [
  { id: 'equation', label: 'حل معادله' }, { id: 'squareIdentity', label: 'اتحاد مربع' }, { id: 'factoring', label: 'تجزیه با کاشی' },
  { id: 'reflect', label: 'تقارن' }, { id: 'rotate', label: 'دوران' }, { id: 'translate', label: 'انتقال' }
];
const FORMULA_EXAMPLES = ['(x + 1)^2', '2/3 + 1/6', 'sqrt(2)', '2x + 3 = 11'];
const GRAPH_EXAMPLES = ['x^2', '2*x + 1', 'sin(x)', 'abs(x)'];

interface WorkspacePrefs {
  leftOpen: boolean;
  rightOpen: boolean;
  leftWidth: number;
  rightWidth: number;
  pinned: boolean;
  leftCat: LeftCat | null;
  rightCat: RightCat | null;
  zoom: number;
}
const PREFS_KEY = 'riazi.workspace.layout.v1';
const DEFAULT_PREFS: WorkspacePrefs = {
  leftOpen: false, rightOpen: false, leftWidth: 296, rightWidth: 316, pinned: true,
  leftCat: 'draw', rightCat: 'layers', zoom: 1
};

function loadPrefs(): WorkspacePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<WorkspacePrefs>;
    return {
      leftOpen: parsed.leftOpen === true,
      rightOpen: parsed.rightOpen === true,
      leftWidth: typeof parsed.leftWidth === 'number' ? Math.max(220, Math.min(460, parsed.leftWidth)) : DEFAULT_PREFS.leftWidth,
      rightWidth: typeof parsed.rightWidth === 'number' ? Math.max(220, Math.min(460, parsed.rightWidth)) : DEFAULT_PREFS.rightWidth,
      pinned: parsed.pinned !== false,
      leftCat: LEFT_CATS.some((c) => c.id === parsed.leftCat) ? parsed.leftCat as LeftCat : 'draw',
      rightCat: RIGHT_CATS.some((c) => c.id === parsed.rightCat) ? parsed.rightCat as RightCat : 'layers',
      zoom: typeof parsed.zoom === 'number' ? Math.max(0.6, Math.min(2.6, parsed.zoom)) : 1
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function elementSnippet(el: BoardElement): string {
  if (el.type === 'text') return (el.text ?? '').slice(0, 26) || 'متن';
  if (el.type === 'formula') return (el.expr ?? '').slice(0, 28) || 'فرمول';
  if (el.type === 'image') return el.pdfId ? `PDF صفحه ${faDigits(el.pdfPage ?? 1)} از ${faDigits(el.pdfPages ?? 1)}` : 'تصویر واردشده';
  return ELEMENT_LABELS[el.type];
}

function hitElement(el: BoardElement, p: Point, tolerance = 12): boolean {
  const x = el.x ?? 0;
  const y = el.y ?? 0;
  switch (el.type) {
    case 'path': {
      const pts = el.points ?? [];
      for (let i = 1; i < pts.length; i++) {
        if (distancePointToLine(p, pts[i - 1], pts[i]) <= Math.max(tolerance, el.strokeWidth)) return true;
      }
      return false;
    }
    case 'line':
      return distancePointToLine(p, { x, y }, { x: el.x2 ?? 0, y: el.y2 ?? 0 }) <= Math.max(tolerance, el.strokeWidth);
    case 'rect':
      return p.x >= x - tolerance && p.x <= x + (el.w ?? 0) + tolerance && p.y >= y - tolerance && p.y <= y + (el.h ?? 0) + tolerance;
    case 'ellipse': {
      const rx = Math.max(5, el.w ?? 10);
      const ry = Math.max(5, el.h ?? 10);
      const nx = (p.x - (x + rx)) / (rx + tolerance);
      const ny = (p.y - (y + ry)) / (ry + tolerance);
      return nx * nx + ny * ny <= 1;
    }
    case 'text': {
      const layout = layoutBoardText(el);
      return p.x >= layout.boxLeft - tolerance && p.x <= layout.boxRight + tolerance &&
        p.y >= layout.boxTop - tolerance && p.y <= layout.boxBottom + tolerance;
    }
    case 'formula':
      return p.x >= x - tolerance && p.x <= x + 250 && p.y >= y - 20 && p.y <= y + 76;
    case 'image':
      return p.x >= x && p.x <= x + (el.w ?? 0) && p.y >= y && p.y <= y + (el.h ?? 0);
    default:
      return false;
  }
}

interface BoardPdfPageLike {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: Record<string, unknown>) => { promise: Promise<void> };
}

interface BoardPdfDocLike {
  numPages: number;
  getPage: (n: number) => Promise<BoardPdfPageLike>;
  loadingTask?: { destroy?: () => Promise<void> | void };
}

/** Render one page of a stored board PDF to a PNG data URL. */
async function renderBoardPdfPage(pdfId: string, pageNumber: number, scale = 1.6): Promise<{ src: string; width: number; height: number; pages: number }> {
  const record = await getBoardPdf(pdfId);
  if (!record) throw new Error('PDF_NOT_FOUND');
  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('../../lib/pdfWorker');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  // pdfjs transfers the buffer to its worker; pass a copy so the stored record stays usable.
  const data = record.data.slice(0);
  const pdf = (await pdfjs.getDocument({ data }).promise) as unknown as BoardPdfDocLike;
  try {
    const page = await pdf.getPage(clampPdfPage(pageNumber, pdf.numPages));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return { src: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height, pages: pdf.numPages };
  } finally {
    try { void pdf.loadingTask?.destroy?.(); } catch { /* ignore */ }
  }
}

function shifted(el: BoardElement, dx: number, dy: number): BoardElement {
  const next: BoardElement = { ...el };
  switch (el.type) {
    case 'path':
      next.points = (el.points ?? []).map((p) => ({ x: p.x + dx, y: p.y + dy }));
      break;
    case 'line':
      next.x = (el.x ?? 0) + dx; next.y = (el.y ?? 0) + dy;
      next.x2 = (el.x2 ?? 0) + dx; next.y2 = (el.y2 ?? 0) + dy;
      break;
    default:
      next.x = (el.x ?? 0) + dx; next.y = (el.y ?? 0) + dy;
  }
  return next;
}

const BOARD_BACKGROUNDS: { id: BoardBackground; label: string }[] = [
  { id: 'grid', label: 'شبکه' }, { id: 'dots', label: 'نقطه‌ای' }, { id: 'ruled', label: 'خط‌دار' }, { id: 'plain', label: 'ساده' }
];

/** Small scaled preview of a page for the pages list. */
function PagePreview({ page }: { page: BoardPage }) {
  const visible = (page.elements ?? []).filter((el) => el.visible !== false);
  return (
    <svg viewBox={`0 0 ${BOARD_W} ${BOARD_H}`} className="page-preview-svg" aria-hidden="true">
      <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="#ffffff" />
      {visible.map((el) => {
        switch (el.type) {
          case 'path':
            return <polyline key={el.id} points={(el.points ?? []).map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={el.color} strokeWidth={el.strokeWidth} strokeOpacity={el.opacity ?? 1} strokeLinecap="round" />;
          case 'line':
            return <line key={el.id} x1={el.x ?? 0} y1={el.y ?? 0} x2={el.x2 ?? 0} y2={el.y2 ?? 0} stroke={el.color} strokeWidth={el.strokeWidth} strokeLinecap="round" />;
          case 'rect':
            return <rect key={el.id} x={el.x ?? 0} y={el.y ?? 0} width={el.w ?? 0} height={el.h ?? 0} rx={10} fill={el.color} fillOpacity={0.12} stroke={el.color} strokeWidth={el.strokeWidth} />;
          case 'ellipse':
            return <ellipse key={el.id} cx={(el.x ?? 0) + (el.w ?? 10)} cy={(el.y ?? 0) + (el.h ?? 10)} rx={Math.max(1, el.w ?? 10)} ry={Math.max(1, el.h ?? 10)} fill={el.color} fillOpacity={0.12} stroke={el.color} strokeWidth={el.strokeWidth} />;
          case 'text': {
            const layout = layoutBoardText(el);
            return (
              <g key={el.id}>
                {layout.lines.map((line, i) => (
                  <text key={i} x={el.x ?? 0} y={(el.y ?? 0) + i * layout.lineHeight} fill={el.color} fontSize={layout.fontSize} fontWeight={700} fontFamily="Vazirmatn, Tahoma, sans-serif" textAnchor="start" style={{ direction: 'rtl' }}>{line || ' '}</text>
                ))}
              </g>
            );
          }
          case 'formula':
            return <text key={el.id} x={el.x ?? 0} y={(el.y ?? 0) + (el.fontSize ?? 54) * 0.6} fill={el.color} fontSize={el.fontSize ?? 54} fontFamily="Vazirmatn, Tahoma, sans-serif">{el.expr}</text>;
          case 'image':
            return <image key={el.id} href={el.src} x={el.x ?? 0} y={el.y ?? 0} width={el.w ?? 100} height={el.h ?? 100} preserveAspectRatio="xMidYMid meet" />;
          default:
            return null;
        }
      })}
    </svg>
  );
}

export function BoardTab() {
  const { state, update, notify, projectVersion, goToTab, addBoardFormula, animateEquation, saveProjectAs, openConceptAnimation } = useApp();
  const board = state.board;
  const boardRef = useRef(board);
  boardRef.current = board;
  const stateRef = useRef(state);
  stateRef.current = state;
  const activePage = activeBoardPage(board);
  const pageElements = activePage.elements;
  const pages = board.pages;
  const pageIndex = Math.max(0, pages.findIndex((page) => page.id === activePage.id));
  const elementsRef = useRef<BoardElement[]>(pageElements);
  elementsRef.current = pageElements;
  const pastRef = useRef<BoardElement[][]>([]);
  const futureRef = useRef<BoardElement[][]>([]);

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#1e293b');
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [textValue, setTextValue] = useState('');
  const [formulaInput, setFormulaInput] = useState('(x + 1)^2');
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [clipboardCount, setClipboardCount] = useState(0);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingFormula, setEditingFormula] = useState<{ id: string; value: string; tex: boolean; error: string | null } | null>(null);
  const [draft, setDraft] = useState<BoardElement | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [historyTick, setHistoryTick] = useState(0);
  const [layerWidth, setLayerWidth] = useState(900);
  const [hwOpen, setHwOpen] = useState(false);

  // Workspace layout preferences (collapsed by default, saved on this device).
  const [prefs, setPrefs] = useState<WorkspacePrefs>(() => loadPrefs());
  const [mobile, setMobile] = useState<boolean>(() => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches);
  const leftOpen = prefs.leftOpen;
  const rightOpen = prefs.rightOpen;
  const pinned = prefs.pinned;
  const zoom = prefs.zoom;
  const setLayout = useCallback((patch: Partial<WorkspacePrefs>) => setPrefs((prev) => ({ ...prev, ...patch })), []);
  useEffect(() => {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* layout prefs are best effort */ }
  }, [prefs]);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener?.('change', onChange);
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    return () => {
      mq.removeEventListener?.('change', onChange);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
    };
  }, []);

  // Quick tools in the drawers.
  const [quickEq, setQuickEq] = useState('2x + 3 = 11');
  const [quickSolution, setQuickSolution] = useState<Solution | null>(null);
  const [quickEqError, setQuickEqError] = useState<string | null>(null);
  const [quickFn, setQuickFn] = useState('x^2');
  const [assistantPrompt, setAssistantPrompt] = useState('');
  const [fullscreen, setFullscreen] = useState(false);

  const svgRef = useRef<SVGSVGElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const formulaInputRef = useRef<HTMLInputElement>(null);
  const drawRef = useRef<{ mode: 'draw' | 'shape'; start: Point; pointerId: number } | null>(null);
  const eraseRef = useRef(false);
  const dragRef = useRef<{ ids: string[]; start: Point; originalAll: BoardElement[]; originals: BoardElement[]; moved: boolean } | null>(null);
  const marqueeRef = useRef<{ start: Point; current: Point; additive: boolean; base: string[] } | null>(null);
  const clipboardRef = useRef<BoardElement[]>([]);
  const editingRef = useRef<{ id: string; isNew: boolean } | null>(null);
  const formulaEditRef = useRef<{ id: string; tex: boolean } | null>(null);
  const selectedIdsRef = useRef<string[]>([]);
  selectedIdsRef.current = selectedIds;
  const resizeRef = useRef<{ side: 'left' | 'right'; startX: number; startWidth: number } | null>(null);
  const imageResizeRef = useRef<{ id: string; original: BoardElement; originalAll: BoardElement[]; aspect: number; start: Point; moved: boolean } | null>(null);
  const pdfRenderTokenRef = useRef(0);

  const selectedId = selectedIds.length === 1 ? selectedIds[0] : null;
  const selected = selectedId ? (pageElements.find((el) => el.id === selectedId) ?? null) : null;
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const openLeft = (cat: LeftCat) => setLayout({ leftOpen: true, leftCat: cat });
  const openRight = (cat: RightCat) => setLayout({ rightOpen: true, rightCat: cat });
  const closeDrawers = () => setLayout({ leftOpen: false, rightOpen: false });

  const applyElements = useCallback((next: BoardElement[]) => {
    elementsRef.current = next;
    boardRef.current = patchActiveElements(boardRef.current, next);
    update({ board: boardRef.current });
  }, [update]);

  const commit = useCallback((next: BoardElement[]) => {
    pastRef.current.push(elementsRef.current);
    if (pastRef.current.length > 60) pastRef.current.shift();
    futureRef.current = [];
    applyElements(next);
    setHistoryTick((t) => t + 1);
  }, [applyElements]);

  const undo = useCallback(() => {
    const previous = pastRef.current.pop();
    if (!previous) return;
    futureRef.current.push(elementsRef.current);
    applyElements(previous);
    setHistoryTick((t) => t + 1);
    setSelectedIds((ids) => ids.filter((id) => previous.some((el) => el.id === id)));
  }, [applyElements]);

  // ---------- multi-selection: copy / cut / paste / delete ----------
  const setSelection = useCallback((ids: string[]) => {
    selectedIdsRef.current = ids;
    setSelectedIds(ids);
  }, []);

  const deleteSelection = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (!ids.length) return;
    commit(elementsRef.current.filter((el) => !ids.includes(el.id)));
    setSelection([]);
  }, [commit, setSelection]);

  const copySelection = useCallback(() => {
    const ids = selectedIdsRef.current;
    const picked = elementsRef.current.filter((el) => ids.includes(el.id));
    if (!picked.length) return;
    clipboardRef.current = cloneForClipboard(picked);
    setClipboardCount(clipboardRef.current.length);
    notify(`${faDigits(picked.length)} شیء کپی شد.`, 'success');
  }, [notify]);

  const cutSelection = useCallback(() => {
    const ids = selectedIdsRef.current;
    const picked = elementsRef.current.filter((el) => ids.includes(el.id));
    if (!picked.length) return;
    clipboardRef.current = cloneForClipboard(picked);
    setClipboardCount(clipboardRef.current.length);
    commit(elementsRef.current.filter((el) => !ids.includes(el.id)));
    setSelection([]);
    notify(`${faDigits(picked.length)} شیء برش خورد.`, 'success');
  }, [commit, notify, setSelection]);

  const pasteClipboard = useCallback(() => {
    if (!clipboardRef.current.length) return;
    const pasted = pasteElements(clipboardRef.current, 30, 30, () => uid('el'));
    commit([...elementsRef.current, ...pasted]);
    setSelection(pasted.map((el) => el.id));
    notify(`${faDigits(pasted.length)} شیء چسبانده شد.`, 'success');
  }, [commit, notify, setSelection]);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(elementsRef.current);
    applyElements(next);
    setHistoryTick((t) => t + 1);
  }, [applyElements]);

  // Reset undo history when another project is loaded or a new project starts.
  useEffect(() => {
    pastRef.current = [];
    futureRef.current = [];
    dragRef.current = null;
    drawRef.current = null;
    marqueeRef.current = null;
    editingRef.current = null;
    formulaEditRef.current = null;
    setEditingFormula(null);
    setMarquee(null);
    setEditingTextId(null);
    setSelection([]);
    setDraft(null);
    setHistoryTick((t) => t + 1);
  }, [projectVersion, setSelection]);

  // ---------- pages (each page has its own elements) ----------
  const resetTransient = useCallback(() => {
    pastRef.current = [];
    futureRef.current = [];
    dragRef.current = null;
    drawRef.current = null;
    marqueeRef.current = null;
    editingRef.current = null;
    formulaEditRef.current = null;
    setEditingFormula(null);
    setMarquee(null);
    setEditingTextId(null);
    setSelection([]);
    setDraft(null);
    setHistoryTick((t) => t + 1);
  }, [setSelection]);

  const moveBoardTo = useCallback((next: typeof board) => {
    boardRef.current = next;
    update({ board: next });
  }, [update]);

  const switchPage = useCallback((id: string) => {
    const current = boardRef.current;
    if (id === current.activePageId || !current.pages.some((page) => page.id === id)) return;
    moveBoardTo({ ...current, activePageId: id });
    resetTransient();
  }, [moveBoardTo, resetTransient]);

  const switchPageBy = useCallback((delta: number) => {
    const current = boardRef.current;
    const index = current.pages.findIndex((page) => page.id === current.activePageId);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= current.pages.length) return;
    switchPage(current.pages[target].id);
  }, [switchPage]);

  const addPage = useCallback(() => {
    const current = boardRef.current;
    const page = createBoardPage(pageTitle(current.pages.length + 1));
    moveBoardTo({ ...current, pages: [...current.pages, page], activePageId: page.id });
    resetTransient();
    notify(`«${page.title}» ساخته شد و باز شد.`, 'success');
  }, [moveBoardTo, notify, resetTransient]);

  const duplicatePageById = useCallback((id: string) => {
    const current = boardRef.current;
    const index = current.pages.findIndex((page) => page.id === id);
    if (index < 0) return;
    const copy = duplicateBoardPage(current.pages[index], `${current.pages[index].title} (رونوشت)`);
    const nextPages = [...current.pages];
    nextPages.splice(index + 1, 0, copy);
    moveBoardTo({ ...current, pages: nextPages, activePageId: copy.id });
    resetTransient();
    notify(`«${copy.title}» ساخته شد.`, 'success');
  }, [moveBoardTo, notify, resetTransient]);

  const removePage = useCallback((id: string) => {
    const current = boardRef.current;
    if (current.pages.length <= 1) { notify('تخته باید دست‌کم یک صفحه داشته باشد.', 'info'); return; }
    const index = current.pages.findIndex((page) => page.id === id);
    if (index < 0) return;
    const target = current.pages[index];
    if (target.elements.length > 0 && !window.confirm(`«${target.title}» با ${faDigits(target.elements.length)} شیء حذف شود؟ صفحه‌های دیگر می‌مانند.`)) return;
    const nextPages = current.pages.filter((page) => page.id !== id);
    const wasActive = current.activePageId === id;
    const nextActive = wasActive ? nextPages[Math.min(index, nextPages.length - 1)].id : current.activePageId;
    moveBoardTo({ ...current, pages: nextPages, activePageId: nextActive });
    if (wasActive) resetTransient();
    notify(`«${target.title}» حذف شد.`, 'info');
  }, [moveBoardTo, notify, resetTransient]);

  const movePage = useCallback((id: string, direction: 'up' | 'down') => {
    const current = boardRef.current;
    const index = current.pages.findIndex((page) => page.id === id);
    if (index < 0) return;
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= current.pages.length) return;
    const nextPages = [...current.pages];
    [nextPages[index], nextPages[target]] = [nextPages[target], nextPages[index]];
    moveBoardTo({ ...current, pages: nextPages });
  }, [moveBoardTo]);

  const renamePage = useCallback((id: string, title: string) => {
    const current = boardRef.current;
    moveBoardTo({ ...current, pages: current.pages.map((page) => (page.id === id ? { ...page, title } : page)) });
  }, [moveBoardTo]);

  // Keep the HTML formula overlay at the same scale as the SVG viewBox (zoom-aware).
  useEffect(() => {
    const node = layerRef.current;
    if (!node) return;
    const measure = () => setLayerWidth(node.clientWidth || 900);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Track full-screen state for the toolbar button.
  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Panel width dragging.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const r = resizeRef.current;
      if (!r) return;
      const delta = r.side === 'right' ? r.startX - e.clientX : e.clientX - r.startX;
      const width = Math.round(clamp(r.startWidth + delta, 220, 460));
      setPrefs((prev) => ({ ...prev, [r.side === 'right' ? 'rightWidth' : 'leftWidth']: width }));
    };
    const onUp = () => { resizeRef.current = null; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const toWorld = useCallback((clientX: number, clientY: number): Point => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: clamp(((clientX - rect.left) / rect.width) * BOARD_W, 0, BOARD_W),
      y: clamp(((clientY - rect.top) / rect.height) * BOARD_H, 0, BOARD_H)
    };
  }, []);

  const chooseTool = (next: Tool) => {
    setTool(next);
    if (next === 'pen') { setColor('#1e293b'); setStrokeWidth(4); }
    if (next === 'highlighter') { setColor('#facc15'); setStrokeWidth(24); }
    if (next === 'line' || next === 'rect' || next === 'ellipse') setStrokeWidth(4);
  };

  // Window-level dragging works for both SVG shapes and HTML formula cards.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const p = toWorld(e.clientX, e.clientY);
      const dx = p.x - drag.start.x;
      const dy = p.y - drag.start.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      drag.moved = true;
      const origins = new Map(drag.originals.map((el) => [el.id, el]));
      applyElements(elementsRef.current.map((el) => {
        const origin = origins.get(el.id);
        return origin ? shifted(origin, dx, dy) : el;
      }));
    };
    const onUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.moved) {
        pastRef.current.push(drag.originalAll);
        if (pastRef.current.length > 60) pastRef.current.shift();
        futureRef.current = [];
        setHistoryTick((t) => t + 1);
      }
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [applyElements, toWorld]);

  const zoomBy = useCallback((delta: number) => {
    setPrefs((prev) => ({ ...prev, zoom: Math.round(clamp(prev.zoom + delta, 0.6, 2.6) * 100) / 100 }));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable));
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (e.altKey && !mod && (key === '1' || key === '2')) {
        e.preventDefault();
        setPrefs((prev) => (key === '1' ? { ...prev, leftOpen: !prev.leftOpen } : { ...prev, rightOpen: !prev.rightOpen }));
        return;
      }
      if (typing) return;
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if (mod && key === 'y') { e.preventDefault(); redo(); return; }
      if (mod && (key === '=' || key === '+')) { e.preventDefault(); zoomBy(0.15); return; }
      if (mod && key === '-') { e.preventDefault(); zoomBy(-0.15); return; }
      if (mod && key === '0') { e.preventDefault(); setLayout({ zoom: 1 }); return; }
      if (mod && key === 'a') { e.preventDefault(); setSelection(elementsRef.current.filter((el) => el.visible !== false).map((el) => el.id)); if (tool !== 'select') chooseTool('select'); return; }
      if (mod && key === 'c') { e.preventDefault(); copySelection(); return; }
      if (mod && key === 'x') { e.preventDefault(); cutSelection(); return; }
      if (mod && key === 'v') { e.preventDefault(); pasteClipboard(); return; }
      if (mod) return;
      if (key === 'pageup') { e.preventDefault(); switchPageBy(-1); return; }
      if (key === 'pagedown') { e.preventDefault(); switchPageBy(1); return; }
      if (key === 'delete' || key === 'backspace') {
        if (dragRef.current || !selectedIdsRef.current.length) return;
        e.preventDefault();
        deleteSelection();
        return;
      }
      if (key === 'escape') { setSelection([]); marqueeRef.current = null; setMarquee(null); return; }
      const shortcuts: Record<string, Tool> = { p: 'pen', h: 'highlighter', e: 'eraser', t: 'text', s: 'select', l: 'line', r: 'rect', o: 'ellipse' };
      if (shortcuts[key]) chooseTool(shortcuts[key]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, commit, zoomBy, setLayout, switchPageBy, setSelection, copySelection, cutSelection, pasteClipboard, deleteSelection, tool]);

  const onSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = toWorld(e.clientX, e.clientY);
    if (tool === 'select') {
      // Drag on empty board: rubber-band select. A plain tap clears the selection.
      const additive = e.shiftKey || e.ctrlKey || e.metaKey;
      marqueeRef.current = { start: p, current: p, additive, base: additive ? [...selectedIdsRef.current] : [] };
      if (!additive) setSelection([]);
      setMarquee({ x: p.x, y: p.y, w: 0, h: 0 });
      try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* pointer capture is optional */ }
      return;
    }
    if (tool === 'eraser') {
      eraseRef.current = true;
      eraseAt(p);
      return;
    }
    if (tool === 'text') {
      addTextAt(p);
      return;
    }
    const id = uid('el');
    if (tool === 'pen' || tool === 'highlighter') {
      const el: BoardElement = {
        id, type: 'path', color, strokeWidth, opacity: tool === 'highlighter' ? 0.3 : 1,
        visible: true, points: [{ ...p }]
      };
      drawRef.current = { mode: 'draw', start: p, pointerId: e.pointerId };
      setDraft(el);
    } else {
      const el: BoardElement = {
        id, type: tool, color, strokeWidth, opacity: 1, visible: true,
        x: p.x, y: p.y, x2: p.x, y2: p.y, w: 0, h: 0
      };
      drawRef.current = { mode: 'shape', start: p, pointerId: e.pointerId };
      setDraft(el);
    }
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* pointer capture is optional */ }
  };

  const onSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = toWorld(e.clientX, e.clientY);
    const mq = marqueeRef.current;
    if (mq) {
      mq.current = p;
      setMarquee(normalizeRect(mq.start, p));
      return;
    }
    if (eraseRef.current) {
      eraseAt(p);
      return;
    }
    const draw = drawRef.current;
    if (!draw || !draft) return;
    if (draw.mode === 'draw') {
      const pts = draft.points ?? [];
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 1.4) {
        setDraft({ ...draft, points: [...pts, { ...p }] });
      }
      return;
    }
    const x = draw.start.x;
    const y = draw.start.y;
    if (draft.type === 'line') setDraft({ ...draft, x, y, x2: p.x, y2: p.y });
    else if (draft.type === 'rect') setDraft({ ...draft, x: Math.min(x, p.x), y: Math.min(y, p.y), w: Math.abs(p.x - x), h: Math.abs(p.y - y) });
    else if (draft.type === 'ellipse') setDraft({ ...draft, x: Math.min(x, p.x), y: Math.min(y, p.y), w: Math.abs(p.x - x) / 2, h: Math.abs(p.y - y) / 2 });
  };

  const finishStroke = (e: ReactPointerEvent<SVGSVGElement>) => {
    const mq = marqueeRef.current;
    if (mq) {
      marqueeRef.current = null;
      try { svgRef.current?.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      const box = normalizeRect(mq.start, mq.current);
      setMarquee(null);
      if (box.w < 5 && box.h < 5) return;
      const hits = elementsInBox(elementsRef.current, box);
      setSelection(mq.additive ? Array.from(new Set([...mq.base, ...hits])) : hits);
      return;
    }
    if (eraseRef.current) { eraseRef.current = false; return; }
    const draw = drawRef.current;
    if (!draw || !draft) return;
    drawRef.current = null;
    try { svgRef.current?.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    let finalElement: BoardElement | null = draft;
    if (draft.type === 'path') {
      const pts = draft.points ?? [];
      if (pts.length === 1) finalElement = { ...draft, points: [pts[0], { x: pts[0].x + 0.1, y: pts[0].y + 0.1 }] };
    } else if (draft.type === 'line') {
      if (Math.hypot((draft.x2 ?? 0) - (draft.x ?? 0), (draft.y2 ?? 0) - (draft.y ?? 0)) < 5) finalElement = null;
    } else if (draft.type === 'rect' || draft.type === 'ellipse') {
      if ((draft.w ?? 0) < 4 || (draft.h ?? 0) < 4) finalElement = null;
    }
    setDraft(null);
    if (finalElement) {
      commit([...elementsRef.current, finalElement]);
      setSelection([finalElement.id]);
    }
  };

  const eraseAt = (p: Point) => {
    for (let i = elementsRef.current.length - 1; i >= 0; i--) {
      const el = elementsRef.current[i];
      // The eraser removes whole elements one by one (hidden elements are left untouched).
      if (el.visible !== false && hitElement(el, p, 10)) {
        const next = elementsRef.current.filter((item) => item.id !== el.id);
        pastRef.current.push(elementsRef.current);
        if (pastRef.current.length > 60) pastRef.current.shift();
        futureRef.current = [];
        applyElements(next);
        setSelection(selectedIdsRef.current.filter((id) => id !== el.id));
        setHistoryTick((t) => t + 1);
        return;
      }
    }
  };

  const startDrag = (e: ReactPointerEvent, el: BoardElement) => {
    if (tool === 'eraser') return;
    if (tool !== 'select') return;
    e.stopPropagation();
    e.preventDefault();
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    let ids = selectedIdsRef.current;
    if (additive) {
      ids = ids.includes(el.id) ? ids.filter((id) => id !== el.id) : [...ids, el.id];
      setSelection(ids);
      if (!ids.includes(el.id)) return;
    } else if (!ids.includes(el.id)) {
      ids = [el.id];
      setSelection(ids);
    }
    // Dragging any selected element moves the whole selection together.
    const origins = elementsRef.current.filter((item) => ids.includes(item.id));
    dragRef.current = { ids, start: toWorld(e.clientX, e.clientY), originalAll: elementsRef.current, originals: origins, moved: false };
  };

  const validateFormula = (expr: string): string | null => {
    try {
      if (expr.includes('=')) equationToTex(expr); else expressionToTex(expr);
      return null;
    } catch (error) {
      return mathErrorMessage(error);
    }
  };

  const validateTex = (tex: string): string | null => {
    // renderKatex never throws; an invalid formula comes back with a katex-error element.
    return renderKatex(tex, true).includes('katex-error') ? 'این عبارت LaTeX درست نیست؛ مثلاً \\frac{1}{2} یا x^2.' : null;
  };

  /** Turn any formula card on the board into an editable input (double-click or the edit button). */
  const startFormulaEdit = (el: BoardElement) => {
    const raw = el.expr ?? '';
    const tex = raw.startsWith('tex:');
    formulaEditRef.current = { id: el.id, tex };
    setEditingFormula({ id: el.id, value: tex ? raw.slice(4) : raw, tex, error: null });
    setSelection([el.id]);
    if (tool !== 'select') setTool('select');
  };

  const finishFormulaEdit = (save: boolean) => {
    const current = formulaEditRef.current;
    const edit = editingFormula;
    if (!current || !edit) return;
    if (!save) {
      formulaEditRef.current = null;
      setEditingFormula(null);
      return;
    }
    const value = edit.value.trim();
    if (!value) {
      setEditingFormula({ ...edit, error: 'عبارت خالی است؛ یک عبارت ریاضی بنویس.' });
      return;
    }
    const el = elementsRef.current.find((item) => item.id === current.id);
    if (!el) {
      formulaEditRef.current = null;
      setEditingFormula(null);
      return;
    }
    const error = current.tex ? validateTex(value) : validateFormula(value);
    if (error) {
      // Keep the editor open so the teacher can fix the expression.
      setEditingFormula({ ...edit, error });
      return;
    }
    const nextExpr = current.tex ? `tex:${value}` : value;
    formulaEditRef.current = null;
    setEditingFormula(null);
    if (nextExpr !== (el.expr ?? '')) {
      commit(elementsRef.current.map((item) => (item.id === current.id ? { ...item, expr: nextExpr } : item)));
      notify('عبارت روی تخته ویرایش شد.', 'success');
    }
  };

  const addFormulaExpr = (expr: string, quiet = false) => {
    const trimmed = expr.trim();
    if (!trimmed) { setFormulaError('یک عبارت ریاضی بنویس؛ مثلاً (x+1)^2 یا 2x+3=11.'); return; }
    const err = validateFormula(trimmed);
    if (err) { setFormulaError(err); return; }
    setFormulaError(null);
    const offset = (elementsRef.current.length % 6) * 26;
    const el: BoardElement = {
      id: uid('el'), type: 'formula', color: '#312e81', strokeWidth: 2, visible: true,
      x: 90 + offset, y: 80 + offset, expr: trimmed, fontSize: 54
    };
    commit([...elementsRef.current, el]);
    setSelection([el.id]);
    if (!quiet) notify('فرمول روی تخته قرار گرفت.', 'success');
  };

  const addFormula = () => addFormulaExpr(formulaInput);

  /** Centre of the visible part of the board (works with zoom and scrolling on any phone). */
  const visibleCenter = (): Point => {
    const layer = layerRef.current;
    const scroller = layer?.parentElement;
    const layerW = layer?.clientWidth || 900;
    const layerH = layer?.clientHeight || 540;
    if (scroller) {
      const sx = scroller.scrollLeft ?? 0;
      const sy = scroller.scrollTop ?? 0;
      const cx = (sx + scroller.clientWidth / 2) / layerW;
      const cy = (sy + scroller.clientHeight / 2) / layerH;
      return { x: clamp(cx * BOARD_W, 0, BOARD_W), y: clamp(cy * BOARD_H, 0, BOARD_H) };
    }
    return { x: BOARD_W / 2, y: BOARD_H / 2 };
  };

  const startTextEdit = (el: BoardElement, isNew: boolean) => {
    editingRef.current = { id: el.id, isNew };
    setSelection([el.id]);
    setEditingTextId(el.id);
    setEditingText(el.text ?? '');
    if (tool !== 'select') setTool('select');
  };

  const finishTextEdit = (cancel = false) => {
    const current = editingRef.current;
    if (!current) return;
    editingRef.current = null;
    const el = elementsRef.current.find((item) => item.id === current.id);
    const value = editingText.trim();
    setEditingTextId(null);
    if (!el) return;
    if (cancel) {
      if (current.isNew) {
        applyElements(elementsRef.current.filter((item) => item.id !== current.id));
        setSelection([]);
      }
      return;
    }
    const text = value || 'متن';
    if (text !== (el.text ?? '')) commit(elementsRef.current.map((item) => (item.id === current.id ? { ...item, text } : item)));
  };

  /** Add a text box on the board itself (inside the visible board area) and edit it in place. */
  const addTextAt = (p?: Point, preset?: string) => {
    const at = p ?? visibleCenter();
    const existing = elementsRef.current.filter((item) => item.type === 'text').length;
    const step = (existing % 5) * 26;
    const fontSize = 36;
    // x is the right edge of the text paragraph; the text wraps to the left.
    const x = clamp(at.x + 180 + step, 260, BOARD_W - 24);
    const y = clamp(at.y + (p ? 0 : step), fontSize + 12, BOARD_H - 24);
    const wrapWidth = Math.max(fontSize * 6, Math.min(x - 24, 720));
    const el: BoardElement = {
      id: uid('el'), type: 'text', color, strokeWidth: 2, visible: true,
      x, y, text: preset ?? '', fontSize, wrapWidth
    };
    commit([...elementsRef.current, el]);
    if (preset !== undefined) {
      setSelection([el.id]);
      return;
    }
    startTextEdit(el, true);
  };

  const addTextAtCenter = () => {
    const text = textValue.trim();
    if (!text) {
      // With an empty box, add a new text box on the board and let the teacher type in place.
      addTextAt();
      return;
    }
    addTextAt(undefined, text);
  };

  const addImage = (
    src: string, naturalW: number, naturalH: number,
    pdf?: { id: string; page: number; pages: number }
  ) => {
    const { w, h } = fitImageSize(naturalW, naturalH);
    const offset = (elementsRef.current.length % 5) * 24;
    const el: BoardElement = {
      id: uid('el'), type: 'image', color: '#334155', strokeWidth: 0, visible: true,
      x: 80 + offset, y: 70 + offset, w, h, src,
      ...(pdf ? { pdfId: pdf.id, pdfPage: pdf.page, pdfPages: pdf.pages } : {})
    };
    commit([...elementsRef.current, el]);
    setSelection([el.id]);
    if (!pdf) notify('تصویر روی تخته قرار گرفت. با ابزار انتخاب آن را جابه‌جا کن، از گوشه اندازه‌اش را تغییر بده یا بزرگ و کوچک کن.', 'success');
  };

  const onImageFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { notify('فایل انتخاب‌شده تصویر نیست.', 'error'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => addImage(src, img.naturalWidth, img.naturalHeight);
      img.onerror = () => notify('خواندن تصویر ممکن نشد.', 'error');
      img.src = src;
    };
    reader.onerror = () => notify('خواندن فایل ممکن نشد.', 'error');
    reader.readAsDataURL(file);
  };

  const onPdfFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      notify('فایل انتخاب‌شده PDF نیست.', 'error');
      return;
    }
    setBusy('pdf');
    try {
      const data = await file.arrayBuffer();
      const pdfId = uid('pdf');
      await saveBoardPdf({ id: pdfId, name: file.name, size: file.size, addedAt: Date.now(), data });
      const rendered = await renderBoardPdfPage(pdfId, 1);
      addImage(rendered.src, rendered.width, rendered.height, { id: pdfId, page: 1, pages: rendered.pages });
      notify(`PDF (${faDigits(rendered.pages)} صفحه) روی تخته قرار گرفت. صفحه اول نمایش داده می‌شود؛ با دکمه‌های بالای تصویر بین صفحه‌ها جابه‌جا شو.`, 'success');
    } catch (error) {
      console.error('PDF import failed:', error);
      notify('خواندن PDF ممکن نشد. فایل ممکن است رمزدار یا خراب باشد. می‌توانی صفحه را به‌صورت تصویر وارد کنی.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const zoomImageElement = (el: BoardElement, factor: number) => {
    const box: FileBox = { x: el.x ?? 0, y: el.y ?? 0, w: el.w ?? 100, h: el.h ?? 100 };
    const next = scaleImageBox(box, factor, BOARD_W, BOARD_H);
    commit(elementsRef.current.map((item) => (item.id === el.id ? { ...item, ...next } : item)));
  };

  const goToPdfPage = async (el: BoardElement, target: number) => {
    if (!el.pdfId) return;
    const pages = el.pdfPages ?? 1;
    const page = clampPdfPage(target, pages);
    if (page === (el.pdfPage ?? 1)) return;
    const token = ++pdfRenderTokenRef.current;
    setBusy('pdf-page');
    try {
      const rendered = await renderBoardPdfPage(el.pdfId, page);
      if (token !== pdfRenderTokenRef.current) return;
      const current = elementsRef.current.find((item) => item.id === el.id);
      if (!current) return;
      commit(elementsRef.current.map((item) => (
        item.id === el.id ? { ...item, src: rendered.src, pdfPage: page, pdfPages: rendered.pages } : item
      )));
      notify(`صفحه ${faDigits(page)} از ${faDigits(rendered.pages)} PDF نمایش داده شد.`, 'success');
    } catch (error) {
      console.error('PDF page render failed:', error);
      if (token === pdfRenderTokenRef.current) {
        notify('نمایش این صفحه PDF ممکن نشد. فایل ممکن است در حافظه این دستگاه پیدا نشود یا خراب باشد.', 'error');
      }
    } finally {
      if (token === pdfRenderTokenRef.current) setBusy(null);
    }
  };

  const startImageResize = (el: BoardElement) => (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelection([el.id]);
    const w = Math.max(1, el.w ?? 100);
    const h = Math.max(1, el.h ?? 100);
    imageResizeRef.current = {
      id: el.id, original: el, originalAll: elementsRef.current, aspect: w / h,
      start: toWorld(e.clientX, e.clientY), moved: false
    };
  };

  // Resizing uploaded images/PDF pages by dragging the corner handle.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const resize = imageResizeRef.current;
      if (!resize) return;
      const p = toWorld(e.clientX, e.clientY);
      if (Math.abs(p.x - resize.start.x) < 1 && Math.abs(p.y - resize.start.y) < 1) return;
      resize.moved = true;
      const origin: FileBox = {
        x: resize.original.x ?? 0, y: resize.original.y ?? 0,
        w: resize.original.w ?? 100, h: resize.original.h ?? 100
      };
      const next = resizeImageBox(origin, p, resize.aspect, BOARD_W, BOARD_H);
      applyElements(elementsRef.current.map((el) => (el.id === resize.id ? { ...el, ...next } : el)));
    };
    const onUp = () => {
      const resize = imageResizeRef.current;
      if (!resize) return;
      if (resize.moved) {
        pastRef.current.push(resize.originalAll);
        if (pastRef.current.length > 60) pastRef.current.shift();
        futureRef.current = [];
        setHistoryTick((t) => t + 1);
      }
      imageResizeRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [applyElements, toWorld]);

  const exportBoard = async (kind: 'png' | 'svg') => {
    const node = layerRef.current;
    if (!node) return;
    setBusy(kind);
    setSelection([]);
    await new Promise((resolve) => setTimeout(resolve, 80));
    try {
      const { toPng, toSvg } = await import('html-to-image');
      const options = {
        cacheBust: true,
        backgroundColor: '#ffffff',
        filter: (domNode: HTMLElement) => !(domNode instanceof HTMLElement && domNode.dataset.exportIgnore === 'true')
      };
      const dataUrl = kind === 'png'
        ? await toPng(node, { ...options, pixelRatio: 2 })
        : await toSvg(node, options);
      const link = document.createElement('a');
      link.download = `riazi-board.${kind}`;
      link.href = dataUrl;
      link.click();
      notify(kind === 'png' ? 'تصویر تخته با فرمت PNG ذخیره شد.' : 'فایل برداری SVG تخته ذخیره شد.', 'success');
    } catch (error) {
      console.error('Board export failed:', error);
      notify('خروجی گرفتن از تخته ممکن نشد. دوباره تلاش کن.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const updateSelected = (patch: Partial<BoardElement>) => {
    if (!selected) return;
    commit(elementsRef.current.map((el) => (el.id === selected.id ? { ...el, ...patch } : el)));
  };

  const deleteSelected = () => { deleteSelection(); };

  const duplicateSelected = () => {
    const ids = selectedIdsRef.current;
    const picked = elementsRef.current.filter((el) => ids.includes(el.id));
    if (!picked.length) return;
    const copies = picked.map((el) => shifted({ ...el, id: uid('el') }, 28, 28));
    commit([...elementsRef.current, ...copies]);
    setSelection(copies.map((el) => el.id));
  };

  const toggleVisible = (id: string) => {
    commit(elementsRef.current.map((el) => (el.id === id ? { ...el, visible: el.visible === false ? true : false } : el)));
  };

  const moveLayer = (id: string, direction: 'up' | 'down') => {
    const list = [...elementsRef.current];
    const index = list.findIndex((el) => el.id === id);
    if (index < 0) return;
    const target = direction === 'up' ? index + 1 : index - 1;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    commit(list);
  };

  const clearBoard = () => {
    if (!elementsRef.current.length) return;
    if (!window.confirm('همه اشیای تخته پاک شوند؟ می‌توانی با «واگرد» آن‌ها را برگردانی.')) return;
    commit([]);
    setSelection([]);
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else notify('مرورگر شما تمام‌صفحه را پشتیبانی نمی‌کند.', 'info');
    } catch {
      notify('ورود به حالت تمام‌صفحه ممکن نشد.', 'error');
    }
  };

  const startResize = (side: 'left' | 'right') => (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    resizeRef.current = { side, startX: e.clientX, startWidth: side === 'right' ? prefs.rightWidth : prefs.leftWidth };
  };

  const strokeWidthFor = (el: BoardElement) => el.strokeWidth;
  const canUndo = pastRef.current.length > 0;
  const canRedo = futureRef.current.length > 0;
  void historyTick;

  // ---------- drawer actions ----------
  const runQuickSolve = () => {
    try {
      const solution = solveEquation(quickEq);
      setQuickSolution(solution);
      setQuickEqError(null);
    } catch (error) {
      setQuickSolution(null);
      setQuickEqError(error instanceof Error ? error.message : 'حل این معادله ممکن نشد.');
    }
  };

  const addQuickFunction = (expr?: string) => {
    const value = (expr ?? quickFn).trim();
    if (!value) return;
    const graph = stateRef.current.graph;
    if (graph.functions.length >= 6) { notify('حداکثر ۶ تابع را می‌توان هم‌زمان رسم کرد؛ یکی را از تب نمودارها حذف کن.', 'info'); return; }
    let normalized = value.replace(/^\s*(?:f|g|y)\s*\(\s*x\s*\)\s*=\s*/i, '').replace(/^\s*y\s*=\s*/i, '');
    normalized = normalized.replace(/^f\s*\(x\)\s*=/, '');
    try {
      // Validate with the expression parser used by the expression editor.
      expressionToTex(normalized);
    } catch {
      notify('تابع واردشده معتبر نیست؛ مثلاً x^2 یا 2*x + 1 بنویس.', 'error');
      return;
    }
    const next = { id: uid('fn'), expr: normalized, color: graph.functions.length % 4, visible: true };
    update({ graph: { ...graph, functions: [...graph.functions, next] } });
    setQuickFn(value);
    notify('تابع به نمودارها اضافه شد.', 'success');
  };

  const askAssistant = (text?: string) => {
    const prompt = (text ?? assistantPrompt).trim();
    if (!prompt) { notify('پرسش خود را بنویس.', 'info'); return; }
    const assistant = stateRef.current.assistant;
    update({ assistant: { ...assistant, pendingPrompt: prompt } });
    setAssistantPrompt('');
    goToTab('assistant');
  };

  const quickSaveProject = async () => {
    const name = window.prompt('نام پروژه برای ذخیره:', 'درس کلاس');
    if (name === null) return;
    const clean = name.trim();
    if (!clean) { notify('نام پروژه خالی است.', 'info'); return; }
    try {
      await saveProjectAs(clean);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'ذخیره پروژه ممکن نشد.', 'error');
    }
  };

  // ---------- rendering helpers ----------
  const renderSvgElement = (el: BoardElement) => {
    if (el.visible === false) return null;
    const isSelected = selectedSet.has(el.id);
    const common = {
      className: `board-el ${isSelected ? 'selected' : ''}`,
      onPointerDown: (e: ReactPointerEvent<SVGElement>) => startDrag(e, el),
      style: { cursor: tool === 'select' ? 'move' : tool === 'eraser' ? 'cell' : 'crosshair' }
    };
    switch (el.type) {
      case 'path':
        return (
          <polyline
            key={el.id} {...common}
            points={(el.points ?? []).map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none" stroke={el.color} strokeWidth={el.strokeWidth}
            strokeOpacity={el.opacity ?? 1} strokeLinecap="round" strokeLinejoin="round"
          />
        );
      case 'line':
        return (
          <line
            key={el.id} {...common}
            x1={el.x ?? 0} y1={el.y ?? 0} x2={el.x2 ?? 0} y2={el.y2 ?? 0}
            stroke={el.color} strokeWidth={el.strokeWidth} strokeLinecap="round"
          />
        );
      case 'rect':
        return (
          <rect
            key={el.id} {...common}
            x={el.x ?? 0} y={el.y ?? 0} width={el.w ?? 0} height={el.h ?? 0} rx={10}
            fill={el.color} fillOpacity={0.12} stroke={el.color} strokeWidth={el.strokeWidth}
          />
        );
      case 'ellipse':
        return (
          <ellipse
            key={el.id} {...common}
            cx={(el.x ?? 0) + (el.w ?? 10)} cy={(el.y ?? 0) + (el.h ?? 10)}
            rx={Math.max(1, el.w ?? 10)} ry={Math.max(1, el.h ?? 10)}
            fill={el.color} fillOpacity={0.12} stroke={el.color} strokeWidth={el.strokeWidth}
          />
        );
      case 'text': {
        // While the text is being edited in place, the HTML editor replaces the SVG text.
        if (el.id === editingTextId) return null;
        const layout = layoutBoardText(el);
        return (
          <g key={el.id} {...common}>
            {layout.lines.map((line, i) => (
              <text
                key={i}
                x={el.x ?? 0} y={(el.y ?? 0) + i * layout.lineHeight}
                fill={el.color} fontSize={layout.fontSize} fontWeight={700}
                fontFamily="Vazirmatn, Tahoma, sans-serif" textAnchor="start"
                style={{ direction: 'rtl', userSelect: 'none' }}
              >
                {line || ' '}
              </text>
            ))}
          </g>
        );
      }
      case 'image':
        return (
          <image
            key={el.id} {...common}
            href={el.src} x={el.x ?? 0} y={el.y ?? 0} width={el.w ?? 100} height={el.h ?? 100}
            preserveAspectRatio="xMidYMid meet"
            style={{ cursor: tool === 'select' ? (el.animItemId ? 'pointer' : 'move') : tool === 'eraser' ? 'cell' : 'crosshair' }}
            onDoubleClick={() => { if (el.animItemId) openConceptAnimation(el.animItemId); }}
          >
            {el.animItemId && <title>برای دیدن انیمیشن مرتبط این صفحه دوبار بزن</title>}
          </image>
        );
      default:
        return null;
    }
  };

  const renderDraft = () => {
    if (!draft) return null;
    const base = { fill: 'none', stroke: draft.color, strokeWidth: draft.strokeWidth, strokeOpacity: draft.opacity ?? 1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
    if (draft.type === 'path') return <polyline points={(draft.points ?? []).map((p) => `${p.x},${p.y}`).join(' ')} {...base} />;
    if (draft.type === 'line') return <line x1={draft.x} y1={draft.y} x2={draft.x2} y2={draft.y2} {...base} />;
    if (draft.type === 'rect') return <rect x={draft.x} y={draft.y} width={draft.w} height={draft.h} rx={10} {...base} fill={draft.color} fillOpacity={0.1} />;
    if (draft.type === 'ellipse') return <ellipse cx={(draft.x ?? 0) + (draft.w ?? 0)} cy={(draft.y ?? 0) + (draft.h ?? 0)} rx={draft.w} ry={draft.h} {...base} fill={draft.color} fillOpacity={0.1} />;
    return null;
  };

  const reverseLayers = [...pageElements].reverse();
  const settings = state.settings;
  const activeLeft = prefs.leftCat;
  const activeRight = prefs.rightCat;
  const panelWidth = (side: 'left' | 'right') => (mobile ? Math.min(side === 'left' ? prefs.leftWidth : prefs.rightWidth, 340) : side === 'left' ? prefs.leftWidth : prefs.rightWidth);

  const sideStyle = (side: 'left' | 'right'): CSSProperties => ({
    ['--panel-w' as string]: `${panelWidth(side)}px`
  } as CSSProperties);

  const sideClass = (side: 'left' | 'right', open: boolean) =>
    `ws-side ws-${side} ${open ? 'open' : 'closed'} ${pinned && !mobile ? 'pinned' : 'overlay'} ${mobile ? 'mobile' : ''}`;

  return (
    <div className="tab-panel board-tab ws-tab">
      <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={(e) => { onImageFile(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { void onPdfFile(e.target.files?.[0]); e.target.value = ''; }} />

      <div className="ws" dir="rtl">
        {mobile && (leftOpen || rightOpen) && <div className="ws-backdrop no-print" onClick={closeDrawers} aria-hidden="true" />}

        {/* ============ RIGHT SIDEBAR: management & settings ============ */}
        <aside className={`${sideClass('right', rightOpen)} no-print`} style={sideStyle('right')} aria-label="پنل مدیریت، لایه‌ها و تنظیمات" aria-hidden={!rightOpen}>
          <div className="ws-side-inner">
            <div className="ws-side-head">
              <h2><Layers size={18} /> مدیریت و تنظیمات</h2>
              <div className="ws-head-actions">
                <button type="button" className={`icon-btn icon-btn-sm ${pinned ? 'active-pin' : ''}`} onClick={() => setLayout({ pinned: !pinned })} title={pinned ? 'پنل ثابت است؛ برای حالت شناور کلیک کن' : 'پنل شناور است؛ برای ثابت کردن کلیک کن'} aria-label={pinned ? 'ثابت کردن پنل' : 'شناور کردن پنل'} aria-pressed={pinned}>
                  {pinned ? <Pin size={16} /> : <PinOff size={16} />}
                </button>
                <button type="button" className="icon-btn icon-btn-sm" onClick={() => setLayout({ rightOpen: false })} title="بستن پنل" aria-label="بستن پنل مدیریت"><X size={17} /></button>
              </div>
            </div>
            <div className="ws-side-body">
              {RIGHT_CATS.map(({ id, label, icon: Icon }) => (
                <div key={id} className={`ws-cat-block ${activeRight === id ? 'active' : ''}`}>
                  <button type="button" className="ws-cat" onClick={() => setLayout({ rightCat: activeRight === id ? null : id })} aria-expanded={activeRight === id}>
                    <Icon size={17} /><span>{label}</span>
                    <ChevronDown size={16} className={`ws-cat-arrow ${activeRight === id ? 'open' : ''}`} />
                  </button>
                  {activeRight === id && (
                    <div className="ws-cat-body">
                      {id === 'layers' && (
                        <>
                          <div className="side-label"><Layers size={15} /> لایه‌ها و اشیا ({faDigits(pageElements.length)})</div>
                          {pageElements.length > 0 && (
                            <div className="btn-row">
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTool('select'); setSelection(pageElements.filter((el) => el.visible !== false).map((el) => el.id)); }}><Check size={14} /> انتخاب همه</button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelection([])} disabled={!selectedIds.length}><X size={14} /> لغو انتخاب</button>
                            </div>
                          )}
                          {pageElements.length === 0 ? (
                            <p className="hint-text">هنوز چیزی روی تخته نیست. با قلم بنویس یا یک فرمول اضافه کن.</p>
                          ) : (
                            <ul className="layer-list">
                              {reverseLayers.map((el) => (
                                <li key={el.id} className={`layer-item ${selectedSet.has(el.id) ? 'selected' : ''}`}>
                                  <button
                                    type="button" className="layer-select"
                                    onClick={(e) => {
                                      if (tool !== 'select') setTool('select');
                                      if (e.shiftKey || e.ctrlKey || e.metaKey) {
                                        const cur = selectedIdsRef.current;
                                        setSelection(cur.includes(el.id) ? cur.filter((id) => id !== el.id) : [...cur, el.id]);
                                      } else {
                                        setSelection([el.id]);
                                      }
                                    }}
                                    title={`${elementSnippet(el)} — برای انتخاب چندتایی Shift یا Ctrl بزن`}
                                  >
                                    <span className="layer-dot" style={{ background: el.color }} />
                                    <span className="layer-name">{elementSnippet(el)}</span>
                                  </button>
                                  <button type="button" className="mini-icon" onClick={() => toggleVisible(el.id)} title={el.visible === false ? 'نمایش' : 'پنهان کردن'} aria-label="نمایش یا پنهان کردن">
                                    {el.visible === false ? <EyeOff size={15} /> : <Eye size={15} />}
                                  </button>
                                  <button type="button" className="mini-icon" onClick={() => moveLayer(el.id, 'up')} title="یک لایه بالاتر" aria-label="یک لایه بالاتر"><ChevronUp size={15} /></button>
                                  <button type="button" className="mini-icon" onClick={() => moveLayer(el.id, 'down')} title="یک لایه پایین‌تر" aria-label="یک لایه پایین‌تر"><ChevronDown size={15} /></button>
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-danger btn-sm" onClick={clearBoard} disabled={!pageElements.length}><ClearIcon size={15} /> پاک کردن این صفحه</button>
                          </div>
                        </>
                      )}

                      {id === 'pages' && (
                        <>
                          <div className="side-label"><Copy size={15} /> صفحه‌های تخته ({faDigits(pages.length)})</div>
                          <ul className="page-list">
                            {pages.map((pg, idx) => {
                              const isActive = pg.id === activePage.id;
                              return (
                                <li key={pg.id} className={`page-card ${isActive ? 'active' : ''}`}>
                                  <button type="button" className="page-thumb-btn" onClick={() => switchPage(pg.id)} title={`رفتن به ${pg.title}`} aria-label={`رفتن به ${pg.title}`}>
                                    <PagePreview page={pg} />
                                  </button>
                                  <div className="page-meta">
                                    <input
                                      className="input page-title-input"
                                      value={pg.title}
                                      onChange={(e) => renamePage(pg.id, e.target.value)}
                                      onBlur={() => { if (!pg.title.trim()) renamePage(pg.id, pageTitle(idx + 1)); }}
                                      placeholder={pageTitle(idx + 1)}
                                      aria-label={`نام صفحه ${faDigits(idx + 1)}`}
                                      maxLength={40}
                                    />
                                    <span className="page-count">{faDigits(pg.elements.length)} شیء{isActive ? ' • صفحه فعلی' : ''}</span>
                                    <div className="page-actions">
                                      <button type="button" className="mini-icon" onClick={() => switchPage(pg.id)} disabled={isActive} title="باز کردن این صفحه" aria-label="باز کردن این صفحه"><Check size={15} /></button>
                                      <button type="button" className="mini-icon" onClick={() => movePage(pg.id, 'up')} disabled={idx === 0} title="یک صفحه بالاتر" aria-label="یک صفحه بالاتر"><ChevronUp size={15} /></button>
                                      <button type="button" className="mini-icon" onClick={() => movePage(pg.id, 'down')} disabled={idx === pages.length - 1} title="یک صفحه پایین‌تر" aria-label="یک صفحه پایین‌تر"><ChevronDown size={15} /></button>
                                      <button type="button" className="mini-icon" onClick={() => duplicatePageById(pg.id)} title="تکثیر صفحه" aria-label="تکثیر صفحه"><Copy size={15} /></button>
                                      <button type="button" className="mini-icon danger" onClick={() => removePage(pg.id)} disabled={pages.length <= 1} title={pages.length <= 1 ? 'آخرین صفحه حذف نمی‌شود' : 'حذف صفحه'} aria-label="حذف صفحه"><Trash2 size={15} /></button>
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-primary btn-sm" onClick={addPage}><Plus size={15} /> صفحه تازه</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => duplicatePageById(activePage.id)}><Copy size={15} /> تکثیر این صفحه</button>
                          </div>
                          <p className="hint-text">هر صفحه تخته جداگانه است. با دکمه‌های بالا یا <kbd dir="ltr">PageUp</kbd> و <kbd dir="ltr">PageDown</kbd> بین صفحه‌ها جابه‌جا شو.</p>
                        </>
                      )}

                      {id === 'props' && (
                        <>
                          {selectedIds.length > 1 ? (
                            <div className="selected-props ws-selected-props">
                              <div className="side-label">{faDigits(selectedIds.length)} شیء انتخاب شده</div>
                              <p className="hint-text">می‌توانی همه را با هم جابه‌جا کنی، برش بزنی، کپی بگیری، بچسبانی یا حذف کنی.</p>
                              <div className="btn-row">
                                <button type="button" className="btn btn-ghost btn-sm" onClick={cutSelection}><Scissors size={15} /> برش</button>
                                <button type="button" className="btn btn-ghost btn-sm" onClick={copySelection}><Copy size={15} /> کپی</button>
                                <button type="button" className="btn btn-ghost btn-sm" onClick={pasteClipboard} disabled={!clipboardCount}><ClipboardPaste size={15} /> چسباندن</button>
                                <button type="button" className="btn btn-danger btn-sm" onClick={deleteSelection}><Trash2 size={15} /> حذف</button>
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelection([])}><X size={15} /> لغو انتخاب</button>
                              </div>
                            </div>
                          ) : selected ? (
                            <div className="selected-props ws-selected-props">
                              <div className="side-label">شیء انتخاب‌شده: {ELEMENT_LABELS[selected.type]}</div>
                              <label className="field-label">
                                <span>رنگ</span>
                                <input type="color" className="color-input-wide" value={selected.color} onChange={(e) => updateSelected({ color: e.target.value })} />
                              </label>
                              {selected.type === 'image' && (
                                <div className="side-section">
                                  <div className="side-label">اندازه تصویر: {faDigits(Math.round(selected.w ?? 0))}×{faDigits(Math.round(selected.h ?? 0))}</div>
                                  <div className="btn-row">
                                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => zoomImageElement(selected, 1.15)}><ZoomIn size={15} /> بزرگ‌تر</button>
                                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => zoomImageElement(selected, 1 / 1.15)}><ZoomOut size={15} /> کوچک‌تر</button>
                                  </div>
                                  {selected.pdfId && (
                                    <>
                                      <div className="side-label ws-mt">صفحه PDF: {faDigits(selected.pdfPage ?? 1)} از {faDigits(selected.pdfPages ?? 1)}</div>
                                      <div className="btn-row">
                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void goToPdfPage(selected, FIRST_PDF_PAGE); }} disabled={busy === 'pdf-page' || (selected.pdfPage ?? 1) <= FIRST_PDF_PAGE} title="صفحه اول" aria-label="صفحه اول PDF"><ChevronsRight size={15} /></button>
                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void goToPdfPage(selected, stepPdfPage(selected.pdfPage ?? 1, -1, selected.pdfPages ?? 1)); }} disabled={busy === 'pdf-page' || (selected.pdfPage ?? 1) <= FIRST_PDF_PAGE} title="صفحه قبل" aria-label="صفحه قبل PDF"><ChevronRight size={15} /> قبلی</button>
                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void goToPdfPage(selected, stepPdfPage(selected.pdfPage ?? 1, 1, selected.pdfPages ?? 1)); }} disabled={busy === 'pdf-page' || (selected.pdfPage ?? 1) >= (selected.pdfPages ?? 1)} title="صفحه بعد" aria-label="صفحه بعد PDF">بعدی <ChevronLeft size={15} /></button>
                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void goToPdfPage(selected, lastPdfPage(selected.pdfPages ?? 1)); }} disabled={busy === 'pdf-page' || (selected.pdfPage ?? 1) >= (selected.pdfPages ?? 1)} title="صفحه آخر" aria-label="صفحه آخر PDF"><ChevronsLeft size={15} /></button>
                                      </div>
                                    </>
                                  )}
                                  {selected.animItemId && (
                                    <div className="btn-row ws-mt">
                                      <button type="button" className="btn btn-primary btn-sm" onClick={() => openConceptAnimation(selected.animItemId!)}><Play size={15} /> انیمیشن مرتبط این صفحه</button>
                                    </div>
                                  )}
                                </div>
                              )}
                              {selected.type !== 'image' && (
                                <label className="field-label">
                                  <span>{selected.type === 'formula' || selected.type === 'text' ? 'اندازه' : 'ضخامت'}: {selected.type === 'formula' || selected.type === 'text' ? (selected.fontSize ?? 36) : strokeWidthFor(selected)}</span>
                                  <input
                                    type="range"
                                    min={selected.type === 'formula' ? 28 : selected.type === 'text' ? 16 : 1}
                                    max={selected.type === 'formula' ? 96 : selected.type === 'text' ? 80 : 40}
                                    value={selected.type === 'formula' || selected.type === 'text' ? (selected.fontSize ?? 36) : strokeWidthFor(selected)}
                                    onChange={(e) => updateSelected(selected.type === 'formula' || selected.type === 'text' ? { fontSize: Number(e.target.value) } : { strokeWidth: Number(e.target.value) })}
                                  />
                                </label>
                              )}
                              <div className="btn-row">
                                {selected.type === 'formula' && (
                                  <button type="button" className="btn btn-soft btn-sm" onClick={() => startFormulaEdit(selected)}><PenLine size={15} /> ویرایش عبارت</button>
                                )}
                                <button type="button" className="btn btn-ghost btn-sm" onClick={duplicateSelected}><Copy size={15} /> تکثیر</button>
                                <button type="button" className="btn btn-danger btn-sm" onClick={deleteSelected}><Trash2 size={15} /> حذف</button>
                              </div>
                            </div>
                          ) : (
                            <p className="info-banner compact"><Info size={16} /><span>برای دیدن تنظیمات یک شکل یا فرمول، اول آن را با ابزار «انتخاب و جابه‌جایی» انتخاب کن.</span></p>
                          )}
                          <div className="side-section">
                            <div className="side-label">تنظیمات پیش‌فرض رسم</div>
                            <div className="swatch-row">
                              {SWATCHES.map((c) => (
                                <button key={c} type="button" className={`swatch ${color === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`رنگ ${c}`} title={c} />
                              ))}
                            </div>
                            <label className="field-label">
                              <span>ضخامت قلم تازه: {strokeWidth}</span>
                              <input type="range" min={1} max={40} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))} />
                            </label>
                          </div>
                        </>
                      )}

                      {id === 'animation' && (
                        <>
                          <label className="field-label">
                            <span>انیمیشن</span>
                            <select className="input" value={state.animation.templateId} onChange={(e) => update({ animation: { ...state.animation, templateId: e.target.value as AnimationTemplateId } })}>
                              {ANIMATION_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                            </select>
                          </label>
                          <label className="field-label">
                            <span>سرعت پخش: {state.animation.speed}×</span>
                            <input type="range" min={0.5} max={2} step={0.25} value={state.animation.speed} onChange={(e) => update({ animation: { ...state.animation, speed: Number(e.target.value) } })} />
                          </label>
                          <label className="switch-row compact">
                            <input type="checkbox" checked={state.animation.repeat} onChange={(e) => update({ animation: { ...state.animation, repeat: e.target.checked } })} />
                            <span><strong>تکرار خودکار</strong><small>انیمیشن پس از پایان دوباره پخش می‌شود.</small></span>
                          </label>
                          {state.animation.custom && (
                            <p className="hint-text">انیمیشن معادله سفارشی آماده است: <span dir="ltr">{state.animation.custom.original}</span></p>
                          )}
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => goToTab('animation')}><Play size={15} /> باز کردن انیمیشن‌ها</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => animateEquation(quickEq)} disabled={!quickSolution}><Play size={15} /> انیمیشن معادله فعلی</button>
                          </div>
                        </>
                      )}

                      {id === 'assistant' && (
                        <>
                          <p className="hint-text">پرسش ریاضی خود را بنویس تا در بخش دستیار هوشمند پاسخ بگیری. پاسخ‌های آفلاین بدون اینترنت کار می‌کنند.</p>
                          <label className="field-label">
                            <span>پرسش سریع</span>
                            <textarea className="input textarea" value={assistantPrompt} onChange={(e) => setAssistantPrompt(e.target.value)} placeholder="مثلاً: 2x + 3 = 11 را حل کن" rows={3} />
                          </label>
                          <div className="btn-row">
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => askAssistant()}><Bot size={15} /> پرسیدن</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => goToTab('assistant')}>باز کردن دستیار</button>
                          </div>
                        </>
                      )}

                      {id === 'library' && (
                        <>
                          <p className="hint-text">کتابخانه هوشمند ریاضی هفتم، هشتم و نهم: سرفصل‌ها، الگوهای آماده معلم و بارگذاری PDF کتاب.</p>
                          <div className="btn-row">
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => goToTab('library')}><BookOpen size={15} /> باز کردن کتابخانه</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => goToTab('worksheet')}>کاربرگ و آزمون</button>
                          </div>
                        </>
                      )}

                      {id === 'projects' && (
                        <>
                          <p className="hint-text">تغییرات جاری به‌صورت خودکار روی همین دستگاه نگه‌داری می‌شوند.</p>
                          <div className="btn-row">
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => { void quickSaveProject(); }}><FolderOpen size={15} /> ذخیره سریع پروژه</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => goToTab('projects')}>مدیریت پروژه‌ها</button>
                          </div>
                        </>
                      )}

                      {id === 'settings' && (
                        <>
                          <div className="setting-row">
                            <span>پس‌زمینه تخته</span>
                            <div className="segmented segmented-sm">
                              {BOARD_BACKGROUNDS.map((bg) => (
                                <button key={bg.id} type="button" className={board.background === bg.id ? 'active' : ''} onClick={() => update({ board: { ...boardRef.current, background: bg.id } })}>
                                  {bg.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="setting-row">
                            <span>بزرگ‌نمایی تخته: {Math.round(zoom * 100)}٪</span>
                            <div className="btn-row">
                              <button type="button" className="icon-btn icon-btn-bordered icon-btn-sm" onClick={() => zoomBy(-0.15)} aria-label="کوچک‌نمایی"><ZoomOut size={16} /></button>
                              <button type="button" className="icon-btn icon-btn-bordered icon-btn-sm" onClick={() => zoomBy(0.15)} aria-label="بزرگ‌نمایی"><ZoomIn size={16} /></button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLayout({ zoom: 1 })}><RotateCcw size={14} /> ۱۰۰٪</button>
                            </div>
                          </div>
                          <div className="setting-row">
                            <span>اندازه متن</span>
                            <div className="segmented segmented-sm">
                              <button type="button" className={settings.fontSize === 'sm' ? 'active' : ''} onClick={() => update({ settings: { ...settings, fontSize: 'sm' } })}>کوچک</button>
                              <button type="button" className={settings.fontSize === 'md' ? 'active' : ''} onClick={() => update({ settings: { ...settings, fontSize: 'md' } })}>متوسط</button>
                              <button type="button" className={settings.fontSize === 'lg' ? 'active' : ''} onClick={() => update({ settings: { ...settings, fontSize: 'lg' } })}>بزرگ</button>
                            </div>
                          </div>
                          <div className="setting-row">
                            <span>ارقام فرمول‌ها</span>
                            <div className="segmented segmented-sm">
                              <button type="button" className={settings.numerals === 'fa' ? 'active' : ''} onClick={() => update({ settings: { ...settings, numerals: 'fa' } })}>فارسی ۱۲۳</button>
                              <button type="button" className={settings.numerals === 'en' ? 'active' : ''} onClick={() => update({ settings: { ...settings, numerals: 'en' } })}>انگلیسی 123</button>
                            </div>
                          </div>
                          <div className="setting-row">
                            <span>حالت کاربر</span>
                            <div className="segmented segmented-sm">
                              <button type="button" className={settings.role === 'teacher' ? 'active' : ''} onClick={() => update({ settings: { ...settings, role: 'teacher' } })}>معلم</button>
                              <button type="button" className={settings.role === 'student' ? 'active' : ''} onClick={() => update({ settings: { ...settings, role: 'student' } })}>دانش‌آموز</button>
                            </div>
                          </div>
                          <label className="switch-row compact">
                            <input type="checkbox" checked={settings.highContrast} onChange={(e) => update({ settings: { ...settings, highContrast: e.target.checked } })} />
                            <span><strong>کنتراست بالا</strong><small>مناسب پروژکتور و نمایشگر کلاسی.</small></span>
                          </label>
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void toggleFullscreen(); }}>{fullscreen ? <Minimize size={15} /> : <Maximize size={15} />} تمام‌صفحه</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={closeDrawers}>بستن همه پنل‌ها</button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="ws-resizer" onPointerDown={startResize('right')} title="کشیدن برای تغییر عرض پنل" role="separator" aria-label="تغییر عرض پنل مدیریت" />
          </div>
        </aside>

        {/* ============ CANVAS + FLOATING TOOLBAR ============ */}
        <div className="ws-canvas">
          <div className="board-artboard-wrap ws-artboard-wrap">
            <div className={`board-artboard bg-${board.background}`} style={{ touchAction: 'none' }}>
              <div ref={layerRef} className="board-zoom-layer" style={{ width: `${zoom * 100}%` }}>
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
                  className={`board-svg tool-${tool}`}
                  onPointerDown={onSvgPointerDown}
                  onPointerMove={onSvgPointerMove}
                  onPointerUp={finishStroke}
                  onPointerCancel={finishStroke}
                  role="application"
                  aria-label="تخته ترسیم ریاضی"
                >
                  <defs>
                    <pattern id="board-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#dbe3f0" strokeWidth="1" />
                    </pattern>
                    <pattern id="board-dots" width="32" height="32" patternUnits="userSpaceOnUse">
                      <circle cx="3" cy="3" r="1.6" fill="#cbd5e1" />
                    </pattern>
                    <pattern id="board-ruled" width="40" height="40" patternUnits="userSpaceOnUse">
                      <line x1="0" y1="39" x2="40" y2="39" stroke="#dbe3f0" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="#ffffff" />
                  {board.background === 'grid' && <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="url(#board-grid)" pointerEvents="none" />}
                  {board.background === 'dots' && <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="url(#board-dots)" pointerEvents="none" />}
                  {board.background === 'ruled' && <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="url(#board-ruled)" pointerEvents="none" />}
                  {pageElements.filter((el) => el.type !== 'formula').map(renderSvgElement)}
                  {renderDraft()}
                  {marquee && (marquee.w > 0 || marquee.h > 0) && (
                    <rect className="board-marquee" x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} pointerEvents="none" />
                  )}
                </svg>

                {pageElements.filter((el) => el.type === 'formula' && el.visible !== false && el.id !== editingFormula?.id).map((el) => {
                  const selectedFormula = selectedSet.has(el.id);
                  return (
                    <div
                      key={el.id}
                      className={`board-formula-card ${selectedFormula ? 'selected' : ''}`}
                      style={{
                        left: `${((el.x ?? 0) / BOARD_W) * 100}%`,
                        top: `${((el.y ?? 0) / BOARD_H) * 100}%`,
                        fontSize: `${((el.fontSize ?? 54) / BOARD_W) * layerWidth}px`,
                        color: el.color,
                        cursor: tool === 'select' ? 'move' : 'crosshair',
                        touchAction: 'none'
                      }}
                      onPointerDown={(e) => startDrag(e, el)}
                      onDoubleClick={(e) => { e.stopPropagation(); startFormulaEdit(el); }}
                      title={`${elementSnippet(el)} — برای ویرایش دوبار بزن`}
                    >
                      {el.expr?.startsWith('tex:') ? <MathText tex={el.expr.slice(4)} /> : <MathText expr={el.expr} />}
                    </div>
                  );
                })}

                {editingFormula && (() => {
                  const el = pageElements.find((item) => item.id === editingFormula.id);
                  if (!el) return null;
                  const fs = el.fontSize ?? 54;
                  return (
                    <div
                      className="board-formula-editor-wrap no-print"
                      data-export-ignore="true"
                      style={{ left: `${((el.x ?? 0) / BOARD_W) * 100}%`, top: `${(((el.y ?? 0) - 16) / BOARD_H) * 100}%` }}
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <input
                        className={`board-formula-editor ${editingFormula.error ? 'invalid' : ''}`}
                        dir="ltr"
                        autoFocus
                        value={editingFormula.value}
                        placeholder={editingFormula.tex ? '\\frac{1}{2} + x^2' : '(x + 1)^2'}
                        aria-label="ویرایش عبارت ریاضی روی تخته"
                        title={editingFormula.tex ? 'این فرمول با LaTeX نوشته شده است' : 'عبارت ریاضی؛ مثلاً (x+1)^2 یا 2x+3=11'}
                        style={{ fontSize: `${Math.max(13, ((fs * 0.62) / BOARD_W) * layerWidth)}px` }}
                        onChange={(e) => setEditingFormula({ ...editingFormula, value: e.target.value, error: null })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); finishFormulaEdit(true); }
                          if (e.key === 'Escape') { e.preventDefault(); finishFormulaEdit(false); }
                        }}
                        onBlur={() => finishFormulaEdit(true)}
                      />
                      {editingFormula.error && <span className="board-formula-editor-error" role="alert">{editingFormula.error}</span>}
                      <span className="board-formula-editor-hint">Enter = ثبت • Esc = لغو</span>
                    </div>
                  );
                })()}

                {editingTextId && (() => {
                  const el = pageElements.find((item) => item.id === editingTextId);
                  if (!el) return null;
                  const fs = el.fontSize ?? 36;
                  const boxW = textWrapWidth(el);
                  const rows = Math.max(1, wrapBoardText(editingText, fs, boxW).length);
                  return (
                    <textarea
                      className="board-text-editor no-print"
                      data-export-ignore="true"
                      dir="rtl"
                      autoFocus
                      rows={rows}
                      value={editingText}
                      placeholder="متن را اینجا بنویس… (Enter = خط تازه، Esc = لغو)"
                      aria-label="متن روی تخته"
                      style={{
                        left: `${(((el.x ?? 0) - boxW) / BOARD_W) * 100}%`,
                        top: `${(((el.y ?? 0) - fs) / BOARD_H) * 100}%`,
                        width: `${(boxW / BOARD_W) * 100}%`,
                        fontSize: `${Math.max(14, (fs / BOARD_W) * layerWidth)}px`,
                        lineHeight: TEXT_LINE_HEIGHT,
                        color: el.color
                      }}
                      onChange={(e) => setEditingText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') { e.preventDefault(); finishTextEdit(true); }
                        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finishTextEdit(false); }
                      }}
                      onBlur={() => finishTextEdit(false)}
                      onPointerDown={(e) => e.stopPropagation()}
                    />
                  );
                })()}

                {pageElements.filter((el) => el.type === 'image' && el.visible !== false).map((el) => {
                  if (el.id !== selectedId) return null;
                  const x = el.x ?? 0;
                  const y = el.y ?? 0;
                  const w = el.w ?? 100;
                  const h = el.h ?? 100;
                  const pdfPage = el.pdfPage ?? 1;
                  const pdfPages = el.pdfPages ?? 1;
                  const busyPage = busy === 'pdf-page';
                  return (
                    <div key={`img-ctl-${el.id}`}>
                      <div
                        className="board-img-controls no-print"
                        data-export-ignore="true"
                        dir="rtl"
                        style={{
                          left: `${(x / BOARD_W) * 100}%`,
                          top: `${(y / BOARD_H) * 100}%`,
                          ...(y > 80 ? { transform: 'translateY(-100%)' } : {})
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        role="toolbar"
                        aria-label={el.pdfId ? 'کنترل صفحه و اندازه PDF' : 'کنترل اندازه تصویر'}
                      >
                        <button type="button" className="tb-btn" onClick={() => zoomImageElement(el, 1 / 1.15)} title="کوچک‌تر کردن تصویر" aria-label="کوچک‌تر کردن تصویر"><ZoomOut size={17} /></button>
                        <button type="button" className="tb-btn" onClick={() => zoomImageElement(el, 1.15)} title="بزرگ‌تر کردن تصویر" aria-label="بزرگ‌تر کردن تصویر"><ZoomIn size={17} /></button>
                        {el.animItemId && (
                          <>
                            <span className="tb-sep" />
                            <button type="button" className="tb-btn tb-anim-link" onClick={() => openConceptAnimation(el.animItemId!)} title="رفتن به انیمیشن مرتبط این صفحه" aria-label="رفتن به انیمیشن مرتبط این صفحه"><Play size={17} /></button>
                          </>
                        )}
                        {el.pdfId && (
                          <>
                            <span className="tb-sep" />
                            <button type="button" className="tb-btn" onClick={() => { void goToPdfPage(el, FIRST_PDF_PAGE); }} disabled={busyPage || pdfPage <= FIRST_PDF_PAGE} title="صفحه اول PDF" aria-label="صفحه اول PDF"><ChevronsRight size={17} /></button>
                            <button type="button" className="tb-btn" onClick={() => { void goToPdfPage(el, stepPdfPage(pdfPage, -1, pdfPages)); }} disabled={busyPage || pdfPage <= FIRST_PDF_PAGE} title="صفحه قبل PDF" aria-label="صفحه قبل PDF"><ChevronRight size={17} /></button>
                            <input
                              key={`${el.id}-${pdfPage}`}
                              className="board-img-page-input"
                              type="number"
                              dir="ltr"
                              min={1}
                              max={pdfPages}
                              defaultValue={pdfPage}
                              disabled={busyPage}
                              aria-label={`شماره صفحه PDF از ۱ تا ${faDigits(pdfPages)}`}
                              title="شماره صفحه را بنویس و Enter بزن"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const value = Number((e.target as HTMLInputElement).value);
                                  void goToPdfPage(el, value);
                                }
                              }}
                              onBlur={(e) => {
                                const value = Number(e.target.value);
                                if (value && value !== pdfPage) void goToPdfPage(el, value);
                              }}
                            />
                            <span className="board-img-page-label">از {faDigits(pdfPages)}{busyPage ? ' • در حال نمایش…' : ''}</span>
                            <button type="button" className="tb-btn" onClick={() => { void goToPdfPage(el, stepPdfPage(pdfPage, 1, pdfPages)); }} disabled={busyPage || pdfPage >= pdfPages} title="صفحه بعد PDF" aria-label="صفحه بعد PDF"><ChevronLeft size={17} /></button>
                            <button type="button" className="tb-btn" onClick={() => { void goToPdfPage(el, lastPdfPage(pdfPages)); }} disabled={busyPage || pdfPage >= pdfPages} title="صفحه آخر PDF" aria-label="صفحه آخر PDF"><ChevronsLeft size={17} /></button>
                          </>
                        )}
                        <span className="tb-sep" />
                        <span className="board-img-size-label">{faDigits(Math.round(w))}×{faDigits(Math.round(h))}</span>
                      </div>
                      <div
                        className="board-img-resize no-print"
                        data-export-ignore="true"
                        style={{ left: `${((x + w) / BOARD_W) * 100}%`, top: `${((y + h) / BOARD_H) * 100}%` }}
                        onPointerDown={startImageResize(el)}
                        title="کشیدن برای تغییر اندازه"
                        role="slider"
                        aria-label="تغییر اندازه تصویر یا صفحه PDF"
                        aria-valuenow={Math.round(w)}
                      ><Scale size={15} /></div>
                    </div>
                  );
                })}

                {pageElements.length === 0 && !draft && (
                  <div className="board-empty-hint" data-export-ignore="true">
                    <div className="empty-icon"><Pen size={26} /></div>
                    <strong>تخته آماده است</strong>
                    <span>با قلم بنویس، شکل بکش، یا از نوار ابزار یک عبارت ریاضی اضافه کن.</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="board-footer no-print ws-footer">
            <span><kbd dir="ltr">Ctrl+Z</kbd> واگرد</span>
            <span><kbd dir="ltr">P</kbd> قلم</span>
            <span><kbd dir="ltr">S</kbd> انتخاب</span>
            <span><kbd dir="ltr">Ctrl + / −</kbd> بزرگ‌نمایی</span>
            <span><kbd dir="ltr">Alt+1</kbd> پنل ابزار</span>
            <span><kbd dir="ltr">Alt+2</kbd> پنل مدیریت</span>
            <span><kbd dir="ltr">PageUp / PageDown</kbd> صفحه قبل و بعد</span>
            <span className="board-status">
              {busy === 'png' || busy === 'svg' ? 'در حال ساخت خروجی…' : busy === 'pdf' ? 'در حال خواندن PDF…' : busy === 'pdf-page' ? 'در حال نمایش صفحه PDF…' : `${activePage.title} • صفحه ${faDigits(pageIndex + 1)} از ${faDigits(pages.length)} • ${faDigits(pageElements.length)} شیء • بزرگ‌نمایی ${faDigits(Math.round(zoom * 100))}٪`}
            </span>
          </div>

          {(selectedIds.length > 0 || clipboardCount > 0) && (
            <div className="board-selbar no-print" role="toolbar" aria-label="ابزارهای انتخاب، برش، کپی و چسباندن">
              <span className="board-selbar-count">
                {selectedIds.length ? `${faDigits(selectedIds.length)} شیء انتخاب شده` : `${faDigits(clipboardCount)} شیء در حافظه`}
              </span>
              <button type="button" className="tb-btn" onClick={cutSelection} disabled={!selectedIds.length} title="برش انتخاب (Ctrl+X)" aria-label="برش انتخاب"><Scissors size={18} /></button>
              <button type="button" className="tb-btn" onClick={copySelection} disabled={!selectedIds.length} title="کپی انتخاب (Ctrl+C)" aria-label="کپی انتخاب"><Copy size={18} /></button>
              <button type="button" className="tb-btn" onClick={pasteClipboard} disabled={!clipboardCount} title="چسباندن (Ctrl+V)" aria-label="چسباندن"><ClipboardPaste size={18} /></button>
              <button type="button" className="tb-btn" onClick={deleteSelection} disabled={!selectedIds.length} title="حذف انتخاب (Delete)" aria-label="حذف انتخاب"><Trash2 size={18} /></button>
              <button type="button" className="tb-btn" onClick={() => setSelection([])} disabled={!selectedIds.length} title="لغو انتخاب (Esc)" aria-label="لغو انتخاب"><X size={18} /></button>
            </div>
          )}

          {/* Floating compact toolbar */}
          <div className="ws-toolbar no-print" role="toolbar" aria-label="نوار ابزار سریع تخته">
            <button type="button" className={`tb-btn ${leftOpen ? 'active-panel' : ''}`} onClick={() => setLayout({ leftOpen: !leftOpen })} title="پنل ابزارهای رسم و ریاضی (Alt+1)" aria-label="نمایش یا بستن پنل ابزارها" aria-pressed={leftOpen}>
              {leftOpen ? <ChevronRight size={19} /> : <ChevronLeft size={19} />}
            </button>
            <span className="tb-sep" />
            <button type="button" className="tb-btn" onClick={() => switchPageBy(-1)} disabled={pageIndex <= 0} title="صفحه قبل (PageUp)" aria-label="صفحه قبل"><ChevronRight size={19} /></button>
            <button type="button" className={`tb-btn tb-page ${rightOpen && prefs.rightCat === 'pages' ? 'active-panel' : ''}`} onClick={() => openRight('pages')} title={`صفحه‌های تخته: ${activePage.title} (${faDigits(pageIndex + 1)} از ${faDigits(pages.length)})`} aria-label={`صفحه‌های تخته؛ صفحه ${faDigits(pageIndex + 1)} از ${faDigits(pages.length)}`}>{faDigits(pageIndex + 1)}/{faDigits(pages.length)}</button>
            <button type="button" className="tb-btn" onClick={() => switchPageBy(1)} disabled={pageIndex >= pages.length - 1} title="صفحه بعد (PageDown)" aria-label="صفحه بعد"><ChevronLeft size={19} /></button>
            <span className="tb-sep" />
            <button type="button" className={`tb-btn ${tool === 'select' ? 'active' : ''}`} onClick={() => chooseTool('select')} title="انتخاب و جابه‌جایی (S)" aria-label="ابزار انتخاب و جابه‌جایی" aria-pressed={tool === 'select'}><Move size={19} /></button>
            <button type="button" className={`tb-btn ${tool === 'pen' ? 'active' : ''}`} onClick={() => chooseTool('pen')} title="قلم (P)" aria-label="قلم" aria-pressed={tool === 'pen'}><Pen size={19} /></button>
            <button type="button" className={`tb-btn ${tool === 'eraser' ? 'active' : ''}`} onClick={() => chooseTool('eraser')} title="پاک‌کن (E)" aria-label="پاک‌کن" aria-pressed={tool === 'eraser'}><Eraser size={19} /></button>
            <button type="button" className="tb-btn" onClick={() => { openLeft('expressions'); window.setTimeout(() => formulaInputRef.current?.focus(), 240); }} title="افزودن عبارت ریاضی" aria-label="افزودن عبارت ریاضی"><Sigma size={19} /></button>
            <button type="button" className="tb-btn" onClick={() => { chooseTool('rect'); openLeft('draw'); }} title="افزودن شکل هندسی" aria-label="افزودن شکل هندسی"><Square size={19} /></button>
            <button type="button" className={`tb-btn ${tool === 'text' ? 'active' : ''}`} onClick={() => { chooseTool('text'); addTextAt(); }} title="افزودن متن روی تخته (T)" aria-label="افزودن متن روی تخته" aria-pressed={tool === 'text'}><Type size={19} /></button>
            <span className="tb-sep" />
            <button type="button" className="tb-btn" onClick={undo} disabled={!canUndo} title="واگرد (Ctrl+Z)" aria-label="واگرد"><Undo2 size={19} /></button>
            <button type="button" className="tb-btn" onClick={redo} disabled={!canRedo} title="ازنو (Ctrl+Y)" aria-label="ازنو"><Redo2 size={19} /></button>
            <span className="tb-sep" />
            <button type="button" className="tb-btn" onClick={() => zoomBy(-0.15)} title="کوچک‌نمایی (Ctrl+-)" aria-label="کوچک‌نمایی"><ZoomOut size={19} /></button>
            <button type="button" className="tb-btn" onClick={() => zoomBy(0.15)} title="بزرگ‌نمایی (Ctrl+=)" aria-label="بزرگ‌نمایی"><ZoomIn size={19} /></button>
            <button type="button" className="tb-btn" onClick={() => { void toggleFullscreen(); }} title="تمام‌صفحه" aria-label="تمام‌صفحه">{fullscreen ? <Minimize size={19} /> : <Maximize size={19} />}</button>
            <span className="tb-sep" />
            <button type="button" className={`tb-btn ${rightOpen ? 'active-panel' : ''}`} onClick={() => setLayout({ rightOpen: !rightOpen })} title="پنل مدیریت، لایه‌ها و تنظیمات (Alt+2)" aria-label="نمایش یا بستن پنل مدیریت" aria-pressed={rightOpen}>
              <Layers size={19} />
            </button>
          </div>
        </div>

        {/* ============ LEFT SIDEBAR: tools ============ */}
        <aside className={`${sideClass('left', leftOpen)} no-print`} style={sideStyle('left')} aria-label="پنل ابزارهای تخته" aria-hidden={!leftOpen}>
          <div className="ws-side-inner">
            <div className="ws-side-head">
              <h2><Pen size={18} /> ابزارها و دستیار تدریس</h2>
              <div className="ws-head-actions">
                <button type="button" className={`icon-btn icon-btn-sm ${pinned ? 'active-pin' : ''}`} onClick={() => setLayout({ pinned: !pinned })} title={pinned ? 'پنل ثابت است؛ برای حالت شناور کلیک کن' : 'پنل شناور است؛ برای ثابت کردن کلیک کن'} aria-label="تغییر حالت ثابت یا شناور پنل" aria-pressed={pinned}>
                  {pinned ? <Pin size={16} /> : <PinOff size={16} />}
                </button>
                <button type="button" className="icon-btn icon-btn-sm" onClick={() => setLayout({ leftOpen: false })} title="بستن پنل" aria-label="بستن پنل ابزارها"><X size={17} /></button>
              </div>
            </div>
            <div className="ws-side-body">
              {LEFT_CATS.map(({ id, label, icon: Icon }) => (
                <div key={id} className={`ws-cat-block ${activeLeft === id ? 'active' : ''}`}>
                  <button type="button" className="ws-cat" onClick={() => setLayout({ leftCat: activeLeft === id ? null : id })} aria-expanded={activeLeft === id}>
                    <Icon size={17} /><span>{label}</span>
                    <ChevronDown size={16} className={`ws-cat-arrow ${activeLeft === id ? 'open' : ''}`} />
                  </button>
                  {activeLeft === id && (
                    <div className="ws-cat-body">
                      {id === 'draw' && (
                        <>
                          <div className="tool-grid">
                            {(Object.keys(TOOL_LABELS) as Tool[]).map((t) => {
                              const TIcon = TOOL_ICONS[t];
                              return (
                                <button key={t} type="button" className={`tool-btn ${tool === t ? 'active' : ''}`} onClick={() => { chooseTool(t); if (t === 'text') addTextAt(); }} title={t === 'text' ? 'افزودن متن روی تخته' : TOOL_LABELS[t]} aria-pressed={tool === t}>
                                  <TIcon size={18} /><span>{TOOL_LABELS[t]}</span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="side-section">
                            <div className="side-label">رنگ</div>
                            <div className="swatch-row">
                              {SWATCHES.map((c) => (
                                <button key={c} type="button" className={`swatch ${color === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`رنگ ${c}`} title={c} />
                              ))}
                              <input type="color" className="color-input" value={color} onChange={(e) => setColor(e.target.value)} title="رنگ دلخواه" aria-label="رنگ دلخواه" />
                            </div>
                            <label className="field-label">
                              <span>ضخامت قلم: {strokeWidth}</span>
                              <input type="range" min={1} max={40} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))} />
                            </label>
                          </div>
                          <div className="side-section">
                            <div className="side-label"><Type size={15} /> نوشتن متن</div>
                            <div className="inline-field">
                              <input className="input" value={textValue} onChange={(e) => setTextValue(e.target.value)} placeholder="متن فارسی…" aria-label="متن برای تخته" />
                              <button type="button" className="btn btn-ghost btn-sm" onClick={addTextAtCenter} title="افزودن متن در وسط تخته">افزودن</button>
                            </div>
                            <p className="hint-text">با زدن دکمهٔ «متن» یک کادر متن در وسط تخته ساخته می‌شود و همان‌جا تایپ می‌کنی؛ Enter یا بیرون زدن = ثبت، Esc = لغو. با ابزار متن روی هر جای تخته بزن تا متن همان‌جا ساخته شود.</p>
                            <p className="hint-text">پاک‌کن هر شیء را کامل پاک می‌کند؛ با کشیدن، چند شیء جداگانه پاک می‌شود. برای پاک کردن چند شیء با هم، آن‌ها را با ابزار انتخاب برگزین و «حذف» بزن.</p>
                          </div>
                          <div className="side-section">
                            <div className="side-label">وارد کردن فایل</div>
                            <div className="btn-row">
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => imageInputRef.current?.click()}><ImageIcon size={16} /> تصویر</button>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => pdfInputRef.current?.click()} disabled={busy === 'pdf'}>
                                <FileUp size={16} /> {busy === 'pdf' ? 'در حال خواندن…' : 'PDF'}
                              </button>
                            </div>
                            <p className="hint-text">PDF بدون اینترنت به تصویر تبدیل و روی تخته گذاشته می‌شود. تصویر یا صفحه PDF را با ابزار انتخاب جابه‌جا کن، از گوشه اندازه‌اش را بکش یا با دکمه‌های بالای آن بزرگ و کوچک کن. برای PDF با دکمه‌های بالای تصویر بین صفحه‌ها جابه‌جا شو، به صفحه اول یا آخر برو یا شماره صفحه را بنویس.</p>
                          </div>
                          <div className="side-section">
                            <div className="side-label">صفحه‌کلید میان‌بر</div>
                            <p className="hint-text"><kbd dir="ltr">P</kbd> قلم • <kbd dir="ltr">H</kbd> هایلایت • <kbd dir="ltr">E</kbd> پاک‌کن • <kbd dir="ltr">T</kbd> متن • <kbd dir="ltr">S</kbd> انتخاب • <kbd dir="ltr">L</kbd> خط • <kbd dir="ltr">R</kbd> مستطیل • <kbd dir="ltr">O</kbd> دایره</p>
                          </div>
                        </>
                      )}

                      {id === 'expressions' && (
                        <>
                          <div className="side-label"><Sigma size={15} /> عبارت ریاضی روی تخته</div>
                          <div className="inline-field">
                            <input
                              ref={formulaInputRef}
                              className={`input math-input ${formulaError ? 'invalid' : ''}`} dir="ltr" value={formulaInput}
                              onChange={(e) => { setFormulaInput(e.target.value); setFormulaError(null); }}
                              onKeyDown={(e) => { if (e.key === 'Enter') addFormula(); }}
                              placeholder="(x + 1)^2" aria-label="عبارت ریاضی برای افزودن به تخته"
                            />
                            <button type="button" className="btn btn-primary btn-sm" onClick={addFormula}><Plus size={15} /> افزودن</button>
                          </div>
                          <div className="preset-chips">
                            {FORMULA_EXAMPLES.map((ex) => (
                              <button key={ex} type="button" className="example-chip" dir="ltr" onClick={() => { setFormulaInput(ex); setFormulaError(null); }}>{ex}</button>
                            ))}
                          </div>
                          {formulaError && <p className="error-text">{formulaError}</p>}
                          {!formulaError && (
                            <div className="formula-mini-preview">
                              <MathText expr={formulaInput || '(x+1)^2'} block />
                            </div>
                          )}
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => setHwOpen(true)}><PenLine size={15} /> دست‌نویسی ریاضی</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => goToTab('expressions')}>ویرایشگر عبارت‌ها</button>
                          </div>
                          <p className="hint-text">کسر را با <code dir="ltr">a/b</code>، توان را با <code dir="ltr">^</code> و رادیکال را با <code dir="ltr">sqrt()</code> بنویس. هر عبارتی که روی تخته گذاشتی (نه فقط نمونه‌ها) بعداً قابل ویرایش است: دوبار روی آن بزن یا از پنل «تنظیمات اشکال و عبارت‌ها» دکمهٔ «ویرایش عبارت» را بزن.</p>
                        </>
                      )}

                      {id === 'algebra' && (
                        <>
                          <div className="side-label"><Scale size={15} /> حل سریع معادله</div>
                          <div className="inline-field">
                            <input
                              className={`input math-input ${quickEqError ? 'invalid' : ''}`} dir="ltr" value={quickEq}
                              onChange={(e) => { setQuickEq(e.target.value); setQuickEqError(null); }}
                              onKeyDown={(e) => { if (e.key === 'Enter') runQuickSolve(); }}
                              placeholder="2x + 3 = 11" aria-label="معادله برای حل سریع"
                            />
                            <button type="button" className="btn btn-primary btn-sm" onClick={runQuickSolve}>حل</button>
                          </div>
                          {quickEqError && <p className="error-text">{quickEqError}</p>}
                          {quickSolution && (
                            <div className="ws-quick-solution">
                              <div className="answer-label">جواب</div>
                              <MathText tex={quickSolution.answerTex} block />
                              <ol className="ws-quick-steps">
                                {quickSolution.steps.slice(1).map((s, i) => (
                                  <li key={i}><span>{s.title}:</span> <span dir="ltr">{s.equation.replace(/\*/g, '') || '—'}</span></li>
                                ))}
                              </ol>
                              <div className="btn-row">
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => addFormulaExpr(quickSolution.answer, true)}><Plus size={14} /> افزودن جواب به تخته</button>
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => animateEquation(quickEq)}><Play size={14} /> انیمیشن</button>
                              </div>
                            </div>
                          )}
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => goToTab('lab')}><Scale size={15} /> آزمایشگاه جبر بصری</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => goToTab('algebra')}>حل‌کننده کامل</button>
                          </div>
                          <p className="hint-text">در آزمایشگاه جبر بصری، معادله را مرحله‌به‌مرحله روی ترازو با کاشی‌های جبری ببین.</p>
                        </>
                      )}

                      {id === 'geometry' && (
                        <>
                          <div className="side-label"><Shapes size={15} /> شکل هندسی پویا</div>
                          <div className="lab-chip-grid">
                            {GEOMETRY_SHAPES.map((s) => (
                              <button key={s.id} type="button" className={`shape-tab ${state.geometry.shape === s.id ? 'active' : ''}`} onClick={() => { update({ geometry: { ...state.geometry, shape: s.id } }); goToTab('geometry'); }}>
                                {s.label}
                              </button>
                            ))}
                          </div>
                          <div className="side-section">
                            <label className="switch-row compact">
                              <input type="checkbox" checked={state.geometry.showGrid} onChange={(e) => update({ geometry: { ...state.geometry, showGrid: e.target.checked } })} />
                              <span><strong>شبکه مختصات</strong><small>خط‌های محور و شبکه در آزمایشگاه هندسه.</small></span>
                            </label>
                            <label className="switch-row compact">
                              <input type="checkbox" checked={state.geometry.snap} onChange={(e) => update({ geometry: { ...state.geometry, snap: e.target.checked } })} />
                              <span><strong>چسبیدن به شبکه ۰٫۵</strong><small>رأس‌ها روی نقطه‌های نیم‌واحدی می‌نشینند.</small></span>
                            </label>
                          </div>
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => goToTab('geometry')}><Shapes size={15} /> باز کردن آزمایشگاه هندسه</button>
                          </div>
                        </>
                      )}

                      {id === 'graphs' && (
                        <>
                          <div className="side-label"><LineChart size={15} /> افزودن سریع تابع</div>
                          <div className="inline-field">
                            <input
                              className="input math-input" dir="ltr" value={quickFn}
                              onChange={(e) => setQuickFn(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') addQuickFunction(); }}
                              placeholder="x^2" aria-label="تابع برای افزودن به نمودار"
                            />
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => addQuickFunction()}><Plus size={15} /> افزودن</button>
                          </div>
                          <div className="preset-chips">
                            {GRAPH_EXAMPLES.map((ex) => (
                              <button key={ex} type="button" className="example-chip" dir="ltr" onClick={() => addQuickFunction(ex)}>{ex}</button>
                            ))}
                          </div>
                          <p className="hint-text">تابع‌های فعلی: <span dir="ltr">{state.graph.functions.map((f) => f.expr).join(' , ')}</span></p>
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => goToTab('graph')}><LineChart size={15} /> باز کردن نمودارها</button>
                          </div>
                        </>
                      )}

                      {id === 'three' && (
                        <>
                          <div className="side-label"><Box size={15} /> شکل سه‌بعدی</div>
                          <div className="lab-chip-grid">
                            {SOLIDS.map((s) => (
                              <button key={s.id} type="button" className={`shape-tab ${state.three.solid === s.id ? 'active' : ''}`} onClick={() => { update({ three: { ...state.three, solid: s.id } }); goToTab('three'); }}>
                                {s.label}
                              </button>
                            ))}
                          </div>
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => goToTab('three')}><Box size={15} /> باز کردن فضای سه‌بعدی</button>
                          </div>
                          <p className="hint-text">چرخش، گسترده، تا شدن و محاسبه زنده حجم و مساحت سطح در بخش سه‌بعدی در دسترس است.</p>
                        </>
                      )}

                      {id === 'transforms' && (
                        <>
                          <div className="side-label"><RotateCcw size={15} /> تبدیل هندسی</div>
                          <div className="ws-link-list">
                            {TRANSFORM_QUICK.map((t) => (
                              <button key={t.id} type="button" className={`lab-chip-grid-btn ${state.geometry.transform === t.id ? 'active' : ''}`} onClick={() => { update({ geometry: { ...state.geometry, shape: 'triangle', transform: t.id } }); goToTab('geometry'); }}>
                                {t.label}
                              </button>
                            ))}
                          </div>
                          <div className="btn-row ws-mt">
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => goToTab('geometry')}><RotateCcw size={15} /> آزمایشگاه تبدیل‌ها</button>
                          </div>
                          <p className="hint-text">در آزمایشگاه هندسه، لغزنده‌های زاویه، مرکز دوران، بردار انتقال، محور تقارن و نسبت تشابه را تنظیم کن.</p>
                        </>
                      )}

                      {id === 'mathlab' && (
                        <>
                          <div className="side-label"><FlaskConical size={15} /> رفتن به بخش‌ها</div>
                          <div className="ws-link-list">
                            <button type="button" className="lab-chip-grid-btn" onClick={() => goToTab('lab')}>آزمایشگاه جبر بصری و هندسه از جبر</button>
                            <button type="button" className="lab-chip-grid-btn" onClick={() => goToTab('library')}>کتابخانه هوشمند ریاضی هفتم تا نهم</button>
                            <button type="button" className="lab-chip-grid-btn" onClick={() => goToTab('animation')}>انیمیشن‌های ریاضی و پیش‌تنظیم‌ها</button>
                            <button type="button" className="lab-chip-grid-btn" onClick={() => goToTab('worksheet')}>کاربرگ و آزمون</button>
                            <button type="button" className="lab-chip-grid-btn" onClick={() => setHwOpen(true)}>دست‌نویسی ریاضی (آفلاین)</button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="ws-resizer" onPointerDown={startResize('left')} title="کشیدن برای تغییر عرض پنل" role="separator" aria-label="تغییر عرض پنل ابزارها" />
          </div>
        </aside>
      </div>

      {hwOpen && (
        <HandwritingPad
          onClose={() => setHwOpen(false)}
          onInsert={(expr, label) => addFormulaExpr(expr, true)}
        />
      )}
    </div>
  );
}

export default BoardTab;
