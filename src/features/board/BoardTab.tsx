import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  MousePointer2, Pen, Highlighter, Eraser, Type, Slash, Square, Circle as CircleIcon,
  Undo2, Redo2, Trash2, Image as ImageIcon, FileUp, Download, Eye, EyeOff,
  ChevronUp, ChevronDown, Copy, PanelRightClose, PanelRightOpen, Layers, Sigma, Check, X, Grid3X3, Eraser as ClearIcon, Plus
} from 'lucide-react';
import { useApp } from '../../context';
import type { BoardElement } from '../../types';
import { uid } from '../../lib/defaults';
import { expressionToTex, mathErrorMessage } from '../../lib/coreMath';
import { equationToTex } from '../../lib/algebra';
import { distancePointToLine, type Point } from '../../lib/geometry';
import { MathText } from '../../components/MathText';

type Tool = 'select' | 'pen' | 'highlighter' | 'eraser' | 'text' | 'line' | 'rect' | 'ellipse';

const BOARD_W = 1200;
const BOARD_H = 720;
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function elementSnippet(el: BoardElement): string {
  if (el.type === 'text') return (el.text ?? '').slice(0, 26) || 'متن';
  if (el.type === 'formula') return (el.expr ?? '').slice(0, 28) || 'فرمول';
  if (el.type === 'image') return 'تصویر واردشده';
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
    case 'text':
      return p.x >= x - tolerance && p.x <= x + Math.max(80, (el.text?.length ?? 1) * (el.fontSize ?? 34) * 0.62) + tolerance &&
        p.y >= y - (el.fontSize ?? 34) && p.y <= y + 16;
    case 'formula':
      return p.x >= x - tolerance && p.x <= x + 250 && p.y >= y - 20 && p.y <= y + 76;
    case 'image':
      return p.x >= x && p.x <= x + (el.w ?? 0) && p.y >= y && p.y <= y + (el.h ?? 0);
    default:
      return false;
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

export function BoardTab() {
  const { state, update, notify, projectVersion } = useApp();
  const board = state.board;
  const boardRef = useRef(board);
  boardRef.current = board;
  const elementsRef = useRef<BoardElement[]>(board.elements);
  elementsRef.current = board.elements;
  const pastRef = useRef<BoardElement[][]>([]);
  const futureRef = useRef<BoardElement[][]>([]);

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#1e293b');
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [textValue, setTextValue] = useState('');
  const [formulaInput, setFormulaInput] = useState('(x + 1)^2');
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<BoardElement | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [boardWidth, setBoardWidth] = useState(900);
  const [busy, setBusy] = useState<string | null>(null);
  const [historyTick, setHistoryTick] = useState(0);

  const svgRef = useRef<SVGSVGElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const drawRef = useRef<{ mode: 'draw' | 'shape'; start: Point; pointerId: number } | null>(null);
  const eraseRef = useRef(false);
  const dragRef = useRef<{ id: string; start: Point; originalAll: BoardElement[]; original: BoardElement; moved: boolean } | null>(null);

  const selected = board.elements.find((el) => el.id === selectedId) ?? null;

  const applyElements = useCallback((next: BoardElement[]) => {
    elementsRef.current = next;
    update({ board: { ...boardRef.current, elements: next } });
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
    setSelectedId((id) => (id && previous.some((el) => el.id === id) ? id : null));
  }, [applyElements]);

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
    setSelectedId(null);
    setDraft(null);
    setHistoryTick((t) => t + 1);
  }, [projectVersion]);

  // Keep the HTML formula overlay at the same scale as the SVG viewBox.
  useEffect(() => {
    const node = artboardRef.current;
    if (!node) return;
    const measure = () => setBoardWidth(node.clientWidth || 900);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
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
      const moved = shifted(drag.original, dx, dy);
      applyElements(elementsRef.current.map((el) => (el.id === drag.id ? moved : el)));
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if (mod && key === 'y') { e.preventDefault(); redo(); return; }
      if (mod || e.altKey) return;
      if (key === 'delete' || key === 'backspace') {
        if (dragRef.current) return;
        const id = selectedId;
        if (!id) return;
        e.preventDefault();
        commit(elementsRef.current.filter((el) => el.id !== id));
        setSelectedId(null);
        return;
      }
      if (key === 'escape') { setSelectedId(null); return; }
      const shortcuts: Record<string, Tool> = { p: 'pen', h: 'highlighter', e: 'eraser', t: 'text', s: 'select' };
      if (shortcuts[key]) chooseTool(shortcuts[key]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, undo, redo, commit]);

  const onSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const p = toWorld(e.clientX, e.clientY);
    if (tool === 'select') {
      setSelectedId(null);
      return;
    }
    if (tool === 'eraser') {
      eraseRef.current = true;
      eraseAt(p);
      return;
    }
    if (tool === 'text') {
      const text = textValue.trim() || 'متن';
      const el: BoardElement = {
        id: uid('el'), type: 'text', color, strokeWidth: 2, visible: true,
        x: clamp(p.x, 10, BOARD_W - 200), y: clamp(p.y, 40, BOARD_H - 20), text, fontSize: 36
      };
      commit([...elementsRef.current, el]);
      setSelectedId(el.id);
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
      setSelectedId(finalElement.id);
    }
  };

  const eraseAt = (p: Point) => {
    for (let i = elementsRef.current.length - 1; i >= 0; i--) {
      const el = elementsRef.current[i];
      if (hitElement(el, p, 10)) {
        const next = elementsRef.current.filter((item) => item.id !== el.id);
        pastRef.current.push(elementsRef.current);
        if (pastRef.current.length > 60) pastRef.current.shift();
        futureRef.current = [];
        applyElements(next);
        setSelectedId((id) => (id === el.id ? null : id));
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
    setSelectedId(el.id);
    dragRef.current = { id: el.id, start: toWorld(e.clientX, e.clientY), originalAll: elementsRef.current, original: el, moved: false };
  };

  const selectAndMaybeDrag = (el: BoardElement): ReactPointerEvent => undefined as never;

  const addFormula = () => {
    const expr = formulaInput.trim();
    if (!expr) { setFormulaError('یک عبارت ریاضی بنویس؛ مثلاً (x+1)^2 یا 2x+3=11.'); return; }
    try {
      if (expr.includes('=')) equationToTex(expr); else expressionToTex(expr);
    } catch (error) {
      setFormulaError(mathErrorMessage(error));
      return;
    }
    setFormulaError(null);
    const offset = (board.elements.length % 6) * 26;
    const el: BoardElement = {
      id: uid('el'), type: 'formula', color: '#312e81', strokeWidth: 2, visible: true,
      x: 90 + offset, y: 80 + offset, expr, fontSize: 54
    };
    commit([...elementsRef.current, el]);
    setSelectedId(el.id);
  };

  const addTextAtCenter = () => {
    const text = textValue.trim();
    if (!text) { notify('ابتدا متن را در کادر بنویس.', 'info'); return; }
    const el: BoardElement = {
      id: uid('el'), type: 'text', color, strokeWidth: 2, visible: true,
      x: 160, y: 220, text, fontSize: 40
    };
    commit([...elementsRef.current, el]);
    setSelectedId(el.id);
  };

  const addImage = (src: string, naturalW: number, naturalH: number) => {
    const maxW = 560;
    const maxH = 420;
    const scale = Math.min(maxW / Math.max(1, naturalW), maxH / Math.max(1, naturalH), 1);
    const w = Math.max(60, naturalW * scale);
    const h = Math.max(40, naturalH * scale);
    const offset = (board.elements.length % 5) * 24;
    const el: BoardElement = {
      id: uid('el'), type: 'image', color: '#334155', strokeWidth: 0, visible: true,
      x: 80 + offset, y: 70 + offset, w, h, src
    };
    commit([...elementsRef.current, el]);
    setSelectedId(el.id);
    notify('تصویر روی تخته قرار گرفت. با ابزار انتخاب می‌توانی آن را جابه‌جا کنی.', 'success');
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
      const pdfjs = await import('pdfjs-dist');
      const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
      const data = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data }).promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.6 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');
      const renderTask = page.render({ canvas, canvasContext: ctx, viewport } as Parameters<typeof page.render>[0]);
      await renderTask.promise;
      const src = canvas.toDataURL('image/png');
      addImage(src, canvas.width, canvas.height);
      notify(`صفحه اول PDF (${pdf.numPages} صفحه) روی تخته قرار گرفت.`, 'success');
      void pdf.loadingTask.destroy();
    } catch (error) {
      console.error('PDF import failed:', error);
      notify('خواندن PDF ممکن نشد. فایل ممکن است رمزدار یا خراب باشد. می‌توانی صفحه را به‌صورت تصویر وارد کنی.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const exportBoard = async (kind: 'png' | 'svg') => {
    const node = artboardRef.current;
    if (!node) return;
    setBusy(kind);
    setSelectedId(null);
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

  const deleteSelected = () => {
    if (!selected) return;
    commit(elementsRef.current.filter((el) => el.id !== selected.id));
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    if (!selected) return;
    const copy = shifted({ ...selected, id: uid('el') }, 28, 28);
    commit([...elementsRef.current, copy]);
    setSelectedId(copy.id);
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
    setSelectedId(null);
  };

  const strokeWidthFor = (el: BoardElement) => el.strokeWidth;
  const canUndo = pastRef.current.length > 0;
  const canRedo = futureRef.current.length > 0;
  void historyTick;

  const renderSvgElement = (el: BoardElement) => {
    if (el.visible === false) return null;
    const isSelected = el.id === selectedId;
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
      case 'text':
        return (
          <text
            key={el.id} {...common}
            x={el.x ?? 0} y={el.y ?? 0} fill={el.color}
            fontSize={el.fontSize ?? 36} fontWeight={700} fontFamily="Vazirmatn, Tahoma, sans-serif"
            style={{ direction: 'rtl', cursor: tool === 'select' ? 'move' : 'crosshair' }}
          >
            {el.text}
          </text>
        );
      case 'image':
        return (
          <image
            key={el.id} {...common}
            href={el.src} x={el.x ?? 0} y={el.y ?? 0} width={el.w ?? 100} height={el.h ?? 100}
            preserveAspectRatio="xMidYMid meet"
          />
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

  const reverseLayers = [...board.elements].reverse();

  return (
    <div className="tab-panel board-tab">
      <input
        ref={imageInputRef} type="file" accept="image/*" hidden
        onChange={(e) => { onImageFile(e.target.files?.[0]); e.target.value = ''; }}
      />
      <input
        ref={pdfInputRef} type="file" accept="application/pdf,.pdf" hidden
        onChange={(e) => { void onPdfFile(e.target.files?.[0]); e.target.value = ''; }}
      />

      <div className="board-layout">
        {panelOpen && (
          <aside className="board-side card no-print">
            <div className="side-head">
              <h3>ابزارهای تخته</h3>
              <button type="button" className="icon-btn icon-btn-sm" onClick={() => setPanelOpen(false)} title="بستن پنل ابزار" aria-label="بستن پنل ابزار">
                <PanelRightClose size={18} />
              </button>
            </div>

            <div className="tool-grid">
              {(Object.keys(TOOL_LABELS) as Tool[]).map((t) => {
                const Icon = TOOL_ICONS[t];
                return (
                  <button
                    key={t} type="button" className={`tool-btn ${tool === t ? 'active' : ''}`}
                    onClick={() => chooseTool(t)} title={`${TOOL_LABELS[t]}${t === 'pen' ? ' (P)' : t === 'highlighter' ? ' (H)' : t === 'eraser' ? ' (E)' : t === 'text' ? ' (T)' : t === 'select' ? ' (S)' : ''}`}
                    aria-pressed={tool === t}
                  >
                    <Icon size={18} /><span>{TOOL_LABELS[t]}</span>
                  </button>
                );
              })}
            </div>

            <div className="side-section">
              <div className="side-label">رنگ</div>
              <div className="swatch-row">
                {SWATCHES.map((c) => (
                  <button
                    key={c} type="button" className={`swatch ${color === c ? 'active' : ''}`} style={{ background: c }}
                    onClick={() => setColor(c)} aria-label={`رنگ ${c}`} title={c}
                  />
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
              <p className="hint-text">با ابزار «متن» روی هر جای تخته کلیک کن تا متن همان‌جا نوشته شود.</p>
            </div>

            <div className="side-section">
              <div className="side-label"><Sigma size={15} /> عبارت ریاضی روی تخته</div>
              <div className="inline-field">
                <input
                  className={`input math-input ${formulaError ? 'invalid' : ''}`} dir="ltr" value={formulaInput}
                  onChange={(e) => { setFormulaInput(e.target.value); setFormulaError(null); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') addFormula(); }}
                  placeholder="(x + 1)^2" aria-label="عبارت ریاضی برای افزودن به تخته"
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={addFormula}><Plus size={15} /> افزودن</button>
              </div>
              {formulaError && <p className="error-text">{formulaError}</p>}
              {!formulaError && (
                <div className="formula-mini-preview">
                  <MathText expr={formulaInput || '(x+1)^2'} block />
                </div>
              )}
            </div>

            <div className="side-section">
              <div className="side-label">وارد کردن فایل</div>
              <div className="btn-row">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => imageInputRef.current?.click()}><ImageIcon size={16} /> تصویر</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => pdfInputRef.current?.click()} disabled={busy === 'pdf'}>
                  <FileUp size={16} /> {busy === 'pdf' ? 'در حال خواندن…' : 'PDF (صفحه اول)'}
                </button>
              </div>
              <p className="hint-text">PDF به تصویر تبدیل و روی تخته گذاشته می‌شود؛ این کار بدون اینترنت انجام می‌شود.</p>
            </div>

            <div className="side-section">
              <div className="side-label">پس‌زمینه</div>
              <div className="segmented segmented-sm">
                {(['grid', 'dots', 'plain'] as const).map((bg) => (
                  <button
                    key={bg} type="button" className={board.background === bg ? 'active' : ''}
                    onClick={() => update({ board: { ...board, background: bg } })}
                  >
                    {bg === 'grid' ? 'شبکه' : bg === 'dots' ? 'نقطه‌ای' : 'ساده'}
                  </button>
                ))}
              </div>
            </div>

            <div className="side-section">
              <div className="side-label"><Layers size={15} /> لایه‌ها و اشیا ({board.elements.length})</div>
              {board.elements.length === 0 ? (
                <p className="hint-text">هنوز چیزی روی تخته نیست. با قلم بنویس یا یک فرمول اضافه کن.</p>
              ) : (
                <ul className="layer-list">
                  {reverseLayers.map((el) => (
                    <li key={el.id} className={`layer-item ${selectedId === el.id ? 'selected' : ''}`}>
                      <button type="button" className="layer-select" onClick={() => { setSelectedId(el.id); if (tool !== 'select') setTool('select'); }} title={elementSnippet(el)}>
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
            </div>

            {selected && (
              <div className="side-section selected-props">
                <div className="side-label">شیء انتخاب‌شده: {ELEMENT_LABELS[selected.type]}</div>
                <label className="field-label">
                  <span>رنگ</span>
                  <input type="color" className="color-input-wide" value={selected.color} onChange={(e) => updateSelected({ color: e.target.value })} />
                </label>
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
                  <button type="button" className="btn btn-ghost btn-sm" onClick={duplicateSelected}><Copy size={15} /> تکثیر</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={deleteSelected}><Trash2 size={15} /> حذف</button>
                </div>
              </div>
            )}
          </aside>
        )}

        <div className="board-main">
          <div className="board-actions no-print">
            {!panelOpen && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPanelOpen(true)}><PanelRightOpen size={17} /> نمایش ابزارها</button>
            )}
            <div className="btn-row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={undo} disabled={!canUndo} title="واگرد (Ctrl+Z)"><Undo2 size={16} /> واگرد</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={redo} disabled={!canRedo} title="ازنو (Ctrl+Y)"><Redo2 size={16} /> ازنو</button>
            </div>
            <div className="spacer" />
            <div className="btn-row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearBoard} disabled={!board.elements.length}><ClearIcon size={16} /> پاک کردن تخته</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void exportBoard('png'); }} disabled={busy !== null}><Download size={16} /> PNG</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void exportBoard('svg'); }} disabled={busy !== null}>SVG</button>
            </div>
          </div>

          <div className="board-artboard-wrap">
            <div
              ref={artboardRef}
              className={`board-artboard bg-${board.background}`}
              style={{ touchAction: 'none' }}
            >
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
                </defs>
                <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="#ffffff" />
                {board.background === 'grid' && <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="url(#board-grid)" pointerEvents="none" />}
                {board.background === 'dots' && <rect x="0" y="0" width={BOARD_W} height={BOARD_H} fill="url(#board-dots)" pointerEvents="none" />}
                {board.elements.filter((el) => el.type !== 'formula').map(renderSvgElement)}
                {renderDraft()}
              </svg>

              {board.elements.filter((el) => el.type === 'formula' && el.visible !== false).map((el) => {
                const selectedFormula = el.id === selectedId;
                return (
                  <div
                    key={el.id}
                    className={`board-formula-card ${selectedFormula ? 'selected' : ''}`}
                    style={{
                      left: `${((el.x ?? 0) / BOARD_W) * 100}%`,
                      top: `${((el.y ?? 0) / BOARD_H) * 100}%`,
                      fontSize: `${((el.fontSize ?? 54) / BOARD_W) * boardWidth}px`,
                      color: el.color,
                      cursor: tool === 'select' ? 'move' : 'crosshair',
                      touchAction: 'none'
                    }}
                    onPointerDown={(e) => startDrag(e, el)}
                    title={elementSnippet(el)}
                  >
                    <MathText expr={el.expr} />
                  </div>
                );
              })}

              {board.elements.length === 0 && !draft && (
                <div className="board-empty-hint" data-export-ignore="true">
                  <div className="empty-icon"><Pen size={26} /></div>
                  <strong>تخته آماده است</strong>
                  <span>با قلم بنویس، شکل بکش، یا یک عبارت ریاضی اضافه کن.</span>
                </div>
              )}
            </div>
          </div>

          <div className="board-footer no-print">
            <span><kbd dir="ltr">Ctrl+Z</kbd> واگرد</span>
            <span><kbd dir="ltr">P</kbd> قلم</span>
            <span><kbd dir="ltr">H</kbd> هایلایت</span>
            <span><kbd dir="ltr">T</kbd> متن</span>
            <span><kbd dir="ltr">S</kbd> انتخاب</span>
            <span><kbd dir="ltr">Delete</kbd> حذف</span>
            <span className="board-status">{busy === 'png' || busy === 'svg' ? 'در حال ساخت خروجی…' : `${board.elements.length} شیء روی تخته`}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
