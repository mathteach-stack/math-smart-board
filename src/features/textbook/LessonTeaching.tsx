import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ChevronRight, ChevronLeft, BookOpen, Layers, Save, PlayCircle, Info, CheckCircle2
} from 'lucide-react';
import { useApp } from '../../context';
import { MathText } from '../../components/MathText';
import { InfoTip } from '../../components/InfoTip';
import { toPersianDigits } from '../../lib/digits';
import {
  TEXTBOOKS, BOOKS_BY_ID, TYPE_LABELS, ORIGIN_LABELS, getItem, type TBItem, type TBGradeFilter
} from '../../data/textbook';
import {
  LESSON_SECTIONS, bookLessonOutline, lessonItems, lessonSections, sectionMeta, sectionOf, stepIndex,
  type LessonSectionId
} from '../../data/textbook/lesson';
import { LessonWorkspace } from './LessonWorkspace';
import { useLessonOnBoard } from './useLessonOnBoard';

const num = (v: number | string) => toPersianDigits(String(v));

const GRADE_OPTIONS: { value: TBGradeFilter; label: string }[] = [
  { value: 'all', label: 'همهٔ پایه‌ها' },
  { value: 7, label: 'هفتم' },
  { value: 8, label: 'هشتم' },
  { value: 9, label: 'نهم' },
  { value: 'enrichment', label: 'تکمیلی استعدادهای درخشان' }
];

const gradeKey = (grade: TBGradeFilter): string => String(grade);
const parseGrade = (raw: string): TBGradeFilter => (raw === 'enrichment' ? 'enrichment' : raw === '7' || raw === '8' || raw === '9' ? (Number(raw) as 7 | 8 | 9) : 'all');

/**
 * Sequential teaching view: grade -> book -> chapter -> lesson -> section -> item.
 * The teacher moves backward and forward, jumps to any section or item, and opens each
 * item in its dedicated workspace. Returning from the workspace restores the same lesson,
 * section, item, scroll position, board and saved progress.
 */
