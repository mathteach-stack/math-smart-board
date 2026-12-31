import type { BoardElement } from '../types';
import { layoutBoardText } from './boardText';

/** Axis-aligned box in board units (1200 × 720). */
export interface BoardBox { x: number; y: number; w: number; h: number }

export function textBoxWidth(el: BoardElement): number {
  return Math.max(80, layoutBoardText(el).width);
}

/** Bounding box of one board element, used for marquee selection and hit tests. */
export function elementBox(el: BoardElement): BoardBox {
  const x = el.x ?? 0;
  const y = el.y ?? 0;
  switch (el.type) {
    case 'path': {
      const pts = el.points ?? [];
      if (!pts.length) return { x, y, w: 0, h: 0 };
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const pad = Math.max(6, el.strokeWidth);
      const minX = Math.min(...xs) - pad;
      const minY = Math.min(...ys) - pad;
      return { x: minX, y: minY, w: Math.max(...xs) - minX + pad, h: Math.max(...ys) - minY + pad };
    }
    case 'line': {
      const x2 = el.x2 ?? 0;
      const y2 = el.y2 ?? 0;
      const pad = Math.max(6, el.strokeWidth);
      const minX = Math.min(x, x2) - pad;
      const minY = Math.min(y, y2) - pad;
      return { x: minX, y: minY, w: Math.abs(x2 - x) + pad * 2, h: Math.abs(y2 - y) + pad * 2 };
    }
    case 'rect':
      return { x, y, w: el.w ?? 0, h: el.h ?? 0 };
    case 'ellipse': {
      const rx = Math.max(5, el.w ?? 10);
      const ry = Math.max(5, el.h ?? 10);
      return { x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 };
    }
    case 'text': {
      const layout = layoutBoardText(el);
      return {
        x: layout.boxLeft, y: layout.boxTop,
        w: Math.max(80, layout.width), h: Math.max(layout.fontSize, layout.boxBottom - layout.boxTop)
      };
    }
    case 'formula':
      return { x, y: y - 20, w: 250, h: 96 };
    case 'image':
      return { x, y, w: el.w ?? 100, h: el.h ?? 100 };
    default:
      return { x, y, w: 0, h: 0 };
  }
}

export function normalizeRect(a: { x: number; y: number }, b: { x: number; y: number }): BoardBox {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}

export function boxesIntersect(a: BoardBox, b: BoardBox): boolean {
  return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
}

/** Ids of visible elements that intersect a marquee box. */
export function elementsInBox(elements: BoardElement[], box: BoardBox): string[] {
  return elements.filter((el) => el.visible !== false && boxesIntersect(elementBox(el), box)).map((el) => el.id);
}

/** Deep-enough copy for the clipboard (points are copied so later moves stay independent). */
export function cloneForClipboard(elements: BoardElement[]): BoardElement[] {
  return elements.map((el) => ({ ...el, ...(el.points ? { points: el.points.map((p) => ({ ...p })) } : {}) }));
}

/** Paste clipboard elements at a new offset with fresh ids. */
export function pasteElements(clipboard: BoardElement[], dx: number, dy: number, newId: (index: number) => string): BoardElement[] {
  return clipboard.map((el, index) => {
    const copy: BoardElement = { ...el, id: newId(index) };
    if (el.points) copy.points = el.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
    if (el.type === 'line') {
      copy.x = (el.x ?? 0) + dx; copy.y = (el.y ?? 0) + dy;
      copy.x2 = (el.x2 ?? 0) + dx; copy.y2 = (el.y2 ?? 0) + dy;
    } else if (el.type !== 'path') {
      copy.x = (el.x ?? 0) + dx; copy.y = (el.y ?? 0) + dy;
    }
    return copy;
  });
}
