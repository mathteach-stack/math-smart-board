import { ALL_ITEMS, BOOKS_BY_ID } from './index';
import type { TBBookMeta, TBItem } from './types';

/**
 * Sections of a lesson in the teaching order used by the Iranian textbooks:
 * concepts and definitions first, then formulas, then exploration/animation,
 * then class activities, and finally questions and practice.
 *
 * The library does not copy textbook pages verbatim; these sections only group the
 * authored items of one lesson so the teacher can teach them one after another.
 */
export type LessonSectionId = 'concept' | 'formula' | 'animation' | 'activity' | 'question';

export interface LessonSectionDef {
  id: LessonSectionId;
  /** Numbered full title. */
  title: string;
  /** Short label for chips. */
  short: string;
  description: string;
}

export const LESSON_SECTIONS: LessonSectionDef[] = [
  { id: 'concept', title: '۱. مفاهیم، تعریف‌ها و توضیح‌ها', short: 'مفاهیم', description: 'متن درس و تعریف‌های پایه' },
  { id: 'formula', title: '۲. فرمول‌ها و رابطه‌ها', short: 'فرمول‌ها', description: 'رابطه‌های ریاضی درس' },
  { id: 'animation', title: '۳. کاوش و انیمیشن مفهومی', short: 'کاوش', description: 'شکل و انیمیشن تعاملی برای دیدن مفهوم' },
  { id: 'activity', title: '۴. فعالیت کلاسی', short: 'فعالیت', description: 'فعالیت گام‌به‌گام با ابزار و نتیجهٔ مورد انتظار' },
  { id: 'question', title: '۵. پرسش، تمرین و جمع‌بندی', short: 'پرسش و تمرین', description: 'پرسش‌های تعاملی با راهنما و پاسخ' }
];

export const LESSON_SECTION_IDS: LessonSectionId[] = LESSON_SECTIONS.map((s) => s.id);

const SECTION_OF_TYPE: Record<TBItem['type'], LessonSectionId> = {
  concept: 'concept',
  formula: 'formula',
  animation: 'animation',
  activity: 'activity',
  question: 'question'
};

export function sectionOf(item: TBItem): LessonSectionId {
  return SECTION_OF_TYPE[item.type];
}

export function isLessonSection(value: string): value is LessonSectionId {
  return (LESSON_SECTION_IDS as string[]).includes(value);
}

export function sectionMeta(id: LessonSectionId): LessonSectionDef {
  return LESSON_SECTIONS.find((s) => s.id === id) ?? LESSON_SECTIONS[0];
}

export interface LessonLocation {
  bookId: string;
  chapterNo: number;
  lesson: string;
}

/** All items of one lesson in teaching order (sections in textbook order, then item id order). */
export function lessonItems(bookId: string, chapterNo: number, lesson: string, section: LessonSectionId | 'all' = 'all'): TBItem[] {
  const order = (item: TBItem) => LESSON_SECTION_IDS.indexOf(sectionOf(item));
  return ALL_ITEMS
    .filter((item) => item.book === bookId && item.chapterNo === chapterNo && item.lesson === lesson)
    .filter((item) => section === 'all' || sectionOf(item) === section)
    .sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id));
}

/** Sections that actually have items in this lesson, in teaching order. */
export function lessonSections(bookId: string, chapterNo: number, lesson: string): { def: LessonSectionDef; items: TBItem[] }[] {
  const items = lessonItems(bookId, chapterNo, lesson);
  return LESSON_SECTIONS
    .map((def) => ({ def, items: items.filter((i) => sectionOf(i) === def.id) }))
    .filter((entry) => entry.items.length > 0);
}

export interface LessonOutlineEntry extends LessonLocation {
  chapterTitle: string;
  printedPage: number;
  pdfPage: number;
  itemCount: number;
  sections: { id: LessonSectionId; count: number }[];
}

/** Every lesson of a book in its real textbook order, with the number of authored items. */
export function bookLessonOutline(bookId: string): LessonOutlineEntry[] {
  const book: TBBookMeta | undefined = BOOKS_BY_ID[bookId];
  if (!book) return [];
  const out: LessonOutlineEntry[] = [];
  for (const chapter of book.chapters) {
    for (const lesson of chapter.lessons) {
      const items = lessonItems(book.id, chapter.no, lesson.title);
      const sections = LESSON_SECTION_IDS
        .map((id) => ({ id, count: items.filter((i) => sectionOf(i) === id).length }))
        .filter((s) => s.count > 0);
      out.push({
        bookId: book.id, chapterNo: chapter.no, chapterTitle: chapter.title, lesson: lesson.title,
        printedPage: lesson.printedPage, pdfPage: lesson.printedPage + book.offset,
        itemCount: items.length, sections
      });
    }
  }
  return out;
}

/** Flat ordered list of every lesson of every book (textbook order: grade, book, chapter, lesson). */
export function allLessonOutline(): LessonOutlineEntry[] {
  const order = ['C705', 'C805', 'C905', 'C723', 'C823', 'C923'];
  return order.flatMap((id) => bookLessonOutline(id));
}

/** Unique printable page numbers referenced by the items of a lesson. */
export function lessonPages(items: TBItem[]): number[] {
  return [...new Set(items.map((i) => i.printedPage).filter((p): p is number => typeof p === 'number'))].sort((a, b) => a - b);
}

/** Next/previous index in a list, clamped. */
export function stepIndex(index: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(length - 1, index + delta));
}
