import { TEXTBOOKS, BOOKS_BY_ID } from './books';
import type { TBBookMeta, TBGradeFilter, TBItem, TBTypeFilter } from './types';
import { C705_ITEMS } from './C705';
import { C805_ITEMS } from './C805';
import { C905_ITEMS } from './C905';
import { C723_ITEMS } from './C723';
import { C823_ITEMS } from './C823';
import { C923_ITEMS } from './C923';
import { ACTIVITY_ITEMS } from './activities';
import { FILL_ITEMS } from './fill';

export * from './types';
export { TEXTBOOKS, BOOKS_BY_ID };

export const ALL_ITEMS: TBItem[] = [...C705_ITEMS, ...C805_ITEMS, ...C905_ITEMS, ...C723_ITEMS, ...C823_ITEMS, ...C923_ITEMS, ...ACTIVITY_ITEMS, ...FILL_ITEMS];

const ITEM_BY_ID = new Map(ALL_ITEMS.map((i) => [i.id, i]));
export const getItem = (id: string | null | undefined): TBItem | null => (id ? ITEM_BY_ID.get(id) ?? null : null);

export const TYPE_LABELS: Record<TBItem['type'], string> = {
  concept: 'مفهوم و توضیح', formula: 'فرمول', question: 'پرسش تعاملی', animation: 'انیمیشن مفهومی', activity: 'فعالیت'
};

export const ORIGIN_LABELS: Record<TBItem['origin'], string> = {
  textbook: 'برگرفته از کتاب',
  supplementary: 'تألیفی بر پایه کتاب'
};

export interface TBFilter {
  bookId?: string; grade?: TBGradeFilter; chapterNo?: number | 'all'; lesson?: string | 'all'; type?: TBTypeFilter; sceneKind?: string | 'all'; query?: string;
}

export function filterItems(filter: TBFilter): TBItem[] {
  const q = (filter.query ?? '').trim().toLowerCase();
  return ALL_ITEMS.filter((item) => {
    if (filter.bookId && filter.bookId !== 'all' && item.book !== filter.bookId) return false;
    if (filter.grade && filter.grade !== 'all') {
      if (filter.grade === 'enrichment') { if (item.kind !== 'enrichment') return false; }
      else if (item.grade !== filter.grade) return false;
    }
    if (filter.chapterNo && filter.chapterNo !== 'all' && item.chapterNo !== filter.chapterNo) return false;
    if (filter.lesson && filter.lesson !== 'all' && item.lesson !== filter.lesson) return false;
    if (filter.type && filter.type !== 'all' && item.type !== filter.type) return false;
    if (filter.sceneKind && filter.sceneKind !== 'all' && item.scene !== filter.sceneKind) return false;
    if (q) {
      const hay = [item.title, item.body, item.topic, item.lesson, item.chapter, item.tags?.join(' ')].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/** All items that carry an animation scene (used by the concept animation lab). */
export const SCENE_ITEMS: TBItem[] = ALL_ITEMS.filter((i) => Boolean(i.scene));

export interface TBBookStats {
  book: TBBookMeta;
  pages: number;
  textPages: number;
  noTextPages: number;
  visualPages: number;
  diagramPages: number;
  contentPages: number;
  implementedPages: number;
  animationPages: number;
  items: number;
  concepts: number;
  formulas: number;
  questions: number;
  animations: number;
  activities: number;
  diagrams: number;
  originals: number;
  supplementary: number;
  readPercent: number;
  analyzedPercent: number;
  extractedPercent: number;
  implementedPercent: number;
  animatedPercent: number;
  unresolved: string[];
}

export interface TBDashboard {
  books: TBBookStats[];
  totals: { pages: number; textPages: number; visualPages: number; items: number; formulas: number; questions: number; diagrams: number; animations: number; activities: number; concepts: number; sceneKinds: number; };
}

export function computeBookStats(book: TBBookMeta): TBBookStats {
  const items = ALL_ITEMS.filter((i) => i.book === book.id);
  const pagesOf = (pred: (i: TBItem) => boolean) => new Set(items.filter(pred).map((i) => i.pdfPage).filter((p): p is number => typeof p === 'number' && p > 0 && p <= book.pdfPages)).size;
  const contentPages = pagesOf(() => true);
  const implementedPages = pagesOf((i) => i.type !== 'concept');
  const animationPages = pagesOf((i) => i.type === 'animation' && Boolean(i.scene));
  const textPages = book.processing.textPages;
  const pages = book.pdfPages;
  const pct = (n: number) => Math.round((n / pages) * 1000) / 10;
  const unresolved: string[] = [...book.processing.issues];
  const notVisited = pages - book.processing.visuallyInspected.length;
  if (notVisited > 0) unresolved.push(`${notVisited} صفحه هنوز به‌صورت تصویری بازبینی نشده است (فقط متن آن خوانده شده).`);
  return {
    book, pages, textPages, noTextPages: book.processing.noTextPages.length, visualPages: book.processing.visuallyInspected.length,
    diagramPages: book.processing.diagramPages, contentPages, implementedPages, animationPages,
    items: items.length,
    concepts: items.filter((i) => i.type === 'concept').length,
    formulas: items.filter((i) => i.type === 'formula').length,
    questions: items.filter((i) => i.type === 'question').length,
    animations: items.filter((i) => i.type === 'animation').length,
    activities: items.filter((i) => i.type === 'activity').length,
    diagrams: items.filter((i) => Boolean(i.diagram)).length,
    originals: items.filter((i) => i.origin === 'textbook').length,
    supplementary: items.filter((i) => i.origin === 'supplementary').length,
    readPercent: pct(textPages), analyzedPercent: pct(textPages), extractedPercent: pct(contentPages), implementedPercent: pct(implementedPages), animatedPercent: pct(animationPages),
    unresolved
  };
}

export function computeDashboard(): TBDashboard {
  const books = TEXTBOOKS.map(computeBookStats);
  const sum = (fn: (b: TBBookStats) => number) => books.reduce((acc, b) => acc + fn(b), 0);
  return {
    books,
    totals: {
      pages: sum((b) => b.pages), textPages: sum((b) => b.textPages), visualPages: sum((b) => b.visualPages), items: sum((b) => b.items),
      formulas: sum((b) => b.formulas), questions: sum((b) => b.questions), diagrams: sum((b) => b.diagrams), animations: sum((b) => b.animations),
      activities: sum((b) => b.activities), concepts: sum((b) => b.concepts), sceneKinds: new Set(SCENE_ITEMS.map((i) => i.scene)).size
    }
  };
}
