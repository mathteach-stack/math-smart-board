import { useRef, useState } from 'react';
import {
  Library, Plus, Copy, Trash2, Download, Upload, Save, Edit3, X, Info, Play, BookOpen
} from 'lucide-react';
import { useApp } from '../../context';
import type { AppState, Grade } from '../../types';
import { GRADE_LABELS } from '../../lib/worksheetGen';
import { hasAnyElements, totalElements } from '../../lib/boardPages';
import {
  TEMPLATE_CATEGORIES, loadUserTemplates, saveUserTemplates, makeTemplateFromState, exportTemplatesJson,
  parseTemplatesImport, templateCategoryLabel, templateCategoryIcon,
  type SavedTemplate, type TemplateCategory
} from '../../lib/templates';

interface TemplateLibraryProps {
  onCreateProject: (name: string, data: AppState, meta?: { grade?: Grade; subject?: string }) => Promise<void>;
}

const GRADES: Grade[] = ['7', '8', '9'];

function safeFileName(name: string): string {
  return (name.trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-') || 'templates').slice(0, 60);
}

/** Teacher-made reusable templates: create from current work, edit, duplicate, categorize, import/export, reuse. */
export function TemplateLibrary({ onCreateProject }: TemplateLibraryProps) {
  const { state, notify } = useApp();
  const [templates, setTemplates] = useState<SavedTemplate[]>(() => loadUserTemplates());
  const [filter, setFilter] = useState<'all' | TemplateCategory>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Form for a new template (created from the current application state).
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('equation');
  const [grade, setGrade] = useState<Grade>(() => state.worksheet.grade);
  const [subject, setSubject] = useState('جبر');
  const [description, setDescription] = useState('');

  // Draft fields while editing an existing template.
  const [draft, setDraft] = useState<{ name: string; category: TemplateCategory; grade: Grade; subject: string; description: string } | null>(null);

  const persist = (next: SavedTemplate[]) => {
    try {
      saveUserTemplates(next);
      setTemplates(next);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره الگوها ممکن نشد.');
      return false;
    }
  };

  const createTemplate = () => {
    const clean = name.trim();
    if (!clean) { setError('یک نام برای الگو بنویس.'); return; }
    const tpl = makeTemplateFromState(clean, state, { category, grade, subject, description });
    if (!persist([tpl, ...templates])) return;
    setName(''); setDescription(''); setError(null);
    setFilter('all');
    notify(`الگوی «${clean}» ذخیره شد. این الگو از کار فعلی ساخته شده و «ساخته معلم» است.`, 'success');
  };

  const startEdit = (t: SavedTemplate) => {
    setEditingId(t.id);
    setDraft({ name: t.name, category: t.category, grade: t.grade, subject: t.subject, description: t.description });
  };

  const saveEdit = (id: string) => {
    if (!draft) return;
    if (!draft.name.trim()) { setError('نام الگو نمی‌تواند خالی باشد.'); return; }
    const next = templates.map((t) => (t.id === id ? {
      ...t, name: draft.name.trim(), category: draft.category, grade: draft.grade, subject: draft.subject.trim() || 'عمومی',
      description: draft.description.trim(), updatedAt: Date.now()
    } : t));
    if (!persist(next)) return;
    setEditingId(null);
    setDraft(null);
    setError(null);
    notify('تغییرات الگو ذخیره شد.', 'success');
  };

  /** Save the current application state into an existing template (update its content). */
  const overwriteContent = (t: SavedTemplate) => {
    if (!window.confirm(`محتوای الگوی «${t.name}» با کار فعلی جایگزین شود؟`)) return;
    const next = templates.map((item) => (item.id === t.id ? { ...item, data: JSON.parse(JSON.stringify(state)) as AppState, updatedAt: Date.now() } : item));
    if (persist(next)) notify('محتوای الگو با کار فعلی به‌روز شد.', 'success');
  };

  const duplicateTemplate = (t: SavedTemplate) => {
    const copy: SavedTemplate = { ...t, id: `${t.id}_copy_${Date.now().toString(36)}`, name: `${t.name} (کپی)`, createdAt: Date.now(), updatedAt: Date.now() };
    if (persist([copy, ...templates])) notify(`کپی الگوی «${t.name}» ساخته شد.`, 'success');
  };

  const removeTemplate = (t: SavedTemplate) => {
    if (!window.confirm(`الگوی «${t.name}» حذف شود؟ این کار برگشت‌پذیر نیست.`)) return;
    if (persist(templates.filter((item) => item.id !== t.id))) notify('الگو حذف شد.', 'info');
  };

  const useTemplate = async (t: SavedTemplate) => {
    if (hasAnyElements(state.board) && !window.confirm(`الگوی «${t.name}» به‌صورت یک پروژه جدید باز شود؟ کار فعلی جایگزین می‌شود؛ اگر ذخیره نشده، اول از «ذخیره پروژه» استفاده کن.`)) return;
    setBusy(`use-${t.id}`);
    try {
      await onCreateProject(t.name, t.data, { grade: t.grade, subject: t.subject });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ساخت پروژه از الگو ممکن نشد.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const exportAll = () => {
    const list = filter === 'all' ? templates : templates.filter((t) => t.category === filter);
    if (!list.length) { notify('الگویی برای خروجی گرفتن وجود ندارد.', 'info'); return; }
    try {
      const blob = new Blob([exportTemplatesJson(list)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = `${safeFileName(list.length === 1 ? list[0].name : 'riazi-templates')}.json`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify('فایل JSON الگوها ذخیره شد.', 'success');
    } catch {
      notify('ساخت فایل خروجی ممکن نشد.', 'error');
    }
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imported = parseTemplatesImport(await file.text());
      const existingIds = new Set(templates.map((t) => t.id));
      const fresh = imported.map((t) => ({ ...t, id: existingIds.has(t.id) ? `${t.id}_${Date.now().toString(36)}` : t.id }));
      if (persist([...fresh, ...templates])) notify(`${fresh.length.toLocaleString('fa-IR')} الگو وارد شد.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خواندن فایل الگوها ممکن نشد.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const visible = filter === 'all' ? templates : templates.filter((t) => t.category === filter);

  return (
    <section className="projects-section template-library">
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); }} />
      <div className="section-heading-row">
        <h2><Library size={20} /> کتابخانه الگوهای ساخته معلم <span className="count-pill">{templates.length.toLocaleString('fa-IR')}</span></h2>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportAll}><Download size={15} /> خروجی JSON</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}><Upload size={15} /> ورود فایل الگو</button>
        </div>
      </div>
      <p className="hint-text">الگوی جدید را از کار فعلی بساز (تخته، عبارت، معادله، نمودار، هندسه، سه‌بعدی، کاربرگ و… همه داخل الگو ذخیره می‌شوند). برای ساخت الگو هیچ برنامه‌نویسی لازم نیست؛ فقط فرم زیر را پر کن. الگوهای آماده برنامه در بخش «شروع سریع با الگو» بالاتر آمده‌اند.</p>

      <div className="card template-create-card">
        <h3><Plus size={18} /> ساخت الگوی جدید از کار فعلی</h3>
        <div className="template-create-grid">
          <label className="field-label"><span>نام الگو</span>
            <input className="input" value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="مثلاً: حل معادله با پرانتز" />
          </label>
          <label className="field-label"><span>دسته‌بندی</span>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value as TemplateCategory)}>
              {TEMPLATE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
            </select>
          </label>
          <label className="field-label"><span>پایه</span>
            <select className="input" value={grade} onChange={(e) => setGrade(e.target.value as Grade)}>
              {GRADES.map((g) => <option key={g} value={g}>{GRADE_LABELS[g]}</option>)}
            </select>
          </label>
          <label className="field-label"><span>مبحث</span>
            <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="جبر، هندسه، …" />
          </label>
          <label className="field-label template-desc"><span>توضیح کوتاه</span>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="این الگو در کلاس به چه کاری می‌آید؟" />
          </label>
          <button type="button" className="btn btn-primary" onClick={createTemplate}><Save size={17} /> ذخیره الگو</button>
        </div>
        {error && <p className="error-text">{error}</p>}
      </div>

      <div className="filter-chips" role="tablist" aria-label="فیلتر دسته‌بندی الگوها">
        <button type="button" className={`group-tab ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>همه ({templates.length.toLocaleString('fa-IR')})</button>
        {TEMPLATE_CATEGORIES.map((c) => {
          const count = templates.filter((t) => t.category === c.id).length;
          return (
            <button key={c.id} type="button" className={`group-tab ${filter === c.id ? 'active' : ''}`} onClick={() => setFilter(c.id)}>
              {c.icon} {c.label} ({count.toLocaleString('fa-IR')})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="card empty-state compact">
          <div className="empty-icon"><Library size={26} /></div>
          <strong>{templates.length ? 'در این دسته الگویی نیست' : 'هنوز الگویی نساخته‌ای'}</strong>
          <span>کار موردنظرت را در بخش‌های برنامه آماده کن، برگرد و با فرم بالا آن را به‌عنوان الگو ذخیره کن؛ یا فایل JSON الگوها را وارد کن.</span>
        </div>
      ) : (
        <div className="template-grid">
          {visible.map((t) => {
            const editing = editingId === t.id;
            return (
              <article key={t.id} className="template-card card user-template-card">
                <span className="template-emoji">{templateCategoryIcon(t.category)}</span>
                <div className="template-body">
                  {editing && draft ? (
                    <div className="template-edit-form">
                      <label className="field-label"><span>نام</span><input className="input input-sm" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
                      <label className="field-label"><span>دسته</span>
                        <select className="input input-sm" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as TemplateCategory })}>
                          {TEMPLATE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                        </select>
                      </label>
                      <label className="field-label"><span>پایه</span>
                        <select className="input input-sm" value={draft.grade} onChange={(e) => setDraft({ ...draft, grade: e.target.value as Grade })}>
                          {GRADES.map((g) => <option key={g} value={g}>{GRADE_LABELS[g]}</option>)}
                        </select>
                      </label>
                      <label className="field-label"><span>مبحث</span><input className="input input-sm" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></label>
                      <label className="field-label"><span>توضیح</span><input className="input input-sm" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
                      <div className="btn-row">
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => saveEdit(t.id)}><Save size={14} /> ذخیره</button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditingId(null); setDraft(null); setError(null); }}><X size={14} /> انصراف</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3>{t.name}</h3>
                      <p>{t.description || 'بدون توضیح'}</p>
                      <div className="project-badges">
                        <span className="badge badge-ok">ساخته معلم</span>
                        <span className="badge badge-primary">{templateCategoryLabel(t.category)}</span>
                        <span className="badge badge-neutral">{GRADE_LABELS[t.grade] ?? t.grade}</span>
                        <span className="badge badge-neutral">{t.subject}</span>
                      </div>
                      <div className="project-summary template-content-summary">
                        <span>تخته: {totalElements(t.data.board).toLocaleString('fa-IR')} شیء</span>
                        <span>کاربرگ: {t.data.worksheet.questions.length.toLocaleString('fa-IR')} سؤال</span>
                        <span>نمودار: {t.data.graph.functions.length.toLocaleString('fa-IR')} تابع</span>
                      </div>
                      <div className="btn-row template-actions">
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => { void useTemplate(t); }} disabled={busy === `use-${t.id}`}>
                          <Play size={15} /> {busy === `use-${t.id}` ? 'در حال ساخت…' : 'استفاده در درس جدید'}
                        </button>
                        <button type="button" className="icon-btn icon-btn-bordered icon-btn-sm" onClick={() => startEdit(t)} title="ویرایش اطلاعات الگو" aria-label={`ویرایش الگوی ${t.name}`}><Edit3 size={15} /></button>
                        <button type="button" className="icon-btn icon-btn-bordered icon-btn-sm" onClick={() => overwriteContent(t)} title="جایگزینی محتوای الگو با کار فعلی" aria-label={`به‌روزرسانی محتوای الگوی ${t.name}`}><BookOpen size={15} /></button>
                        <button type="button" className="icon-btn icon-btn-bordered icon-btn-sm" onClick={() => duplicateTemplate(t)} title="تکثیر الگو" aria-label={`تکثیر الگوی ${t.name}`}><Copy size={15} /></button>
                        <button type="button" className="icon-btn icon-btn-bordered danger icon-btn-sm" onClick={() => removeTemplate(t)} title="حذف الگو" aria-label={`حذف الگوی ${t.name}`}><Trash2 size={15} /></button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="info-banner compact">
        <Info size={17} />
        <span>الگوها روی همین دستگاه ذخیره می‌شوند. برای استفاده در دستگاه دیگر، «خروجی JSON» بگیر و در آن دستگاه «ورود فایل الگو» را بزن. الگوهای آمده از فایل دیگران را قبل از استفاده در کلاس بررسی کن.</span>
      </div>
    </section>
  );
}
