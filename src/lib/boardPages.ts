import type { BoardBackground, BoardElement, BoardPage, BoardState } from '../types';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Convert Latin digits of a number or text to Persian digits. */
export function faDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function pageTitle(index: number): string {
  return `صفحه ${faDigits(index)}`;
}

function newPageId(): string {
  return `page_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function createBoardPage(title?: string, elements: BoardElement[] = []): BoardPage {
  return { id: newPageId(), title: title?.trim() || pageTitle(1), elements: [...elements] };
}

export function createBoardState(): BoardState {
  const first = createBoardPage(pageTitle(1));
  return { pages: [first], activePageId: first.id, background: 'grid' };
}

export function activeBoardPage(board: BoardState | undefined | null): BoardPage {
  const pages = Array.isArray(board?.pages) ? board!.pages : [];
  const found = pages.find((page) => page.id === board?.activePageId);
  if (found) return found;
  if (pages.length) return pages[0];
  // Never return undefined to the UI: a board always has at least one page.
  return { id: 'page_missing', title: pageTitle(1), elements: [] };
}

/** Elements of the active page. */
export function activeElements(board: BoardState | undefined | null): BoardElement[] {
  return activeBoardPage(board).elements ?? [];
}

/** Total number of elements on all pages. */
export function totalElements(board: BoardState | undefined | null): number {
  const pages = Array.isArray(board?.pages) ? board!.pages : [];
  return pages.reduce((sum, page) => sum + (Array.isArray(page.elements) ? page.elements.length : 0), 0);
}

export function hasAnyElements(board: BoardState | undefined | null): boolean {
  return totalElements(board) > 0;
}

function newElementId(): string {
  return `el_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

/** Return a copy of a page with fresh element ids so both pages stay independent. */
export function duplicateBoardPage(page: BoardPage, title?: string): BoardPage {
  const elements = (page.elements ?? []).map((el) => {
    const copy: BoardElement = { ...el, id: newElementId() };
    if (el.points) copy.points = el.points.map((p) => ({ ...p }));
    return copy;
  });
  return { id: newPageId(), title: title?.trim() || `${page.title} (رونوشت)`, elements };
}

/** Replace the elements of the active page and keep every other page untouched. */
export function patchActiveElements(board: BoardState, elements: BoardElement[]): BoardState {
  const pages = Array.isArray(board.pages) && board.pages.length ? board.pages : [createBoardPage(pageTitle(1))];
  const activeId = pages.some((page) => page.id === board.activePageId) ? board.activePageId : pages[0].id;
  return {
    ...board,
    activePageId: activeId,
    pages: pages.map((page) => (page.id === activeId ? { ...page, elements } : page))
  };
}

function normalizeBackground(value: unknown): BoardBackground {
  return value === 'dots' || value === 'plain' || value === 'ruled' ? value : 'grid';
}

/**
 * Migrate old single-board saves (`board.elements`) into the first page and
 * sanitize page data from imported files.
 */
export function hydrateBoard(raw: unknown): BoardState {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Partial<BoardState> & { elements?: unknown };
  const pages: BoardPage[] = [];
  if (Array.isArray(source.pages)) {
    source.pages.forEach((item, index) => {
      if (!item || typeof item !== 'object') return;
      const page = item as Partial<BoardPage>;
      pages.push({
        id: typeof page.id === 'string' && page.id ? page.id : newPageId(),
        title: typeof page.title === 'string' && page.title.trim() ? page.title : pageTitle(index + 1),
        elements: Array.isArray(page.elements) ? (page.elements as BoardElement[]).filter((el) => el && typeof el === 'object') : []
      });
    });
  }
  if (!pages.length) {
    const legacy = Array.isArray(source.elements) ? (source.elements as BoardElement[]).filter((el) => el && typeof el === 'object') : [];
    pages.push(createBoardPage(pageTitle(1), legacy));
  }
  const activePageId = pages.some((page) => page.id === source.activePageId) ? source.activePageId as string : pages[0].id;
  return { pages, activePageId, background: normalizeBackground(source.background) };
}
