import { useCallback, useState } from 'react';
import { useApp } from '../../context';
import { pdfErrorDetail } from '../../lib/pdfjs';
import { renderLessonPageFromBook } from '../../lib/textbookBoard';

/**
 * Shared action: render the exact page of a bundled textbook and place it on the
 * first page of the smart board. Used by the textbook lesson view, the interactive
 * workspace and the textbook library.
 */
export function useLessonOnBoard() {
  const { addBoardLessonPage, notify } = useApp();
  const [busy, setBusy] = useState(false);

  const send = useCallback(async (bookId: string, pdfPage: number, label: string, animItemId?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const page = await renderLessonPageFromBook(bookId, pdfPage);
      addBoardLessonPage({
        src: page.src, width: page.width, height: page.height,
        pdfId: page.pdfId, pdfPage: page.pdfPage, pdfPages: page.pages,
        animItemId, lessonPage: label
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'BOOK_PDF_NOT_FOUND') {
        notify('فایل PDF کتاب همراه این نسخه در دسترس نیست. در نسخهٔ وب پوشهٔ books و در بستهٔ اندروید PDFها همراه برنامه‌اند؛ اگر index-standalone.html را تنها باز کرده‌ای، PDFها همراه آن نیستند.', 'error');
      } else {
        console.error('PDF page render failed:', error);
        notify(`نمایش صفحهٔ PDF کتاب ممکن نشد. یک بار دیگر امتحان کن. (${pdfErrorDetail(error)})`, 'error');
      }
    } finally {
      setBusy(false);
    }
  }, [addBoardLessonPage, busy, notify]);

  return { busy, send };
}
