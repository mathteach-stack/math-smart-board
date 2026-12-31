import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  BookMarked, ChevronLeft, ChevronRight, Eraser, Home, Info, Maximize, Minus, PenLine, PlayCircle, Plus, X
} from 'lucide-react';
import { useApp } from '../../context';
import { toPersianDigits } from '../../lib/digits';
import {
  TEXTBOOKS, BOOKS_BY_ID, ALL_ITEMS, TYPE_LABELS, type BookId
} from '../../data/textbook';
import { renderWorksheetPage, type WorksheetPage } from '../../lib/bookWorksheet';
import { pdfErrorDetail } from '../../lib/pdfjs';
import { MathText } from '../../components/MathText';
import { InfoTip } from '../../components/InfoTip';
import { QuestionCard } from './QuestionCard';
import { ActivityCard } from './ActivityCard';
import { useLessonOnBoard } from './useLessonOnBoard';

const fa = (v: number | string) => toPersianDigits(String(v));
const ANSWERS_KEY = 'riazi-worksheet-answers-v1';
const INK_KEY = 'riazi-worksheet-ink-v1';

const readStore = (key: string): Record<string, string> => {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};
const writeStore = (key: string, value: Record<string, string>) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or private mode */ }
};

const PAD_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '/', '.', '-', '⌫'];

/**
 * «کاربرگ صفحه‌به‌صفحهٔ کتاب»: every page of every bundled textbook (1..pdfPages, no page
 * skipped) opens as an interactive worksheet: the exact page image, fill-in boxes on the
 * book's own blanks with a keypad, pen and ink per page, zoom, fullscreen, page navigation
 * and the page's authored questions, notes, activities and linked animation.
 */
