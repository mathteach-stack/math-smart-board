import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, Upload, FileText, Trash2, Eye, Info, ChevronDown, Sparkles, Layers, Plus, Download, Check
} from 'lucide-react';
import { useApp } from '../../context';
import type { Grade, TabId } from '../../types';
import { uid } from '../../lib/defaults';
import { Modal } from '../../components/AppModals';
import { toPersianDigits } from '../../lib/digits';
import { hasAnyElements } from '../../lib/boardPages';
import {
  BUILTIN_TEMPLATES, TEMPLATE_CATEGORIES, loadUserTemplates, templateCategoryLabel, templateCategoryIcon,
  type SavedTemplate, type TemplateCategory
} from '../../lib/templates';
import {
  deleteLibraryFile, getLibraryFile, listLibraryFiles, saveLibraryFile,
  type LibraryFileMeta, type LibraryFileRecord
} from '../../lib/storage';

interface Chapter {
  title: string;
  skills: string[];
  cats: TemplateCategory[];
}

const GRADES: { id: Grade; label: string }[] = [
  { id: '7', label: 'ریاضی هفتم' }, { id: '8', label: 'ریاضی هشتم' }, { id: '9', label: 'ریاضی نهم' }
];

const CURRICULUM: Record<Grade, Chapter[]> = {
  '7': [
    { title: 'راهبردهای حل مسئله', skills: ['الگویابی', 'حدس و آزمایش', 'مسئله‌های عددی'], cats: ['puzzles'] },
    { title: 'عددهای صحیح', skills: ['جمع و تفریق عددهای صحیح', 'ضرب و تقسیم', 'محور اعداد'], cats: ['equation'] },
    { title: 'جبر و معادله', skills: ['عبارت‌های جبری', 'مقدار عددی عبارت', 'معادله'], cats: ['equation', 'identities'] },
    { title: 'هندسه و استدلال', skills: ['زاویه‌ها', 'تقارن', 'تبدیل‌های هندسی'], cats: ['angles', 'transformations'] },
    { title: 'شمارنده‌ها و اعداد اول', skills: ['شمارنده‌ها', 'ب.م.م و ک.م.م', 'تجزیه'], cats: ['powers'] },
    { title: 'سطح و حجم', skills: ['مساحت', 'حجم', 'گسترده'], cats: ['solids'] },
    { title: 'توان و جذر', skills: ['توان', 'جذر', 'قواعد توان'], cats: ['powers'] },
    { title: 'بردار و مختصات', skills: ['مختصات', 'بردار', 'انتقال'], cats: ['coordinates', 'transformations'] },
    { title: 'آمار و احتمال', skills: ['میانگین', 'نمودار', 'احتمال'], cats: ['graphs'] }
  ],
  '8': [
    { title: 'عددهای صحیح و گویا', skills: ['کسرها', 'عددهای گویا', 'عملیات'], cats: ['fractions'] },
    { title: 'عددهای اول', skills: ['شمارنده', 'ب.م.م و ک.م.م'], cats: ['powers'] },
    { title: 'چندضلعی‌ها', skills: ['زاویه‌های داخلی', 'محیط و مساحت'], cats: ['polygons', 'angles'] },
    { title: 'جبر و معادله', skills: ['اتحادها', 'تجزیه', 'معادله'], cats: ['identities', 'equation'] },
    { title: 'بردار و مختصات', skills: ['بردار', 'مختصات', 'انتقال'], cats: ['coordinates', 'transformations'] },
    { title: 'مثلث', skills: ['قضیه فیثاغورس', 'همنهشتی', 'زاویه‌ها'], cats: ['angles', 'transformations'] },
    { title: 'توان و جذر', skills: ['توان', 'جذر', 'ساده کردن'], cats: ['powers'] },
    { title: 'آمار و احتمال', skills: ['نمودار', 'احتمال'], cats: ['graphs'] },
    { title: 'دایره', skills: ['زاویه مرکزی', 'محیط و مساحت'], cats: ['polygons'] }
  ],
  '9': [
    { title: 'مجموعه‌ها', skills: ['مجموعه', 'اجتماع و اشتراک', 'تفاضل'], cats: ['other'] },
    { title: 'عددهای حقیقی', skills: ['اعداد گنگ', 'قدر مطلق', 'مقایسه'], cats: ['fractions', 'powers'] },
    { title: 'استدلال و اثبات در هندسه', skills: ['همنهشتی', 'تشابه', 'استدلال'], cats: ['transformations', 'polygons'] },
    { title: 'توان و ریشه', skills: ['توان', 'ریشه', 'ساده کردن رادیکال'], cats: ['powers'] },
    { title: 'عبارت‌های جبری', skills: ['اتحادها', 'بسط', 'تجزیه'], cats: ['identities'] },
    { title: 'خط و معادله‌های خطی', skills: ['معادله خط', 'شیب', 'دستگاه معادله‌ها'], cats: ['equation', 'coordinates'] },
    { title: 'عبارت‌های گویا', skills: ['ساده کردن', 'عملیات'], cats: ['fractions'] },
    { title: 'حجم و مساحت', skills: ['حجم هرم و مخروط', 'مساحت سطح'], cats: ['solids'] },
    { title: 'دوران و تقارن', skills: ['دوران', 'تقارن', 'تبدیل‌ها'], cats: ['transformations'] }
  ]
};

