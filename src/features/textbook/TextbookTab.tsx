import { useEffect, useMemo, useState } from 'react';
import {
  BookMarked, LayoutDashboard, Search, PlusCircle, PlayCircle, Filter, Info, RotateCcw, Presentation
} from 'lucide-react';
import { useApp } from '../../context';
import { MathText } from '../../components/MathText';
import { toPersianDigits } from '../../lib/digits';
import {
  TEXTBOOKS, BOOKS_BY_ID, TYPE_LABELS, ORIGIN_LABELS, filterItems, computeDashboard,
  type TBItem, type TBGradeFilter, type TBTypeFilter
} from '../../data/textbook';
import { SCENE_KIND_LABELS } from './scenes';
import { QuestionCard } from './QuestionCard';
import { ActivityCard } from './ActivityCard';
import { LessonTeaching } from './LessonTeaching';

const num = (v: number | string) => toPersianDigits(String(v));

const TYPE_BADGE: Record<TBItem['type'], string> = {
  concept: 'badge-primary', formula: 'badge-warm', question: 'badge-ok', animation: 'badge-primary', activity: 'badge-neutral'
};

const PAGE_SIZE = 30;

export function TextbookTab() {
  const { state, update, addBoardTex, addBoardNote, openConceptAnimation } = useApp();
  const view = state.textbook.view;
  const setView = (next: 'library' | 'lesson' | 'dashboard') => {
    update({ textbook: { ...state.textbook, view: next, workspaceOpen: false } });
  };

  const [grade, setGrade] = useState<TBGradeFilter>('all');
  const [bookId, setBookId] = useState<string>('all');
  const [chapterNo, setChapterNo] = useState<number | 'all'>('all');
  const [lesson, setLesson] = useState<string>('all');
  const [type, setType] = useState<TBTypeFilter>('all');
  const [sceneKind, setSceneKind] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const booksForGrade = useMemo(
    () => TEXTBOOKS.filter((b) => grade === 'all' || (grade === 'enrichment' ? b.kind === 'enrichment' : b.grade === Number(grade))),
    [grade]
  );
  const selectedBook = bookId !== 'all' ? BOOKS_BY_ID[bookId] : null;
  const chapter = selectedBook?.chapters.find((c) => c.no === chapterNo) ?? null;
  const lessons = chapter?.lessons ?? [];

  const sceneKinds = useMemo(() => {
    const present = new Set(filterItems({ bookId, grade, chapterNo, lesson, type: 'all', query: '' }).map((i) => i.scene).filter(Boolean));
    return Object.keys(SCENE_KIND_LABELS).filter((k) => present.has(k as TBItem['scene']));
  }, [bookId, grade, chapterNo, lesson]);

  const items = useMemo(
    () => filterItems({ bookId, grade, chapterNo, lesson, type, sceneKind, query }),
    [bookId, grade, chapterNo, lesson, type, sceneKind, query]
  );
  useEffect(() => { setLimit(PAGE_SIZE); }, [items]);

  const dashboard = useMemo(() => computeDashboard(), []);
  const visible = items.slice(0, limit);
  const activeFilterCount = [bookId !== 'all', chapterNo !== 'all', lesson !== 'all', type !== 'all', sceneKind !== 'all', query.trim() !== ''].filter(Boolean).length;

  const resetFilters = () => {
    setGrade('all'); setBookId('all'); setChapterNo('all'); setLesson('all'); setType('all'); setSceneKind('all'); setQuery('');
  };

  const changeGrade = (value: TBGradeFilter) => {
    setGrade(value); setBookId('all'); setChapterNo('all'); setLesson('all');
  };
  const changeBook = (value: string) => {
    setBookId(value); setChapterNo('all'); setLesson('all');
  };
  const changeChapter = (value: string) => {
    setChapterNo(value === 'all' ? 'all' : Number(value)); setLesson('all');
  };

  return (
    <div className="tab-panel">
      <div className="page-heading">
        <div>
          <h1>کتاب درسی و کتابخانهٔ محتوا</h1>
          <p>تدریس گام‌به‌گام درس‌ها به ترتیب کتاب (پایه ← کتاب ← فصل ← درس ← بخش)، میز کار تعاملی هر فعالیت و انیمیشن، و کتابخانهٔ محتوای شش کتاب ریاضی هفتم، هشتم و نهم.</p>
        </div>
        <div className="heading-stats">
          <span><BookMarked size={16} /> {num(TEXTBOOKS.length)} کتاب • {num(dashboard.totals.pages)} صفحه</span>
          <span><LayoutDashboard size={16} /> {num(dashboard.totals.items)} محتوای پیاده‌سازی‌شده</span>
        </div>
      </div>

      <div className="tb-toolbar" style={{ marginBottom: '0.9rem' }}>
        <div className="segmented" role="tablist" aria-label="نمای کتاب درسی">
          <button type="button" role="tab" aria-selected={view === 'lesson'} className={view === 'lesson' ? 'active' : ''} onClick={() => setView('lesson')}>
            <Presentation size={16} /> تدریس گام‌به‌گام
          </button>
          <button type="button" role="tab" aria-selected={view === 'library'} className={view === 'library' ? 'active' : ''} onClick={() => setView('library')}>
            <BookMarked size={16} /> کتابخانهٔ محتوا
          </button>
          <button type="button" role="tab" aria-selected={view === 'dashboard'} className={view === 'dashboard' ? 'active' : ''} onClick={() => setView('dashboard')}>
            <LayoutDashboard size={16} /> گزارش پردازش و تکمیل کتاب‌ها
          </button>
        </div>
      </div>

      {view === 'lesson' ? (
        <LessonTeaching />
      ) : view === 'library' ? (
        <>
          <section className="card" style={{ marginBottom: '0.9rem' }}>
            <div className="tb-filters">
              <label className="field-label">
                <span>پایه</span>
                <select value={grade} onChange={(e) => changeGrade(e.target.value as TBGradeFilter)}>
                  <option value="all">همهٔ پایه‌ها</option>
                  <option value="7">هفتم</option>
                  <option value="8">هشتم</option>
                  <option value="9">نهم</option>
                  <option value="enrichment">تکمیلی استعدادهای درخشان</option>
                </select>
              </label>
              <label className="field-label">
                <span>کتاب</span>
                <select value={bookId} onChange={(e) => changeBook(e.target.value)}>
                  <option value="all">همهٔ کتاب‌ها</option>
                  {booksForGrade.map((b) => <option key={b.id} value={b.id}>{b.shortTitle} ({b.code})</option>)}
                </select>
              </label>
              <label className="field-label">
                <span>فصل</span>
                <select value={chapterNo === 'all' ? 'all' : String(chapterNo)} onChange={(e) => changeChapter(e.target.value)} disabled={!selectedBook}>
                  <option value="all">{selectedBook ? 'همهٔ فصل‌ها' : 'ابتدا کتاب را انتخاب کن'}</option>
                  {selectedBook?.chapters.map((c) => <option key={c.no} value={c.no}>{c.no === 0 ? c.title : `فصل ${num(c.no)}: ${c.title}`}</option>)}
                </select>
              </label>
              <label className="field-label">
                <span>درس</span>
                <select value={lesson} onChange={(e) => setLesson(e.target.value)} disabled={!chapter}>
                  <option value="all">{chapter ? 'همهٔ درس‌ها' : 'ابتدا فصل را انتخاب کن'}</option>
                  {lessons.map((l) => <option key={l.title} value={l.title}>{l.title}</option>)}
                </select>
              </label>
              <label className="field-label tb-search">
                <span>جست‌وجو</span>
                <Search size={15} />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="عنوان، متن، برچسب…" />
              </label>
            </div>

            <div className="tb-count-row" style={{ marginTop: '0.7rem' }}>
              <div className="btn-row">
                <span className="side-label"><Filter size={15} /> نوع محتوا:</span>
                {(['all', 'concept', 'formula', 'question', 'animation', 'activity'] as TBTypeFilter[]).map((t) => (
                  <button key={t} type="button" className={`example-chip ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>
                    {t === 'all' ? 'همه' : TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
              <label className="tb-inline-select">
                <span>نوع انیمیشن:</span>
                <select value={sceneKind} onChange={(e) => setSceneKind(e.target.value)}>
                  <option value="all">همه</option>
                  {sceneKinds.map((k) => <option key={k} value={k}>{SCENE_KIND_LABELS[k]}</option>)}
                </select>
              </label>
            </div>

            <div className="tb-count-row" style={{ marginTop: '0.5rem' }}>
              <span>{num(items.length)} مورد پیدا شد{activeFilterCount > 0 ? ` (${num(activeFilterCount)} فیلتر فعال)` : ''} — نمایش {num(visible.length)} مورد</span>
              {activeFilterCount > 0 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}><RotateCcw size={14} /> پاک کردن فیلترها</button>
              )}
            </div>
          </section>

          {visible.length === 0 ? (
            <div className="info-banner"><Info size={18} /><span>با این فیلترها محتوایی پیدا نشد. فیلترها را پاک کن یا کتاب دیگری را انتخاب کن.</span></div>
          ) : (
            <div className="tb-list">
              {visible.map((item) => (
                <article key={item.id} className="card tb-item">
                  <div className="tb-item-head">
                    <div className="tb-item-title">
                      <span className={`badge ${TYPE_BADGE[item.type]}`}>{TYPE_LABELS[item.type]}</span>
                      <h3>{item.title}</h3>
                    </div>
                    <span className="tb-item-id">{item.id}</span>
                  </div>
                  <div className="tb-item-meta">
                    <span>{BOOKS_BY_ID[item.book]?.shortTitle} — {item.chapterNo === 0 ? item.chapter : `فصل ${num(item.chapterNo)}: ${item.chapter}`}</span>
                    <span>درس: {item.lesson} • موضوع: {item.topic}</span>
                    {item.pdfPage ? <span>صفحهٔ چاپی {num(item.printedPage ?? '—')} • صفحهٔ PDF {num(item.pdfPage)}</span> : null}
                    <span className={`badge ${item.origin === 'textbook' ? 'badge-ok' : 'badge-neutral'}`}>{ORIGIN_LABELS[item.origin]}</span>
                    {item.scene && <span className="badge badge-primary">{SCENE_KIND_LABELS[item.scene]}</span>}
                  </div>
                  {item.body && <p className="tb-item-body">{item.body}</p>}
                  {item.tex && item.type !== 'question' && <div className="tb-tex"><MathText tex={item.tex} block /></div>}
                  {item.type === 'question' ? (
                    <QuestionCard item={item} />
                  ) : item.type === 'activity' ? (
                    <ActivityCard item={item} />
                  ) : (
                    <div className="btn-row tb-item-actions">
                      {item.type === 'formula' && item.tex && (
                        <button type="button" className="btn btn-soft btn-sm" onClick={() => addBoardTex(item.tex!, item.title)}>
                          <PlusCircle size={15} /> افزودن فرمول به تخته
                        </button>
                      )}
                      {item.type === 'animation' && item.scene && (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => openConceptAnimation(item.id)}>
                          <PlayCircle size={16} /> باز کردن در انیمیشن مفهومی
                        </button>
                      )}
                      {item.body && item.type !== 'formula' && (
                        <button
                          type="button" className="btn btn-ghost btn-sm"
                          onClick={() => addBoardNote(item.body!.length > 220 ? `${item.title}: ${item.body!.slice(0, 200)}…` : `${item.title}: ${item.body!}`, 'یادداشت')}
                        >
                          <PlusCircle size={15} /> افزودن یادداشت به تخته
                        </button>
                      )}
                    </div>
                  )}
                  {item.diagram && <p className="tb-diagram">مدل تصویری بازسازی‌شده: {item.diagram}</p>}
                </article>
              ))}
              {items.length > visible.length && (
                <button type="button" className="btn btn-ghost btn-block" onClick={() => setLimit((v) => v + PAGE_SIZE)}>
                  نمایش {num(Math.min(PAGE_SIZE, items.length - visible.length))} مورد بیشتر ({num(items.length - visible.length)} مورد باقی‌مانده)
                </button>
              )}
            </div>
          )}

          <section className="card" style={{ marginTop: '1rem' }}>
            <div className="card-title-row"><h2><Info size={18} /> دربارهٔ این کتابخانه</h2></div>
            <p className="tb-item-body">
              برای چیدن کتاب‌ها به ترتیب درس‌های کتاب و تدریس بخش‌به‌بخش، نمای <strong>«تدریس گام‌به‌گام»</strong> را باز کن. محتوای این بخش <strong>تألیفی و بر پایهٔ شش کتاب درسی رسمی</strong> است؛ متن و شکل‌های کتاب عیناً بازتوزیع نشده‌اند. پرسش‌ها و <strong>فعالیت‌های کتاب‌ها</strong> با هدف، وسایل، مراحل قابل‌تیک‌زدن و نتیجهٔ مورد انتظار نوشته شده‌اند تا در کلاس یا خانه انجام شوند. هر مورد به کد کتاب، فصل، درس و صفحهٔ چاپی و PDF ارجاع دارد تا بتوانی آن را با کتاب اصلی مقابله کنی. برای دیدن آمار دقیق پردازش هر کتاب، نمای «گزارش پردازش و تکمیل کتاب‌ها» را باز کن.
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setView('lesson')}>
                <Presentation size={15} /> رفتن به تدریس گام‌به‌گام
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setView('dashboard')}>
                <LayoutDashboard size={15} /> رفتن به گزارش پردازش
              </button>
            </div>
          </section>
        </>
      ) : (
        <div className="tb-dashboard">
          <div className="info-banner" style={{ marginBottom: '0.9rem' }}>
            <Info size={18} />
            <span>
              این گزارش از خودِ محتوای همین نسخه محاسبه می‌شود. «متن استخراج‌شده» یعنی صفحه لایهٔ متن قابل خواندن داشته است؛ «بازبینی تصویری» یعنی صفحه به‌صورت تصویر دیده شده است؛ «پیاده‌سازی‌شده» یعنی دست‌کم یک محتوای تألیفی به آن صفحه ارجاع دارد. این اعداد ادعای پوشش کامل کتاب نیست.
            </span>
          </div>

          <section className="card" style={{ marginBottom: '0.9rem' }}>
            <div className="card-title-row"><h2><LayoutDashboard size={18} /> جمع کل شش کتاب</h2></div>
            <div className="tb-dash-grid">
              <div className="tb-stat"><span>صفحه‌های کل</span><strong>{num(dashboard.totals.pages)}</strong></div>
              <div className="tb-stat"><span>صفحه‌های دارای لایهٔ متن</span><strong>{num(dashboard.totals.textPages)}</strong></div>
              <div className="tb-stat"><span>صفحه‌های بازبینی‌شده به‌صورت تصویر</span><strong>{num(dashboard.totals.visualPages)}</strong></div>
              <div className="tb-stat"><span>مفهوم و توضیح</span><strong>{num(dashboard.totals.concepts)}</strong></div>
              <div className="tb-stat"><span>فرمول</span><strong>{num(dashboard.totals.formulas)}</strong></div>
              <div className="tb-stat"><span>پرسش تعاملی</span><strong>{num(dashboard.totals.questions)}</strong></div>
              <div className="tb-stat"><span>انیمیشن مفهومی</span><strong>{num(dashboard.totals.animations)}</strong></div>
              <div className="tb-stat"><span>مدل تصویری</span><strong>{num(dashboard.totals.diagrams)}</strong></div>
              <div className="tb-stat"><span>فعالیت</span><strong>{num(dashboard.totals.activities)}</strong></div>
              <div className="tb-stat"><span>نوع صحنهٔ متحرک</span><strong>{num(dashboard.totals.sceneKinds)}</strong></div>
            </div>
          </section>

          {dashboard.books.map((b) => {
            const visualPct = Math.round((b.visualPages / b.pages) * 1000) / 10;
            const stages = [
              { label: '۱) متن صفحه‌ها استخراج و خوانده شد', value: b.textPages, pct: b.readPercent, warm: false },
              { label: '۲) صفحه‌ها به‌صورت تصویر بازبینی شد', value: b.visualPages, pct: visualPct, warm: true },
              { label: '۳) صفحه‌های دارای محتوای پیاده‌سازی‌شده', value: b.contentPages, pct: b.extractedPercent, warm: false },
              { label: '۴) صفحه‌های دارای فرمول، پرسش یا فعالیت (غیر مفهوم)', value: b.implementedPages, pct: b.implementedPercent, warm: false },
              { label: '۵) صفحه‌های دارای انیمیشن مفهومی', value: b.animationPages, pct: b.animatedPercent, warm: false }
            ];
            return (
              <section key={b.book.id} className="card tb-book-card">
                <div className="card-title-row">
                  <h2><BookMarked size={18} /> {b.book.title}</h2>
                  <span className="badge badge-neutral">{b.book.code} • {BOOKS_BY_ID[b.book.id]?.fileName}</span>
                </div>
                <div className="tb-item-meta">
                  <span>{num(b.pages)} صفحهٔ PDF • {b.book.kind === 'main' ? 'کتاب اصلی' : 'کتاب تکمیلی'} • پایهٔ {num(b.book.grade === 7 ? 'هفتم' : b.book.grade === 8 ? 'هشتم' : 'نهم')}</span>
                  <span>صفحه‌های نمودار/تصویر: {num(b.diagramPages)}</span>
                  <span>صفحه‌های بدون لایهٔ متن: {num(b.noTextPages)}</span>
                </div>

                {stages.map((st) => (
                  <div key={st.label} className="tb-stage">
                    <div className="tb-stage-head">
                      <span>{st.label}</span>
                      <strong dir="ltr">{num(st.value)} / {num(b.pages)} ({num(st.pct.toFixed(1))}٪)</strong>
                    </div>
                    <div className={`tb-bar ${st.warm ? 'warm' : ''}`}><span style={{ width: `${Math.min(100, Math.max(0, st.pct))}%` }} /></div>
                  </div>
                ))}

                <div className="tb-dash-grid" style={{ marginTop: '0.6rem' }}>
                  <div className="tb-stat"><span>مفهوم</span><strong>{num(b.concepts)}</strong></div>
                  <div className="tb-stat"><span>فرمول</span><strong>{num(b.formulas)}</strong></div>
                  <div className="tb-stat"><span>پرسش</span><strong>{num(b.questions)}</strong></div>
                  <div className="tb-stat"><span>انیمیشن</span><strong>{num(b.animations)}</strong></div>
                  <div className="tb-stat"><span>فعالیت</span><strong>{num(b.activities)}</strong></div>
                  <div className="tb-stat"><span>تألیفی / برگرفته</span><strong dir="ltr">{num(b.supplementary)} / {num(b.originals)}</strong></div>
                </div>

                {b.unresolved.length > 0 && (
                  <div className="tb-issues">
                    <strong>کارهای باقی‌مانده و محدودیت‌ها:</strong>
                    <ul>
                      {b.unresolved.map((u, i) => <li key={i}>{u}</li>)}
                    </ul>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
