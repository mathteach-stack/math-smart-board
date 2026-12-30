import { BOOKS_BY_ID } from './books';
import { itemsFor, type NewItem } from './build';
import type { TBItem } from './types';

type FillBookId = 'C705' | 'C805' | 'C905' | 'C723' | 'C823' | 'C923';

let seq = 0;

/**
 * Author items for a lesson of a book. The lesson and printed page are shared by all
 * items of the call; ids get their own `F` prefix (`C705-F2-01-01`) so they never
 * collide with the chapter items built by `itemsFor`.
 */
export function lessonFill(bookId: FillBookId, chapterNo: number, lesson: string, printedPage: number, list: NewItem[]): TBItem[] {
  seq += 1;
  const book = BOOKS_BY_ID[bookId];
  const tag = String(seq).padStart(2, '0');
  return itemsFor(book, chapterNo, list.map((it) => ({ ...it, lesson, printedPage }))).map((item, index) => ({
    ...item,
    id: `${bookId}-F${chapterNo}-${tag}-${String(index + 1).padStart(2, '0')}`
  }));
}