const TAB_FOR_CATEGORY: Record<TemplateCategory, TabId> = {
  equation: 'lab', fractions: 'expressions', powers: 'expressions', identities: 'lab', transformations: 'geometry',
  angles: 'geometry', polygons: 'geometry', coordinates: 'graph', solids: 'three', graphs: 'graph', puzzles: 'worksheet', other: 'expressions'
};

interface PdfDocLike {
  numPages: number;
  getPage: (n: number) => Promise<{
    getViewport: (opts: { scale: number }) => { width: number; height: number };
    render: (opts: Record<string, unknown>) => { promise: Promise<void> };
    getTextContent: () => Promise<{ items: { str?: string; hasEOL?: boolean }[] }>;
  }>;
  loadingTask?: { destroy?: () => Promise<void> | void };
  destroy?: () => Promise<void> | void;
}

async function loadPdfjs() {
  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  return pdfjs;
}

async function openPdf(data: ArrayBuffer): Promise<PdfDocLike> {
  const pdfjs = await loadPdfjs();
  // pdfjs transfers the buffer to its worker; always pass a copy so the stored record stays usable.
  const copy = data.slice(0);
  return (await pdfjs.getDocument({ data: copy }).promise) as unknown as PdfDocLike;
}

async function extractPdfText(data: ArrayBuffer): Promise<{ text: string; pages: number }> {
  const pdf = await openPdf(data);
  const parts: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let line = '';
    for (const item of content.items) {
      line += item.str ?? '';
      line += item.hasEOL ? '\n' : ' ';
    }
    parts.push(`--- صفحه ${toPersianDigits(String(i))} ---\n${line.trim()}`);
  }
  await pdf.loadingTask?.destroy?.();
  return { text: parts.join('\n\n').trim(), pages: pdf.numPages };
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${toPersianDigits(String(Math.max(1, Math.round(bytes / 1024))))} کیلوبایت`;
  return `${toPersianDigits((bytes / (1024 * 1024)).toFixed(1))} مگابایت`;
}

function formatDate(time: number): string {
  try { return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time)); }
  catch { return new Date(time).toLocaleString(); }
}

function PdfCanvas({ record }: { record: LibraryFileRecord }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pages, setPages] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let doc: PdfDocLike | null = null;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        doc = await openPdf(record.data);
        if (cancelled) return;
        setPages(doc.numPages);
        const p = await doc.getPage(page);
        if (cancelled) return;
        const viewport = p.getViewport({ scale: 1.5 });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('canvas');
        await p.render({ canvas, canvasContext: ctx, viewport }).promise;
      } catch (err) {
        console.error('PDF view failed:', err);
        if (!cancelled) setError('نمایش این PDF ممکن نشد. فایل ممکن است رمزدار یا خراب باشد.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      try { void (doc as PdfDocLike | null)?.loadingTask?.destroy?.(); } catch { /* ignore */ }
    };
  }, [record, page]);

  return (
    <div className="lib-pdf-viewer">
      {error && <div className="error-banner"><Info size={17} /><span>{error}</span></div>}
      {!error && (
        <div className="lib-pdf-canvas-wrap">
          <canvas ref={canvasRef} className="lib-pdf-canvas" aria-label={`صفحه ${page} فایل ${record.name}`} />
          {loading && <div className="lib-pdf-loading">در حال نمایش صفحه…</div>}
        </div>
      )}
      {pages !== null && (
        <div className="lib-pdf-controls">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>صفحه قبل</button>
          <span className="badge badge-neutral">صفحه {toPersianDigits(String(page))} از {toPersianDigits(String(pages))}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>صفحه بعد</button>
        </div>
      )}
    </div>
  );
}

export function LibraryTab() {
  const { state, update, notify, goToTab } = useApp();
  const [grade, setGrade] = useState<Grade>('7');
  const [openChapter, setOpenChapter] = useState<number | null>(0);
  const [files, setFiles] = useState<LibraryFileMeta[]>([]);
  const [uploadChapter, setUploadChapter] = useState<string>('');
  const [busy, setBusy] = useState<string | null>(null);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [viewerRecord, setViewerRecord] = useState<LibraryFileRecord | null>(null);
  const [extract, setExtract] = useState<{ name: string; text: string; pages: number } | null>(null);
  const [userTemplates] = useState<SavedTemplate[]>(() => loadUserTemplates());
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const chapters = CURRICULUM[grade];
  const gradeLabel = GRADES.find((g) => g.id === grade)?.label ?? '';

  const refreshFiles = async () => {
    setFiles(await listLibraryFiles());
  };
  useEffect(() => { void refreshFiles(); }, []);

  useEffect(() => {
    setOpenChapter(0);
    setUploadChapter(CURRICULUM[grade][0]?.title ?? '');
  }, [grade]);

  const templatesForChapter = useMemo(() => {
    const chapter = openChapter !== null ? chapters[openChapter] : null;
    if (!chapter) return { builtin: [] as typeof BUILTIN_TEMPLATES, user: [] as SavedTemplate[] };
    return {
      builtin: BUILTIN_TEMPLATES.filter((t) => chapter.cats.includes(t.category)),
      user: userTemplates.filter((t) => t.grade === grade && chapter.cats.includes(t.category))
    };
  }, [chapters, openChapter, grade, userTemplates]);

  const openTemplate = (data: ReturnType<typeof BUILTIN_TEMPLATES[number]['build']>, name: string, category: TemplateCategory, gradeValue: Grade, subject: string) => {
    if (hasAnyElements(state.board) && !window.confirm(`الگوی «${name}» باز شود؟ محتوای فعلی تخته و بخش‌ها با محتوای این الگو جایگزین می‌شود. تغییرات جاری به‌صورت خودکار ذخیره‌شده‌اند اما نام‌دار نیستند؛ برای نگه‌داری، اول از بخش پروژه‌ها «ذخیره پروژه» را بزن.`)) return;
    const built = data;
    update({
      ...built,
      settings: { ...state.settings },
      assistant: { ...state.assistant, pendingPrompt: undefined },
      worksheet: { ...built.worksheet, grade: gradeValue, subject: subject || built.worksheet.subject }
    });
    notify(`الگوی «${name}» باز شد. الگو ساخته معلم/برنامه است و محتوای رسمی کتاب نیست.`, 'success');
    goToTab(TAB_FOR_CATEGORY[category]);
  };

  const makeWorksheetForChapter = (chapter: Chapter) => {
    const worksheet = state.worksheet;
    update({
      worksheet: {
        ...worksheet, grade, subject: chapter.title,
        title: `کاربرگ ${chapter.title} — ${gradeLabel}`,
        instructions: worksheet.instructions || 'هر سؤال را با دقت بخوانید و پاسخ‌ها را بنویسید.'
      }
    });
    notify(`کاربرگ برای فصل «${chapter.title}» (${gradeLabel}) آماده شد؛ در بخش کاربرگ سؤال‌ها را بساز یا تولید کن.`, 'success');
    goToTab('worksheet');
  };

  const uploadPdf = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      notify('فایل انتخاب‌شده PDF نیست.', 'error');
      return;
    }
    setBusy('upload');
    try {
      if (file.size > 60 * 1024 * 1024) throw new Error('حجم فایل بیشتر از ۶۰ مگابایت است؛ فایل کوچک‌تری انتخاب کن.');
      const data = await file.arrayBuffer();
      const record: LibraryFileRecord = {
        id: uid('pdf'), name: file.name.replace(/\.pdf$/i, ''), grade, chapter: uploadChapter || 'همه فصل‌ها',
        size: file.size, pages: null, addedAt: Date.now(), data
      };
      await saveLibraryFile(record);
      await refreshFiles();
      notify('فایل PDF در کتابخانه این دستگاه ذخیره شد. متن و صفحه‌های آن بدون اینترنت در دسترس‌اند.', 'success');
    } catch (error) {
      console.error('Library PDF upload failed:', error);
      notify(error instanceof Error ? error.message : 'بارگذاری فایل ممکن نشد.', 'error');
    } finally {
      setBusy(null);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const openViewer = async (id: string) => {
    setBusy(`view-${id}`);
    try {
      const record = await getLibraryFile(id);
      if (!record) throw new Error('فایل در حافظه پیدا نشد.');
      setViewerRecord(record);
      setViewerId(id);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'باز کردن فایل ممکن نشد.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const extractText = async (id: string) => {
    setBusy(`text-${id}`);
    try {
      const record = await getLibraryFile(id);
      if (!record) throw new Error('فایل در حافظه پیدا نشد.');
      const result = await extractPdfText(record.data);
      if (!result.text.replace(/--- صفحه [^>]+ ---/g, '').trim()) {
        notify('از این PDF متن قابل استخراجی پیدا نشد؛ احتمالاً صفحه‌ها تصویری (اسکن) هستند. نمایش صفحه‌ها همچنان کار می‌کند.', 'info');
        setBusy(null);
        return;
      }
      setExtract({ name: record.name, text: result.text, pages: result.pages });
      notify('متن PDF استخراج شد. می‌توانی آن را ویرایش کنی یا به کاربرگ اضافه کنی.', 'success');
    } catch (error) {
      console.error('PDF text extraction failed:', error);
      notify(error instanceof Error ? error.message : 'استخراج متن ممکن نشد.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const removeFile = async (id: string) => {
    const target = files.find((f) => f.id === id);
    if (!window.confirm(`فایل «${target?.name ?? 'PDF'}» از کتابخانه حذف شود؟ این کار برگشت‌پذیر نیست.`)) return;
    try {
      await deleteLibraryFile(id);
      await refreshFiles();
      notify('فایل از کتابخانه حذف شد.', 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'حذف فایل ممکن نشد.', 'error');
    }
  };

  const addExtractToWorksheet = () => {
    if (!extract) return;
    const prompt = extract.text.replace(/--- صفحه [^>]+ ---\n?/g, '').trim().slice(0, 700);
    if (!prompt) { notify('متن استخراج‌شده خالی است.', 'info'); return; }
    const worksheet = state.worksheet;
    const question = {
      id: uid('q'), type: 'descriptive' as const,
      prompt: `از متن کتاب «${extract.name}»: ${prompt}${extract.text.length > 700 ? ' …' : ''}\n\nپرسش معلم: …`,
      options: [], answer: '', alternatives: [],
      hint: 'متن بالا از فایل PDF بارگذاری‌شده توسط معلم استخراج شده است؛ صورت پرسش را ویرایش کن.', explanation: ''
    };
    update({ worksheet: { ...worksheet, questions: [...worksheet.questions, question] } });
    notify('متن استخراج‌شده به‌عنوان سؤال تشریحی به کاربرگ اضافه شد؛ در بخش کاربرگ آن را ویرایش کن.', 'success');
  };

  const copyExtract = async () => {
    if (!extract) return;
    try {
      await navigator.clipboard.writeText(extract.text);
      notify('متن در حافظه کپی شد.', 'success');
    } catch {
      notify('کپی خودکار ممکن نشد؛ متن را دستی انتخاب و کپی کن.', 'info');
    }
  };

  const downloadExtract = () => {
    if (!extract) return;
    const blob = new Blob([extract.text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `${extract.name}-متن.txt`;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const gradeFiles = files.filter((f) => f.grade === grade);

  return (
    <div className="tab-panel library-tab">
      <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { void uploadPdf(e.target.files?.[0]); }} />

      <div className="page-heading">
        <div>
          <h1>کتابخانه هوشمند ریاضی هفتم، هشتم و نهم</h1>
          <p>سرفصل‌ها را بر اساس پایه، فصل و مهارت ببین؛ الگوهای آماده را باز کن، کار برگ بساز و PDF کتاب را برای استفاده آفلاین بارگذاری کن.</p>
        </div>
        <div className="heading-stats">
          <span><BookOpen size={16} /> سرفصل‌بندی پایه ۷ تا ۹</span>
          <span><Layers size={16} /> {toPersianDigits(String(files.length))} فایل PDF ذخیره‌شده</span>
        </div>
      </div>

      <div className="info-banner library-disclaimer">
        <Info size={18} />
        <span>
          <strong>توجه:</strong> نام فصل‌ها و مهارت‌ها فقط برای دسته‌بندی و برنامه‌ریزی تدریس آمده‌اند و <strong>متن رسمی کتاب درسی نیستند</strong>. الگوها و سؤال‌های این بخش «ساخته معلم یا برنامه» هستند. کتاب رسمی را باید خود معلم از منبع رسمی تهیه و بارگذاری کند.
        </span>
      </div>

      <section className="card">
        <div className="lib-grade-tabs" role="tablist" aria-label="پایه تحصیلی">
          {GRADES.map((g) => (
            <button key={g.id} type="button" role="tab" aria-selected={grade === g.id} className={`shape-tab ${grade === g.id ? 'active' : ''}`} onClick={() => setGrade(g.id)}>
              {g.label}
            </button>
          ))}
        </div>

        <div className="lib-chapters">
          {chapters.map((chapter, index) => {
            const isOpen = openChapter === index;
            return (
              <div key={chapter.title} className={`lib-chapter ${isOpen ? 'open' : ''}`}>
                <button type="button" className="lib-chapter-head" onClick={() => setOpenChapter(isOpen ? null : index)} aria-expanded={isOpen}>
                  <span className="lib-chapter-num">{toPersianDigits(String(index + 1))}</span>
                  <span className="lib-chapter-title">{chapter.title}</span>
                  <span className="lib-chapter-skills">{chapter.skills.join(' • ')}</span>
                  <ChevronDown size={18} className={`ws-cat-arrow ${isOpen ? 'open' : ''}`} />
                </button>
                {isOpen && (
                  <div className="lib-chapter-body">
                    <div className="lib-skills">
                      {chapter.skills.map((skill) => <span key={skill} className="badge badge-primary">{skill}</span>)}
                      <span className="badge badge-neutral">دسته‌ها: {chapter.cats.map((c) => templateCategoryLabel(c)).join('، ')}</span>
                    </div>

                    <div className="lib-template-head">
                      <h3><Sparkles size={17} /> الگوهای مرتبط با این فصل</h3>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => makeWorksheetForChapter(chapter)}>
                        <FileText size={15} /> ساخت کاربرگ برای این فصل
                      </button>
                    </div>
                    <div className="lib-template-grid">
                      {[...templatesForChapter.builtin.map((t) => ({ ...t, builtin: true, data: null as null | SavedTemplate['data'], createdAt: 0, updatedAt: 0 })), ...templatesForChapter.user.map((t) => ({ ...t, icon: templateCategoryIcon(t.category), builtin: false }))].map((tpl) => (
                        <article key={tpl.id} className="lib-template-card">
                          <div className="lib-template-top">
                            <span className="template-emoji">{tpl.icon}</span>
                            <div>
                              <strong>{tpl.name}</strong>
                              <div className="project-badges">
                                <span className={`badge ${tpl.builtin ? 'badge-neutral' : 'badge-ok'}`}>{tpl.builtin ? 'الگوی ساخته برنامه' : 'ساخته معلم'}</span>
                                <span className="badge badge-primary">{templateCategoryLabel(tpl.category)}</span>
                              </div>
                            </div>
                          </div>
                          <p>{tpl.description || 'بدون توضیح'}</p>
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            onClick={() => {
                              const data = tpl.builtin ? (tpl as unknown as { build: () => SavedTemplate['data'] }).build() : (tpl.data as SavedTemplate['data']);
                              openTemplate(data, tpl.name, tpl.category, tpl.grade, tpl.subject);
                            }}
                          >
                            <BookOpen size={15} /> باز کردن این الگو
                          </button>
                        </article>
                      ))}
                      {!templatesForChapter.builtin.length && !templatesForChapter.user.length && (
                        <p className="hint-text">برای این فصل هنوز الگویی ثبت نشده است. از بخش «پروژه‌های من ← کتابخانه الگوها» الگوی جدید بساز.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="card lib-pdf-card">
        <div className="card-title-row">
          <h2><Upload size={19} /> بارگذاری PDF کتاب ({gradeLabel})</h2>
          <span className="badge badge-neutral">فقط روی همین دستگاه ذخیره می‌شود</span>
        </div>
        <div className="lib-upload-row">
          <label className="field-label">
            <span>فصل مربوط به فایل</span>
            <select className="input" value={uploadChapter} onChange={(e) => setUploadChapter(e.target.value)}>
              <option value="همه فصل‌ها">همه فصل‌ها</option>
              {chapters.map((c) => <option key={c.title} value={c.title}>{c.title}</option>)}
            </select>
          </label>
          <button type="button" className="btn btn-primary" onClick={() => pdfInputRef.current?.click()} disabled={busy === 'upload'}>
            <Upload size={17} /> {busy === 'upload' ? 'در حال بارگذاری…' : 'انتخاب و بارگذاری فایل PDF'}
          </button>
        </div>
        <p className="hint-text">فایل PDF را از منبع رسمی تهیه کن. این برنامه فایل را فقط در حافظه مرورگر همین دستگاه (IndexedDB) نگه می‌دارد و چیزی به اینترنت فرستاده نمی‌شود. نمایش صفحه‌ها و استخراج متن بدون اینترنت انجام می‌شود؛ متن PDFهای تصویری (اسکن) قابل استخراج نیست.</p>

        {gradeFiles.length === 0 ? (
          <div className="empty-state compact">
            <div className="empty-icon"><FileText size={24} /></div>
            <strong>برای {gradeLabel} هنوز PDF بارگذاری نشده است</strong>
            <span>فایل PDF کتاب را انتخاب کن تا در همین بخش نمایش داده شود و متن آن قابل ویرایش باشد.</span>
          </div>
        ) : (
          <ul className="lib-file-list">
            {gradeFiles.map((f) => (
              <li key={f.id} className="lib-file-item">
                <span className="lib-file-icon"><FileText size={20} /></span>
                <div className="lib-file-info">
                  <strong>{f.name}</strong>
                  <small>فصل: {f.chapter || 'همه فصل‌ها'} • {formatSize(f.size)} • {formatDate(f.addedAt)}</small>
                </div>
                <div className="btn-row">
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => { void openViewer(f.id); }} disabled={busy === `view-${f.id}`}><Eye size={15} /> نمایش</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void extractText(f.id); }} disabled={busy === `text-${f.id}`}><FileText size={15} /> {busy === `text-${f.id}` ? 'در حال استخراج…' : 'استخراج متن'}</button>
                  <button type="button" className="icon-btn icon-btn-bordered danger icon-btn-sm" onClick={() => { void removeFile(f.id); }} title="حذف فایل" aria-label={`حذف فایل ${f.name}`}><Trash2 size={15} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <details className="lib-other-files">
          <summary>فایل‌های پایه‌های دیگر ({toPersianDigits(String(files.length - gradeFiles.length))})</summary>
          {files.filter((f) => f.grade !== grade).length === 0 ? (
            <p className="hint-text">فایل دیگری ذخیره نشده است.</p>
          ) : (
            <ul className="lib-file-list">
              {files.filter((f) => f.grade !== grade).map((f) => (
                <li key={f.id} className="lib-file-item">
                  <span className="lib-file-icon"><FileText size={18} /></span>
                  <div className="lib-file-info">
                    <strong>{f.name}</strong>
                    <small>{GRADES.find((g) => g.id === f.grade)?.label} • فصل: {f.chapter} • {formatSize(f.size)}</small>
                  </div>
                  <div className="btn-row">
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => { void openViewer(f.id); }}><Eye size={15} /> نمایش</button>
                    <button type="button" className="icon-btn icon-btn-bordered danger icon-btn-sm" onClick={() => { void removeFile(f.id); }} title="حذف فایل" aria-label={`حذف فایل ${f.name}`}><Trash2 size={15} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </details>
      </section>

      {viewerId && viewerRecord && (
        <Modal title={`نمایش PDF: ${viewerRecord.name}`} onClose={() => { setViewerId(null); setViewerRecord(null); }} wide>
          <PdfCanvas record={viewerRecord} />
        </Modal>
      )}

      {extract && (
        <Modal title={`متن استخراج‌شده: ${extract.name}`} onClose={() => setExtract(null)} wide>
          <div className="lib-extract">
            <p className="hint-text">این متن از {toPersianDigits(String(extract.pages))} صفحه فایل PDF استخراج شده است. متن را بررسی و ویرایش کن؛ استخراج فرمول‌ها از PDF همیشه دقیق نیست، پس مقدارها و فرمول‌ها را با کتاب اصلی مقایسه کن.</p>
            <textarea className="input textarea lib-extract-text" value={extract.text} onChange={(e) => setExtract({ ...extract, text: e.target.value })} dir="rtl" rows={12} aria-label="متن استخراج‌شده از PDF" />
            <div className="inline-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={addExtractToWorksheet}><Plus size={15} /> افزودن به کاربرگ به‌عنوان سؤال تشریحی</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void copyExtract(); }}><Check size={15} /> کپی متن</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={downloadExtract}><Download size={15} /> ذخیره فایل متنی</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
