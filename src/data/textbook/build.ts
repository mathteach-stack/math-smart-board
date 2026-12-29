import type { TBBookMeta, TBItem } from './types';

export type NewItem = Pick<TBItem, 'type' | 'title' | 'topic' | 'origin'> & Partial<TBItem> & {
  lesson?: string;
  printedPage?: number;
  pdfPage?: number;
};

/**
 * Build items of one chapter. The lesson title must match the book's lesson list
 * (validated by the unit tests); page numbers default to the lesson's printed page.
 * pdfPage = printedPage + book.offset, so every item keeps both references.
 */
export function itemsFor(book: TBBookMeta, chapterNo: number, list: NewItem[]): TBItem[] {
  const chapter = book.chapters.find((c) => c.no === chapterNo);
  if (!chapter) throw new Error(`Unknown chapter ${chapterNo} in ${book.id}`);
  return list.map((raw, index) => {
    const lesson = raw.lesson ?? chapter.lessons[0].title;
    const meta = chapter.lessons.find((l) => l.title === lesson);
    if (!meta) throw new Error(`Unknown lesson "${lesson}" in ${book.id} chapter ${chapterNo}`);
    const printedPage = raw.printedPage ?? meta.printedPage;
    const pdfPage = raw.pdfPage ?? printedPage + book.offset;
    const { lesson: _lesson, ...rest } = raw;
    void _lesson;
    return {
      ...rest,
      id: `${book.id}-${chapterNo}-${String(index + 1).padStart(2, '0')}`,
      book: book.id, grade: book.grade, kind: book.kind,
      chapterNo: chapter.no, chapter: chapter.title, lesson, printedPage, pdfPage
    } as TBItem;
  });
}