export function LessonTeaching() {
  const { state, update, notify, saveProjectAs, openConceptAnimation } = useApp();
  const { busy: pageBusy, send: sendPageToBoard } = useLessonOnBoard();
  const tb = state.textbook;
  const scrollBeforeOpen = useRef<number>(tb.scrollTop || 0);

  const setSession = useCallback((patch: Partial<typeof tb>) => {
    update({ textbook: { ...state.textbook, ...patch } });
  }, [state.textbook, update]);

  // Lock background scrolling while the workspace is open, and restore the saved scroll on return.
  useEffect(() => {
    if (tb.workspaceOpen) {
      const previous = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = previous; };
    }
  }, [tb.workspaceOpen]);

  const booksForGrade = useMemo(
    () => TEXTBOOKS.filter((b) => tb.grade === 'all' || (tb.grade === 'enrichment' ? b.kind === 'enrichment' : b.grade === Number(tb.grade))),
    [tb.grade]
  );
  const book = booksForGrade.find((b) => b.id === tb.bookId) ?? booksForGrade[0] ?? TEXTBOOKS[0];
  const chapter = book.chapters.find((c) => c.no === tb.chapterNo) ?? book.chapters[0];
  const lessonMeta = chapter.lessons.find((l) => l.title === tb.lesson) ?? chapter.lessons[0];
  const outline = useMemo(() => bookLessonOutline(book.id), [book.id]);
  const sectionList = useMemo(
    () => (lessonMeta ? lessonSections(book.id, chapter.no, lessonMeta.title) : []),
    [book.id, chapter.no, lessonMeta]
  );

  const allItems = useMemo(
    () => (lessonMeta ? lessonItems(book.id, chapter.no, lessonMeta.title, 'all') : []),
    [book.id, chapter.no, lessonMeta]
  );
  const visibleItems = useMemo(
    () => (tb.section === 'all' ? allItems : allItems.filter((i) => sectionOf(i) === tb.section)),
    [allItems, tb.section]
  );

  // Resolve the selected item; fall back to the first item of the current list when stale.
  const currentItem: TBItem | null = useMemo(() => {
    const picked = tb.itemId ? visibleItems.find((i) => i.id === tb.itemId) : null;
    return picked ?? visibleItems[0] ?? null;
  }, [tb.itemId, visibleItems]);

  // Keep the session pointing at a real item of the current lesson/section (no invented ids).
  useEffect(() => {
    if (!currentItem) return;
    if (tb.itemId !== currentItem.id || tb.lesson !== lessonMeta.title || tb.bookId !== book.id || tb.chapterNo !== chapter.no) {
      setSession({ bookId: book.id, chapterNo: chapter.no, lesson: lessonMeta.title, itemId: currentItem.id });
    }
  }, [currentItem, tb.itemId, tb.lesson, tb.bookId, tb.chapterNo, book.id, chapter.no, lessonMeta.title, setSession]);

  const lessonIdx = outline.findIndex((o) => o.chapterNo === chapter.no && o.lesson === lessonMeta.title);
  const itemIndex = currentItem ? visibleItems.findIndex((i) => i.id === currentItem.id) : -1;
  const workspaceItem = tb.itemId ? getItem(tb.itemId) : null;
  const sectionIdx = tb.section === 'all' ? -1 : LESSON_SECTIONS.findIndex((s) => s.id === tb.section);

  const chooseBook = (id: string) => {
    const next = BOOKS_BY_ID[id];
    if (!next) return;
    setSession({ bookId: id, chapterNo: next.chapters[0].no, lesson: next.chapters[0].lessons[0].title, section: 'all', itemId: null, workspaceOpen: false });
  };
  const chooseChapter = (no: number) => {
    const ch = book.chapters.find((c) => c.no === no) ?? book.chapters[0];
    setSession({ chapterNo: ch.no, lesson: ch.lessons[0].title, section: 'all', itemId: null, workspaceOpen: false });
  };
  const chooseLesson = (title: string) => {
    setSession({ lesson: title, section: 'all', itemId: null, workspaceOpen: false });
  };
  const jumpToOutline = (entry: { chapterNo: number; lesson: string }) => {
    setSession({ chapterNo: entry.chapterNo, lesson: entry.lesson, section: 'all', itemId: null, workspaceOpen: false });
  };
  const chooseSection = (id: LessonSectionId | 'all') => {
    const nextItems = id === 'all' ? allItems : allItems.filter((i) => sectionOf(i) === id);
    setSession({ section: id, itemId: nextItems[0]?.id ?? null, workspaceOpen: false });
  };
  const chooseItem = (id: string, open: boolean) => {
    scrollBeforeOpen.current = window.scrollY;
    setSession({ itemId: id, workspaceOpen: open, scrollTop: window.scrollY });
  };
  const openWorkspace = () => {
    if (!currentItem) return;
    chooseItem(currentItem.id, true);
  };
  const closeWorkspace = () => {
    const restore = scrollBeforeOpen.current || tb.scrollTop || 0;
    setSession({ workspaceOpen: false, scrollTop: restore });
    window.requestAnimationFrame(() => window.scrollTo({ top: restore, behavior: 'instant' as ScrollBehavior }));
  };

  const moveItem = (delta: number) => {
    const nextIndex = stepIndex(itemIndex, delta, visibleItems.length);
    const next = visibleItems[nextIndex];
    if (next) chooseItem(next.id, false);
  };
  const moveLesson = (delta: number) => {
    const next = outline[stepIndex(lessonIdx, delta, outline.length)];
    if (next) jumpToOutline(next);
  };

  const openCount = allItems.length;
  const formattedPage = lessonMeta ? num(lessonMeta.printedPage) : '—';
  // Animation of this item or of the current lesson: linked to the textbook page on the board.
  const lessonAnimation = allItems.find((i) => i.scene && i.type === 'animation') ?? allItems.find((i) => i.scene) ?? null;
  const relatedAnimation = currentItem?.scene ? currentItem : lessonAnimation;
  const bookPdfPage = currentItem ? (currentItem.pdfPage ?? (currentItem.printedPage ?? lessonMeta.printedPage) + book.offset) : 1;
  const showBookPage = () => {
    if (!currentItem || pageBusy) return;
    void sendPageToBoard(book.id, bookPdfPage, `${book.shortTitle} — ${currentItem.title} (صفحهٔ ${num(currentItem.printedPage ?? lessonMeta.printedPage)})`, relatedAnimation?.id);
  };

  return (
    <div className="lesson-teach">
      <section className="card lesson-picker" aria-label="انتخاب کتاب، فصل و درس">
        <div className="lesson-picker-grid">
          <label className="field-label">
            <span>۱) پایه</span>
            <select value={gradeKey(tb.grade)} onChange={(e) => setSession({ grade: parseGrade(e.target.value), bookId: 'all', chapterNo: 'all', lesson: 'all', section: 'all', itemId: null, workspaceOpen: false })}>
              {GRADE_OPTIONS.map((g) => <option key={String(g.value)} value={gradeKey(g.value)}>{g.label}</option>)}
            </select>
          </label>
          <label className="field-label">
            <span>۲) کتاب</span>
            <select value={book.id} onChange={(e) => chooseBook(e.target.value)}>
              {booksForGrade.map((b) => <option key={b.id} value={b.id}>{b.shortTitle} ({b.code})</option>)}
            </select>
          </label>
          <label className="field-label">
            <span>۳) فصل</span>
            <select value={chapter.no} onChange={(e) => chooseChapter(Number(e.target.value))}>
              {book.chapters.map((c) => <option key={c.no} value={c.no}>{c.no === 0 ? c.title : `فصل ${num(c.no)}: ${c.title}`}</option>)}
            </select>
          </label>
          <label className="field-label">
            <span>۴) درس</span>
            <select value={lessonMeta.title} onChange={(e) => chooseLesson(e.target.value)}>
              {chapter.lessons.map((l) => (
                <option key={l.title} value={l.title}>{l.title} — صفحهٔ {num(l.printedPage)}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="lesson-picker-foot">
          <span className="lesson-crumb">
            <BookOpen size={15} />
            {book.grade === 7 ? 'هفتم' : book.grade === 8 ? 'هشتم' : 'نهم'} • {book.shortTitle} • {chapter.no === 0 ? chapter.title : `فصل ${num(chapter.no)}: ${chapter.title}`} • {lessonMeta.title}
          </span>
          <span className="lesson-pos" role="status">
            درس {num(lessonIdx + 1)} از {num(outline.length)} • بخش {sectionIdx >= 0 ? num(sectionIdx + 1) : 'همه'} از {num(sectionList.length)} • مورد {itemIndex >= 0 ? num(itemIndex + 1) : '۰'} از {num(visibleItems.length)} • صفحهٔ چاپی {formattedPage}
          </span>
        </div>
      </section>

      {openCount === 0 ? (
        <div className="info-banner" role="status">
          <Info size={18} />
          <span>
            برای درس «{lessonMeta.title}» هنوز محتوای تألیفی در این کتابخانه ثبت نشده است.
            از فهرست درس‌های کتاب یک درس دارای محتوا را انتخاب کن یا درس را جابه‌جا کن.
          </span>
        </div>
      ) : (
        <>
          <section className="lesson-sections" aria-label="بخش‌های درس">
            <button type="button" className={`lesson-section-chip ${tb.section === 'all' ? 'active' : ''}`} onClick={() => chooseSection('all')}>
              همهٔ بخش‌ها <span className="lesson-count">{num(allItems.length)}</span>
            </button>
            {sectionList.map(({ def, items }, i) => (
              <button
                key={def.id} type="button"
                className={`lesson-section-chip ${tb.section === def.id ? 'active' : ''}`}
                onClick={() => chooseSection(def.id)}
                title={def.description}
              >
                {num(i + 1)}. {def.short} <span className="lesson-count">{num(items.length)}</span>
              </button>
            ))}
            <InfoTip label="ترتیب بخش‌ها">
              بخش‌ها به ترتیب آموزشی کتاب چیده شده‌اند: مفاهیم و تعریف‌ها، فرمول‌ها، کاوش و انیمیشن، فعالیت کلاسی و پرسش و تمرین.
              فقط بخش‌هایی که محتوای تألیفی دارند نشان داده می‌شوند.
            </InfoTip>
          </section>

          <div className="lesson-strip" role="tablist" aria-label="موردهای این بخش">
            {visibleItems.map((item, i) => (
              <button
                key={item.id} type="button" role="tab" aria-selected={currentItem?.id === item.id}
                className={`lesson-strip-item ${currentItem?.id === item.id ? 'active' : ''}`}
                onClick={() => chooseItem(item.id, true)}
                title={`${TYPE_LABELS[item.type]} — ${item.title}`}
              >
                <span className="lesson-strip-num">{num(i + 1)}</span>
                <span className="lesson-strip-text">{item.title}</span>
              </button>
            ))}
          </div>

          <div className="lesson-stage">
            {currentItem && (
              <article className="card lesson-now" aria-label="مورد جاری درس">
                <div className="lesson-now-head">
                  <div>
                    <div className="btn-row">
                      <span className={`badge ${currentItem.type === 'activity' ? 'badge-neutral' : currentItem.type === 'formula' ? 'badge-warm' : currentItem.type === 'question' ? 'badge-ok' : 'badge-primary'}`}>
                        {sectionMeta(sectionOf(currentItem)).short}
                      </span>
                      <span className="badge badge-neutral">{TYPE_LABELS[currentItem.type]}</span>
                      <span className="badge badge-neutral">{ORIGIN_LABELS[currentItem.origin]}</span>
                    </div>
                    <h2>
                      {currentItem.title}
                      {(currentItem.body || currentItem.diagram || currentItem.hint) && (
                        <InfoTip label="توضیحات این مورد">
                          {currentItem.body && <span>{currentItem.body}</span>}
                          {currentItem.diagram && <span>مدل تصویری بازسازی‌شده: {currentItem.diagram}</span>}
                          {currentItem.type === 'activity' && currentItem.hint && <span>وسایل و نکته: {currentItem.hint}</span>}
                          <span>برای پاسخ‌دادن، دیدن انیمیشن، تیک‌زدن مراحل فعالیت یا افزودن به تخته، میز کار تعاملی این مورد را باز کن؛ با «بازگشت به تدریس» به همین جای درس برمی‌گردی.</span>
                        </InfoTip>
                      )}
                    </h2>
                  </div>
                  <div className="btn-row lesson-now-actions">
                    <button
                      type="button" className="btn btn-soft btn-sm"
                      onClick={showBookPage} disabled={pageBusy}
                      title="عین همین صفحهٔ کتاب روی صفحهٔ اول تخته هوشمند گذاشته می‌شود تا بر اساس آن تدریس کنی"
                    >
                      <BookOpen size={16} /> {pageBusy ? 'در حال آوردن صفحه…' : 'صفحهٔ کتاب روی تخته'}
                    </button>
                    {relatedAnimation && (
                      <button
                        type="button" className="btn btn-soft btn-sm"
                        onClick={() => openConceptAnimation(relatedAnimation.id)}
                        title="رفتن به انیمیشن یا موشن‌گرافیک مرتبط با این بخش"
                      >
                        <PlayCircle size={16} /> انیمیشن مرتبط
                      </button>
                    )}
                    <button type="button" className="btn btn-primary lesson-open-btn" onClick={openWorkspace}>
                      <PlayCircle size={18} /> باز کردن میز کار تعاملی
                    </button>
                  </div>
                </div>

                {currentItem.tex && <div className="tb-tex"><MathText tex={currentItem.tex} block /></div>}

                <div className="lesson-nav-row">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveItem(-1)} disabled={itemIndex <= 0}>
                    <ChevronRight size={16} /> مورد قبلی
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveLesson(-1)} disabled={lessonIdx <= 0}>
                    <Layers size={15} /> درس قبلی
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveLesson(1)} disabled={lessonIdx < 0 || lessonIdx >= outline.length - 1}>
                    درس بعدی <Layers size={15} />
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveItem(1)} disabled={itemIndex < 0 || itemIndex >= visibleItems.length - 1}>
                    مورد بعدی <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button" className="btn btn-soft btn-sm"
                    onClick={() => { scrollBeforeOpen.current = window.scrollY; void saveProjectAs(`جلسهٔ تدریس: ${lessonMeta.title} (${book.shortTitle})`); }}
                    title="این جلسه را با همین درس، بخش، تخته و پیشرفت فعالیت‌ها ذخیره کن"
                  >
                    <Save size={15} /> ذخیرهٔ جلسه
                  </button>
                </div>
              </article>
            )}

            <aside className="lesson-aside">
              <section className="card">
                <div className="card-title-row"><h3><Layers size={17} /> فهرست درس‌های این کتاب</h3><span className="badge badge-neutral">{num(outline.length)} درس</span></div>
                <div className="lesson-outline">
                  {outline.map((entry) => (
                    <button
                      key={`${entry.chapterNo}-${entry.lesson}`} type="button"
                      className={`lesson-outline-item ${entry.chapterNo === chapter.no && entry.lesson === lessonMeta.title ? 'active' : ''} ${entry.itemCount === 0 ? 'empty' : ''}`}
                      onClick={() => jumpToOutline(entry)}
                    >
                      <span className="lesson-outline-title">{entry.chapterNo === 0 ? '' : `فصل ${num(entry.chapterNo)} • `}{entry.lesson}</span>
                      <span className="lesson-outline-meta">
                        {entry.itemCount > 0 ? <><CheckCircle2 size={13} /> {num(entry.itemCount)} مورد • صفحهٔ {num(entry.printedPage)}</> : <>بدون محتوا</>}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
              <section className="card lesson-guide-card">
                <div className="card-title-row">
                  <h3>
                    <Info size={17} /> روش تدریس گام‌به‌گام
                    <InfoTip label="روش تدریس گام‌به‌گام">
                      <span>۱) کتاب، فصل و درس را انتخاب کن؛ ترتیب درس‌ها همان ترتیب کتاب است.</span>
                      <span>۲) بخش‌ها را به ترتیب ببین یا روی هر بخش بزن و مستقیم برو.</span>
                      <span>۳) «صفحهٔ کتاب روی تخته» عین صفحهٔ همین بخش از کتاب را روی صفحهٔ اول تخته هوشمند می‌گذارد. دکمهٔ «انیمیشن مرتبط» تو را به انیمیشن یا موشن‌گرافیک همان بخش می‌برد؛ روی تخته هم با دوبار زدن روی صفحه یا دکمهٔ پخش بالای آن به انیمیشن می‌روی.</span>
                      <span>۴) هر مورد را با «باز کردن میز کار تعاملی» باز کن؛ با Esc به همان جای درس برمی‌گردی.</span>
                      <span>۵) با «ذخیرهٔ جلسه» این وضعیت را در «پروژه‌های من» نگه دار.</span>
                    </InfoTip>
                  </h3>
                </div>
              </section>
            </aside>
          </div>
        </>
      )}

      <LessonWorkspace
        key={workspaceItem?.id ?? 'none'}
        item={workspaceItem}
        items={visibleItems}
        open={tb.workspaceOpen}
        onClose={closeWorkspace}
        onSelect={(id) => { scrollBeforeOpen.current = window.scrollY; setSession({ itemId: id, workspaceOpen: true }); }}
      />
    </div>
  );
}
