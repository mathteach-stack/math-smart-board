import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, ChevronRight, ChevronLeft, PlusCircle, Info, BookOpen, ListChecks, Lightbulb, X, Shapes, LineChart, PlayCircle, Play
} from 'lucide-react';
import type { TBItem } from '../../data/textbook';
import { BOOKS_BY_ID, ORIGIN_LABELS } from '../../data/textbook';
import { sectionMeta, sectionOf, stepIndex } from '../../data/textbook/lesson';
import { useApp } from '../../context';
import { MathText } from '../../components/MathText';
import { InfoTip } from '../../components/InfoTip';
import { toPersianDigits } from '../../lib/digits';
import { QuestionCard } from './QuestionCard';
import { ActivityCard } from './ActivityCard';
import { SceneStage } from './SceneStage';
import { GeometryTab } from '../geometry/GeometryTab';
import { GraphingTab } from '../graphing/GraphingTab';
import { useLessonOnBoard } from './useLessonOnBoard';

const num = (v: number | string) => toPersianDigits(String(v));

interface Props {
  item: TBItem | null;
  /** Ordered items of the current section (used for next/previous inside the workspace). */
  items: TBItem[];
  /** When false the workspace stays mounted (so its state is kept) but is hidden. */
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
}

/**
 * Dedicated workspace for one lesson item (activity, question, formula, animation or concept).
 * It opens over the lesson view, so the lesson position, scroll and tools stay untouched.
 * «بازگشت به تدریس» closes the workspace and restores the exact previous position.
 */