export function BookWorksheet() {
  const { state, openConceptAnimation, addBoardNote, addBoardTex, notify } = useApp();
  const { busy: pageBusy, send: sendPageToBoard } = useLessonOnBoard();
  const initialBook = (BOOKS_BY_ID[state.textbook.bookId] ? state.textbook.bookId : TEXTBOOKS[0].id) as BookId;
  const [bookId, setBookId] = useState<BookId>(initialBook);
  const book = BOOKS_BY_ID[bookId];
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [penOn, setPenOn] = useState(false);
  const [pageData, setPageData] = useState<WorksheetPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>(() => readStore(ANSWERS_KEY));
  const [activeBlank, setActiveBlank] = useState<number | null>(null);
  const [padValue, setPadValue] = useState('');
  const sheetRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const inkStoreRef = useRef<Record<string, string>>(readStore(INK_KEY));

  const answerKey = `${bookId}:${page}`;
  const inkKey = `${bookId}:${page}`;

  const go = useCallback((next: number) => {
    setPage((prev) => {
      const target = Math.max(1, Math.min(book.pdfPages, Math.round(next) || 1));
      if (target !== prev) { setActiveBlank(null); setPadValue(''); }
      return target;
    });
  }, [book.pdfPages]);

  const changeBook = (value: string) => {
    const next = BOOKS_BY_ID[value];
    if (!next && value !== 'all') return;
    const id = (value === 'all' ? initialBook : value) as BookId;
    setBookId(id); setPage(1); setActiveBlank(null); setPadValue(''); setPanelOpen(false);
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setActiveBlank(null);
    setPadValue('');
    renderWorksheetPage(bookId, page)
      .then((data) => { if (!cancelled) setPageData(data); })
      .catch((error) => {
        if (cancelled) return;
        setPageData(null);
        if (error instanceof Error && error.message === 'BOOK_PDF_NOT_FOUND') {
          setLoadError('فایل PDF این کتاب همراه این نسخه در دسترس نیست. در نسخهٔ وب پوشهٔ books و در بستهٔ اندروید PDFها همراه برنامه‌اند؛ اگر index-standalone.html را تنها باز کرده‌ای، PDFها همراه آن نیستند.');
        } else {
          console.error('PDF page render failed:', error);
          setLoadError(`نمایش صفحهٔ PDF کتاب ممکن نشد. یک بار دیگر امتحان کن. (${pdfErrorDetail(error)})`);
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [bookId, page]);

  // Prepare the ink canvas for the page and restore saved ink.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !pageData) return;
    canvas.width = pageData.width;
    canvas.height = pageData.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const saved = inkStoreRef.current[inkKey];
    if (!saved) return;
    const img = new Image();
    img.onload = () => { try { ctx.drawImage(img, 0, 0); } catch { /* ignore */ } };
    img.src = saved;
  }, [pageData, inkKey]);

  const inkPoint = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return [((event.clientX - rect.left) * canvas.width) / rect.width, ((event.clientY - rect.top) * canvas.height) / rect.height] as const;
  };

  const startInk = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!penOn) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    event.preventDefault();
    drawingRef.current = true;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    const [x, y] = inkPoint(event);
    ctx.strokeStyle = '#d6336c';
    ctx.fillStyle = '#d6336c';
    ctx.lineWidth = Math.max(4, canvas.width / 260);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const moveInk = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!penOn || !drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const [x, y] = inkPoint(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endInk = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    inkStoreRef.current[inkKey] = canvas.toDataURL('image/png');
    writeStore(INK_KEY, inkStoreRef.current);
  };

  const clearInk = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    delete inkStoreRef.current[inkKey];
    writeStore(INK_KEY, inkStoreRef.current);
    notify('نوشتههای قلم این صفحه پاک شد.', 'info');
  };

  const toggleFullscreen = () => {
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        void (document.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
      } else {
        void (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.());
      }
    } catch { /* fullscreen not available */ }
  };

  const openBlank = (index: number) => {
    setActiveBlank(index);
    setPadValue(answers[`${answerKey}:${index}`] ?? '');
  };

  const padPress = (key: string) => {
    if (key === '⌫') { setPadValue((v) => v.slice(0, -1)); return; }
    setPadValue((v) => (v.length >= 14 ? v : v + key));
  };

  const saveBlank = (index: number, value: string) => {
    const key = `${answerKey}:${index}`;
    const next = { ...answers };
    if (value.trim()) next[key] = value.trim(); else delete next[key];
    setAnswers(next);
    writeStore(ANSWERS_KEY, next);
  };

  const submitBlank = () => {
    if (activeBlank === null) return;
    saveBlank(activeBlank, padValue);
    setActiveBlank(null);
    setPadValue('');
  };
  const clearBlank = () => {
    if (activeBlank === null) return;
    saveBlank(activeBlank, '');
    setPadValue('');
  };

  const pageItems = useMemo(
    () => ALL_ITEMS.filter((item) => item.book === bookId && item.pdfPage === page),
    [bookId, page]
  );
  const animItem = pageItems.find((item) => item.type === 'animation' && item.scene) ?? null;
  const questions = pageItems.filter((item) => item.type === 'question');
  const activities = pageItems.filter((item) => item.type === 'activity');
  const formulas = pageItems.filter((item) => item.type === 'formula' && item.tex);
  const concepts = pageItems.filter((item) => item.type === 'concept');
  const interactiveCount = questions.length + activities.length + formulas.length + concepts.length + (animItem ? 1 : 0);

  const printedPage = page - book.offset;
  const percent = Math.round((page / book.pdfPages) * 100);

  return (
    <section className="ws-root" aria-label="کاربرگ صفحه‌به‌صفحهٔ کتاب">
      <div className="ws-bar no-print">
        <label className="ws-pick">
          <span>کتاب</span>
          <select value={bookId} onChange={(e) => changeBook(e.target.value)} aria-label="کتاب">
            {TEXTBOOKS.map((b) => <option key={b.id} value={b.id}>{b.shortTitle} ({b.code}) — {fa(b.pdfPages)} صفحه</option>)}
          </select>
        </label>
        <button type="button" className="ws-btn" onClick={() => go(1)} title="صفحهٔ اول (جلد)"><Home size={16} /> جلد</button>
        <button type="button" className="ws-btn" onClick={() => go(page - 1)} disabled={page <= 1} title="صفحهٔ قبلی"><ChevronRight size={16} /> قبلی</button>
        <select className="ws-pages" value={page} onChange={(e) => go(Number(e.target.value))} aria-label="انتخاب صفحه">
          {Array.from({ length: book.pdfPages }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>صفحهٔ {fa(n)}{n - book.offset > 0 ? ` (چاپی ${fa(n - book.offset)})` : ''}</option>
          ))}
        </select>
        <button type="button" className="ws-btn" onClick={() => go(page + 1)} disabled={page >= book.pdfPages} title="صفحهٔ بعدی">بعدی <ChevronLeft size={16} /></button>
        <button type="button" className={`ws-btn ${penOn ? 'on' : ''}`} onClick={() => setPenOn((v) => !v)} aria-pressed={penOn} title="قلم روی صفحه"><PenLine size={16} /> قلم</button>
        <button type="button" className="ws-btn" onClick={clearInk} title="پاک کردن نوشته‌های قلم در این صفحه"><Eraser size={16} /> پاک‌کردن</button>
        <button type="button" className="ws-btn" onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 4) / 4))} title="کوچک‌نمایی"><Minus size={16} /></button>
        <button type="button" className="ws-btn" onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 4) / 4))} title="بزرگ‌نمایی"><Plus size={16} /></button>
        <span className="ws-zoom" dir="ltr">{fa(Math.round(zoom * 100))}٪</span>
        <button type="button" className="ws-btn" onClick={toggleFullscreen} title="تمام‌صفحه"><Maximize size={16} /></button>
        <button
          type="button" className="ws-btn" disabled={pageBusy}
          onClick={() => void sendPageToBoard(bookId, page, `${book.shortTitle} — صفحهٔ ${fa(printedPage > 0 ? printedPage : page)}`, animItem?.id)}
          title="عین همین صفحه روی صفحهٔ اول تختهٔ هوشمند گذاشته می‌شود"
        >
          <BookMarked size={16} /> {pageBusy ? 'در حال آوردن صفحه…' : 'این صفحه روی تخته'}
        </button>
        <span className="ws-pc" dir="ltr">{fa(page)} / {fa(book.pdfPages)} — {fa(percent)}٪</span>
        <span className="ws-progress"><i style={{ width: `${percent}%` }} /></span>
      </div>

      <div className="ws-meta no-print">
        <strong>{book.title}</strong>
        <span>صفحهٔ PDF {fa(page)}{printedPage > 0 ? ` • صفحهٔ چاپی ${fa(printedPage)}` : ''} از {fa(book.pdfPages)} صفحه</span>
        <InfoTip label="راهنمای کاربرگ">
          <span>همهٔ صفحه‌های کتاب، از صفحهٔ ۱ تا آخر، بدون جا انداختن هیچ صفحه‌ای اینجاست.</span>
          <span>کادر نارنجی روی جای خالی‌های خود کتاب (……، ...، ___) می‌نشیند: روی آن بزن و با صفحه‌کلید پاسخ را بنویس. پاسخ‌ها ذخیره می‌شوند.</span>
          <span>با «قلم» روی صفحه می‌نویسی؛ نوشته‌ها برای همان صفحه ذخیره می‌شوند. «پاک‌کردن» فقط نوشته‌های قلم را پاک می‌کند.</span>
          <span>دکمهٔ «فعالیت‌های این صفحه» پرسش‌ها، فعالیت‌ها، فرمول‌ها، نکته‌ها و انیمیشن مرتبط با همین صفحه را نشان می‌دهد.</span>
          <span>اگر فایل تک‌تختهٔ تنها (index-standalone.html) را بدون پوشهٔ books باز کرده‌ای، صفحه‌های کتاب در دسترس نیستند؛ بستهٔ وب یا APK را با پوشهٔ books استفاده کن.</span>
        </InfoTip>
        {interactiveCount > 0 && (
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setPanelOpen((v) => !v)} aria-expanded={panelOpen}>
            <Info size={15} /> فعالیت‌های این صفحه ({fa(interactiveCount)})
          </button>
        )}
        {animItem && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openConceptAnimation(animItem.id)}>
            <PlayCircle size={15} /> انیمیشن مرتبط
          </button>
        )}
      </div>

      {panelOpen && interactiveCount > 0 && (
        <div className="ws-panel no-print">
          <div className="ws-panel-head">
            <strong>فعالیت‌های صفحهٔ {fa(page)}</strong>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPanelOpen(false)}><X size={15} /> بستن</button>
          </div>
          {concepts.map((item) => (
            <article key={item.id} className="ws-item">
              <span className={`badge ${item.type === 'concept' ? 'badge-primary' : 'badge-warm'}`}>{TYPE_LABELS[item.type]}</span>
              <h4>{item.title}</h4>
              {item.body && <p>{item.body}</p>}
              {item.body && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => addBoardNote(`${item.title}: ${item.body}`, 'یادداشت')}>
                  افزودن یادداشت به تخته
                </button>
              )}
            </article>
          ))}
          {formulas.map((item) => (
            <article key={item.id} className="ws-item">
              <span className="badge badge-warm">{TYPE_LABELS.formula}</span>
              <h4>{item.title}</h4>
              {item.tex && <div className="tb-tex"><MathText tex={item.tex} block /></div>}
              {item.tex && (
                <button type="button" className="btn btn-soft btn-sm" onClick={() => addBoardTex(item.tex!, item.title)}>
                  افزودن فرمول به تخته
                </button>
              )}
            </article>
          ))}
          {questions.map((item) => (
            <article key={item.id} className="ws-item ws-item-q">
              <div className="ws-item-title"><span className="badge badge-ok">{TYPE_LABELS.question}</span><h4>{item.title}</h4></div>
              <QuestionCard item={item} />
            </article>
          ))}
          {activities.map((item) => (
            <article key={item.id} className="ws-item">
              <span className="badge badge-neutral">{TYPE_LABELS.activity}</span>
              <h4>{item.title}</h4>
              {item.body && <p>{item.body}</p>}
              <ActivityCard item={item} />
            </article>
          ))}
          {animItem && (
            <article className="ws-item">
              <span className="badge badge-primary">{TYPE_LABELS.animation}</span>
              <h4>{animItem.title}</h4>
              {animItem.body && <p>{animItem.body}</p>}
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openConceptAnimation(animItem.id)}>
                <PlayCircle size={15} /> باز کردن انیمیشن
              </button>
            </article>
          )}
        </div>
      )}

      <div className="ws-stage">
        {loadError ? (
          <div className="info-banner ws-error"><Info size={18} /><span>{loadError}</span></div>
        ) : !pageData ? (
          <div className="ws-loading">{loading ? 'در حال آوردن صفحهٔ کتاب…' : 'صفحه‌ای برای نمایش نیست.'}</div>
        ) : (
          <div
            ref={sheetRef}
            className={`ws-sheet ${penOn ? 'pen' : ''}`}
            style={{ width: `calc(min(100vw - 28px, 900px) * ${zoom})` }}
          >
            <img src={pageData.src} alt={`صفحهٔ ${page} کتاب ${book.shortTitle}`} draggable={false} />
            {pageData.blanks.map((blank, index) => {
              const value = answers[`${answerKey}:${index}`];
              return (
                <button
                  key={index}
                  type="button"
                  className={`ws-blank ${value ? 'done' : ''}`}
                  style={{
                    left: `${blank.x * 100}%`, top: `${blank.y * 100}%`,
                    width: `${Math.max(blank.w * 100, 3.4)}%`, height: `${Math.max(blank.h * 100, 3.4)}%`
                  }}
                  onClick={() => openBlank(index)}
                  title={value ? `پاسخ ثبت‌شده: ${value} — برای ویرایش بزن` : 'جای خالی: برای نوشتن پاسخ بزن'}
                  aria-label={`جای خالی ${index + 1}${value ? `: ${value}` : ''}`}
                >
                  {value || '؟'}
                </button>
              );
            })}
            <canvas
              ref={canvasRef}
              className="ws-ink"
              onPointerDown={startInk}
              onPointerMove={moveInk}
              onPointerUp={endInk}
              onPointerCancel={endInk}
              onPointerLeave={endInk}
              aria-hidden="true"
            />
          </div>
        )}
        {loading && pageData && <div className="ws-loading ws-loading-float">در حال آوردن صفحه…</div>}
      </div>

      {activeBlank !== null && pageData && (
        <div className="ws-pad no-print" role="dialog" aria-label="نوشتن پاسخ جای خالی">
          <div className="ws-pad-head">
            <span>پاسخ جای خالی {fa(activeBlank + 1)}</span>
            <button type="button" className="ws-pad-x" onClick={() => setActiveBlank(null)} aria-label="بستن"><X size={16} /></button>
          </div>
          <output dir="auto">{padValue || '…'}</output>
          <div className="ws-pad-keys">
            {PAD_KEYS.map((key) => (
              <button key={key} type="button" onClick={() => padPress(key)} aria-label={key === '⌫' ? 'پاک کردن آخرین رقم' : key}>
                {/^[0-9]$/.test(key) ? fa(key) : key}
              </button>
            ))}
          </div>
          <div className="ws-pad-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={submitBlank}>ثبت پاسخ</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearBlank}>پاک کردن پاسخ</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveBlank(null)}>بستن</button>
          </div>
        </div>
      )}
    </section>
  );
}