export function LessonWorkspace({ item, items, open, onClose, onSelect }: Props) {
  const { addBoardTex, addBoardNote, persian, openConceptAnimation } = useApp();
  const { busy: pageBusy, send: sendPageToBoard } = useLessonOnBoard();
  const [tool, setTool] = useState<'content' | 'geometry' | 'graph'>('content');
  const index = item ? items.findIndex((i) => i.id === item.id) : -1;
  const prevItem = index > 0 ? items[index - 1] : null;
  const nextItem = index >= 0 && index < items.length - 1 ? items[index + 1] : null;
  const book = item ? BOOKS_BY_ID[item.book] : null;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const relevant = useMemo(() => {
    if (!item) return [];
    const list: string[] = [];
    if (item.type === 'formula') list.push('نمایش فرمول با موتور ریاضی و افزودن آن به تخته');
    if (item.type === 'question') list.push('پاسخ‌دهی تعاملی، راهنما، مراحل حل و افزودن به کاربرگ');
    if (item.type === 'activity') list.push('فهرست مراحل قابل‌تیک‌زدن، نوار پیشرفت و نتیجهٔ مورد انتظار');
    if (item.type === 'animation' || item.scene) list.push('پخش مرحله‌به‌مرحله، سرعت، نوار زمان و پارامترهای صحنه');
    if (item.type === 'concept') list.push('متن مفهوم و افزودن یادداشت به تخته');
    if (item.tex && item.type !== 'formula') list.push('فرمول ریاضی مرتبط با این مورد');
    list.push('آزمایشگاه هندسه و تب نمودارها در همین میز کار، بدون ترک درس');
    return list;
  }, [item]);

  if (!item) return null;

  const section = sectionMeta(sectionOf(item));
  const label = (n: number | string) => (persian ? num(n) : String(n));
  const relatedAnimation = item.scene ? item : (items.find((i) => i.scene && i.type === 'animation') ?? items.find((i) => i.scene) ?? null);
  const bookPdfPage = item.pdfPage ?? ((item.printedPage ?? 1) + (book?.offset ?? 0));
  const showBookPage = () => {
    if (pageBusy) return;
    void sendPageToBoard(item.book, bookPdfPage, `${book?.shortTitle ?? item.book} — ${item.title} (صفحهٔ ${label(item.printedPage ?? '—')})`, relatedAnimation?.id);
  };

  return (
    <div
      className="lesson-workspace-layer no-print" hidden={!open}
      role="dialog" aria-modal={open} aria-label={`میز کار تعاملی: ${item.title}`}
    >
      <header className="lesson-ws-head">
        <div className="lesson-ws-head-main">
          <button type="button" className="btn btn-primary lesson-return-btn" onClick={onClose}>
            <ArrowRight size={18} /> بازگشت به تدریس
          </button>
          <button type="button" className="btn btn-soft lesson-page-btn" onClick={showBookPage} disabled={pageBusy} title="عین همین صفحهٔ کتاب روی صفحهٔ اول تخته هوشمند گذاشته می‌شود">
            <BookOpen size={17} /> {pageBusy ? 'در حال آوردن صفحه…' : 'صفحهٔ کتاب روی تخته'}
          </button>
          {relatedAnimation && (
            <button type="button" className="btn btn-soft lesson-page-btn" onClick={() => openConceptAnimation(relatedAnimation.id)} title="رفتن به انیمیشن یا موشن‌گرافیک مرتبط با این بخش">
              <Play size={16} /> انیمیشن مرتبط
            </button>
          )}
          <div className="lesson-ws-title">
            <span className={`badge ${item.type === 'activity' ? 'badge-neutral' : item.type === 'formula' ? 'badge-warm' : item.type === 'question' ? 'badge-ok' : 'badge-primary'}`}>
              {section.short}
            </span>
            <h2>{item.title}</h2>
          </div>
        </div>
        <div className="lesson-ws-nav">
          <span className="lesson-ws-pos">{index >= 0 ? `مورد ${label(index + 1)} از ${label(items.length)}` : ''}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!prevItem} onClick={() => prevItem && onSelect(prevItem.id)}>
            <ChevronRight size={16} /> مورد قبلی
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!nextItem} onClick={() => nextItem && onSelect(nextItem.id)}>
            مورد بعدی <ChevronLeft size={16} />
          </button>
          <button type="button" className="icon-btn icon-btn-bordered" onClick={onClose} title="بستن میز کار (Esc)" aria-label="بستن میز کار"><X size={18} /></button>
        </div>
      </header>

      <div className="lesson-ws-toolbar" role="tablist" aria-label="ابزارهای میز کار">
        <button
          type="button" role="tab" aria-selected={tool === 'content'}
          className={`lesson-ws-tool-tab ${tool === 'content' ? 'active' : ''}`}
          onClick={() => setTool('content')}
        >
          <BookOpen size={16} /> محتوای درس
        </button>
        <button
          type="button" role="tab" aria-selected={tool === 'geometry'}
          className={`lesson-ws-tool-tab ${tool === 'geometry' ? 'active' : ''}`}
          onClick={() => setTool('geometry')}
        >
          <Shapes size={16} /> آزمایشگاه هندسه
        </button>
        <button
          type="button" role="tab" aria-selected={tool === 'graph'}
          className={`lesson-ws-tool-tab ${tool === 'graph' ? 'active' : ''}`}
          onClick={() => setTool('graph')}
        >
          <LineChart size={16} /> نمودارها
        </button>
        <span className="hint-text lesson-ws-toolbar-note">
          شکل هندسی و نمودار را همین‌جا، بدون ترک میز کار، ببین و تغییر بده؛ با «بازگشت به تدریس» درس دست‌نخورده می‌ماند.
        </span>
      </div>

      {tool === 'content' ? (
      <div className="lesson-ws-body">
        <article className="card lesson-ws-main">
          <div className="lesson-ws-crumb">
            <BookOpen size={15} />
            <span>{book?.shortTitle} — {item.chapterNo === 0 ? item.chapter : `فصل ${label(item.chapterNo)}: ${item.chapter}`} — {item.lesson}</span>
            <span className="tb-item-id">{item.id}</span>
          </div>

          {(item.body || item.diagram) && (
            <div className="lesson-ws-info">
              <InfoTip label="توضیحات این مورد">
                {item.body && <span>{item.body}</span>}
                {item.diagram && <span>مدل تصویری بازسازی‌شده: {item.diagram}</span>}
              </InfoTip>
              <span className="hint-text">توضیحات پنهان است؛ برای دیدن متن روی آیکون i بزن.</span>
            </div>
          )}
          {item.tex && <div className="tb-tex lesson-ws-tex"><MathText tex={item.tex} block /></div>}

          {item.type === 'question' && <QuestionCard item={item} />}
          {item.type === 'activity' && <ActivityCard item={item} />}
          {(item.type === 'animation' || (item.type !== 'question' && item.type !== 'activity' && item.scene)) && <SceneStage item={item} />}

          {item.type === 'formula' && item.tex && (
            <div className="btn-row tb-item-actions">
              <button type="button" className="btn btn-soft btn-sm" onClick={() => addBoardTex(item.tex!, item.title)}>
                <PlusCircle size={15} /> افزودن فرمول به تخته
              </button>
            </div>
          )}

          {item.type === 'concept' && (
            <div className="btn-row tb-item-actions">
              <button
                type="button" className="btn btn-soft btn-sm"
                onClick={() => addBoardNote(`${item.title}: ${(item.body ?? '').slice(0, 240)}`, 'یادداشت درس')}
              >
                <PlusCircle size={15} /> افزودن یادداشت به تخته
              </button>
            </div>
          )}
        </article>

        <aside className="lesson-ws-side">
          <section className="card">
            <div className="card-title-row">
              <h3><ListChecks size={17} /> ابزارهای این مورد</h3>
              <InfoTip label="راهنمای میز کار">
                هر مورد فقط ابزارهای مرتبط با خودش را نشان می‌دهد. با «بازگشت به تدریس» یا کلید Esc به همان درس و همان جای قبلی برمی‌گردی.
              </InfoTip>
            </div>
            <InfoTip label="ابزارهای این مورد">
              {relevant.map((r) => <span key={r}>{r}</span>)}
            </InfoTip>
            {item.type === 'question' && item.hint && (
              <p className="hint-text"><Lightbulb size={14} /> راهنمای پرسش در کارت پرسش زیر دکمهٔ «راهنما» است.</p>
            )}
            {item.type === 'activity' && <p className="hint-text"><Lightbulb size={14} /> مراحل را در همین صفحه تیک بزن؛ پیشرفت فعالیت ذخیره می‌شود.</p>}
          </section>

          <section className="card">
            <div className="card-title-row"><h3><Info size={17} /> مشخصات کتاب</h3></div>
            <div className="lesson-ws-meta">
              <span>کتاب: {book?.title}</span>
              <span>فصل: {item.chapterNo === 0 ? item.chapter : `${label(item.chapterNo)}. ${item.chapter}`}</span>
              <span>درس: {item.lesson}</span>
              <span>بخش: {section.title}</span>
              <span>صفحهٔ چاپی: {label(item.printedPage ?? '—')} • صفحهٔ PDF: {label(item.pdfPage ?? '—')}</span>
              <span className="badge badge-neutral">{ORIGIN_LABELS[item.origin]}</span>
            </div>
          </section>

          <section className="card">
            <div className="card-title-row"><h3>موردهای این بخش</h3><span className="badge badge-neutral">{label(items.length)} مورد</span></div>
            <div className="lesson-ws-list">
              {items.map((entry, i) => (
                <button
                  key={entry.id} type="button"
                  className={`lesson-ws-list-item ${entry.id === item.id ? 'active' : ''}`}
                  onClick={() => onSelect(entry.id)}
                >
                  <span className="lesson-ws-list-num">{label(i + 1)}</span>
                  <span>{entry.title}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
      ) : (
        <div className="lesson-ws-tool">
          <div className="lesson-ws-tool-head">
            <span className="lesson-ws-tool-title">
              {tool === 'geometry' ? <Shapes size={18} /> : <LineChart size={18} />}
              <strong>{tool === 'geometry' ? 'آزمایشگاه هندسه' : 'نمودارها'}</strong>
              <span className="hint-text">برای دیدن شکل درس «{item.title}» — همین‌جا در میز کار</span>
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTool('content')}>
              <BookOpen size={15} /> بازگشت به محتوای مورد
            </button>
          </div>
          {tool === 'geometry' ? <GeometryTab embedded /> : <GraphingTab embedded />}
        </div>
      )}
    </div>
  );
}
