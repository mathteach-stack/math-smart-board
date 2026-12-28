import { useEffect, useRef, useState } from 'react';
import {
  FolderOpen, Save, Plus, Upload, Download, Copy, Trash2, Clock, Layers, FileText, Sparkles, Info, CheckCircle2, BookOpen
} from 'lucide-react';
import { useApp } from '../../context';
import type { AppState, Grade, Project } from '../../types';
import { PROJECT_TEMPLATES, hydrateState, uid } from '../../lib/defaults';
import { GRADE_LABELS } from '../../lib/worksheetGen';
import { totalElements } from '../../lib/boardPages';
import { TemplateLibrary } from './TemplateLibrary';

interface ProjectsTabProps {
  projects: Project[];
  currentProjectId: string | null;
  onOpenProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onSaveProjectAs: (name: string) => Promise<void>;
  onNewProject: () => void;
  onCreateProject: (name: string, data: AppState, meta?: { grade?: Grade; subject?: string }) => Promise<void>;
}

function formatDate(time: number): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time));
  } catch {
    return new Date(time).toLocaleString();
  }
}

function projectSummary(project: Project): string[] {
  const data = project.data;
  const items: string[] = [];
  const boardCount = totalElements(data.board);
  if (boardCount) items.push(`${boardCount.toLocaleString('fa-IR')} شیء روی تخته`);
  if (data.worksheet.questions.length) items.push(`${data.worksheet.questions.length.toLocaleString('fa-IR')} سؤال کاربرگ`);
  if (data.assistant.messages.length) items.push(`${data.assistant.messages.length.toLocaleString('fa-IR')} پیام دستیار`);
  if (data.animation.custom) items.push('انیمیشن معادله سفارشی');
  items.push(`نمودار با ${data.graph.functions.length.toLocaleString('fa-IR')} تابع`);
  return items;
}

function safeFileName(name: string): string {
  return (name.trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-') || 'riazi-project').slice(0, 60);
}

function isGrade(value: unknown): value is Grade {
  return value === '7' || value === '8' || value === '9';
}

export function ProjectsTab({
  projects, currentProjectId, onOpenProject, onDeleteProject, onSaveProjectAs, onNewProject, onCreateProject
}: ProjectsTabProps) {
  const { notify, persian } = useApp();
  const current = projects.find((p) => p.id === currentProjectId) ?? null;
  const [name, setName] = useState(current?.name ?? 'پروژه من');
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (current) setName(current.name);
  }, [currentProjectId, current?.name]);

  const F = (n: number) => persian ? n.toLocaleString('fa-IR') : String(n);

  const saveCurrent = async () => {
    const clean = name.trim();
    if (!clean) { notify('یک نام برای پروژه بنویس.', 'info'); return; }
    setBusy('save');
    try {
      await onSaveProjectAs(clean);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'ذخیره پروژه ممکن نشد.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const exportProject = (project: Project) => {
    try {
      const payload = { format: 'riazi-smart-board-project', version: 1, exportedAt: new Date().toISOString(), project };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeFileName(project.name)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify('فایل JSON پروژه ذخیره شد. این فایل برای پشتیبان‌گیری یا انتقال به دستگاه دیگر است.', 'success');
    } catch {
      notify('ساخت فایل خروجی ممکن نشد.', 'error');
    }
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy('import');
    try {
      const text = await file.text();
      let parsed: unknown;
      try { parsed = JSON.parse(text); } catch { throw new Error('فایل انتخاب‌شده JSON معتبر نیست.'); }
      if (!parsed || typeof parsed !== 'object') throw new Error('محتوای فایل پروژه معتبر نیست.');
      const obj = parsed as Record<string, unknown>;
      const candidate = (obj.project && typeof obj.project === 'object' ? obj.project : obj) as Record<string, unknown>;
      const rawData = candidate.data && typeof candidate.data === 'object'
        ? candidate.data
        : (candidate.board && candidate.version ? candidate : null);
      if (!rawData) throw new Error('این فایل، داده‌های یک پروژه تخته هوشمند را ندارد.');
      const data = hydrateState(rawData);
      const baseName = typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name.trim() : file.name.replace(/\.json$/i, '');
      const grade = isGrade(candidate.grade) ? candidate.grade : data.worksheet.grade;
      const subject = typeof candidate.subject === 'string' && candidate.subject ? candidate.subject : data.worksheet.subject;
      await onCreateProject(`${baseName} (واردشده)`, data, { grade, subject });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'خواندن فایل پروژه ممکن نشد.', 'error');
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const useTemplate = async (templateId: string) => {
    const template = PROJECT_TEMPLATES.find((t) => t.id === templateId);
    if (!template) return;
    setBusy(templateId);
    try {
      await onCreateProject(template.name, template.build(), { grade: template.grade, subject: template.subject });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'ساخت پروژه از الگو ممکن نشد.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const duplicateProject = async (project: Project) => {
    setBusy(`copy-${project.id}`);
    try {
      const copy: Project = {
        ...project, id: uid('project'), name: `${project.name} (کپی)`, createdAt: Date.now(), updatedAt: Date.now(),
        data: hydrateState(project.data)
      };
      await onCreateProject(copy.name, copy.data, { grade: project.grade, subject: project.subject });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'کپی پروژه ممکن نشد.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="tab-panel projects-tab">
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); }} />

      <div className="page-heading">
        <div>
          <h1>پروژه‌های من</h1>
          <p>تخته، عبارت‌ها، نمودارها، کاربرگ و گفتگو را یک‌جا ذخیره کن؛ پروژه‌ها در همین دستگاه می‌مانند و بدون اینترنت باز می‌شوند.</p>
        </div>
        <div className="heading-stats">
          <span><CheckCircle2 size={16} /> ذخیره خودکار تغییرات جاری</span>
          <span><Layers size={16} /> فایل JSON قابل انتقال</span>
        </div>
      </div>

      <section className="card projects-save-card">
        <div className="projects-save-main">
          <div>
            <h2><Save size={19} /> ذخیره پروژه فعلی</h2>
            <p className="hint-text">
              {current
                ? `پروژه «${current.name}» باز است. با ذخیره، همه بخش‌های تخته، جبر، هندسه، نمودار، سه‌بعدی، انیمیشن، دستیار و کاربرگ به‌روز می‌شوند.`
                : 'این پروژه هنوز در فهرست پروژه‌ها ذخیره نشده است. یک نام انتخاب کن و ذخیره را بزن.'}
            </p>
          </div>
          <div className="save-row">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="نام پروژه" aria-label="نام پروژه" onKeyDown={(e) => { if (e.key === 'Enter') void saveCurrent(); }} />
            <button type="button" className="btn btn-primary" onClick={() => { void saveCurrent(); }} disabled={busy === 'save'}><Save size={17} /> {current ? 'به‌روزرسانی پروژه' : 'ذخیره پروژه'}</button>
          </div>
        </div>
        <div className="projects-top-actions">
          <button type="button" className="btn btn-ghost" onClick={onNewProject}><Plus size={17} /> پروژه جدید</button>
          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()} disabled={busy === 'import'}><Upload size={17} /> {busy === 'import' ? 'در حال خواندن…' : 'ورود فایل JSON'}</button>
        </div>
      </section>

      <section className="projects-section">
        <div className="section-heading-row">
          <h2><FolderOpen size={20} /> پروژه‌های ذخیره‌شده <span className="count-pill">{F(projects.length)}</span></h2>
          <span className="hint-text">آخرین پروژه‌های ذخیره‌شده بالای فهرست هستند.</span>
        </div>

        {projects.length === 0 ? (
          <div className="card empty-state">
            <div className="empty-icon"><FolderOpen size={28} /></div>
            <strong>هنوز پروژه‌ای ذخیره نکرده‌ای</strong>
            <span>نام پروژه را در کادر بالا بنویس و «ذخیره پروژه» را بزن؛ یا از یکی از الگوهای آماده شروع کن.</span>
          </div>
        ) : (
          <div className="project-grid">
            {projects.map((project) => {
              const active = project.id === currentProjectId;
              return (
                <article key={project.id} className={`project-card card ${active ? 'active' : ''}`}>
                  <div className="project-card-head">
                    <span className="project-icon"><FolderOpen size={21} /></span>
                    <div className="project-title">
                      <h3>{project.name}</h3>
                      <span><Clock size={13} /> {formatDate(project.updatedAt)}</span>
                    </div>
                    {active && <span className="badge badge-ok">پروژه فعلی</span>}
                  </div>
                  <div className="project-badges">
                    <span className="badge badge-primary">{GRADE_LABELS[project.grade] ?? GRADE_LABELS['8']}</span>
                    <span className="badge badge-neutral">{project.subject || 'عمومی'}</span>
                  </div>
                  <ul className="project-summary">
                    {projectSummary(project).map((item) => <li key={item}>{item}</li>)}
                  </ul>
                  <div className="project-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenProject(project.id)}><FolderOpen size={15} /> باز کردن</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => exportProject(project)} title="دریافت فایل JSON"><Download size={15} /> خروجی</button>
                    <button type="button" className="icon-btn icon-btn-bordered" onClick={() => { void duplicateProject(project); }} disabled={busy === `copy-${project.id}`} title="ساخت کپی" aria-label="ساخت کپی از پروژه"><Copy size={16} /></button>
                    <button
                      type="button" className="icon-btn icon-btn-bordered danger" title="حذف پروژه" aria-label="حذف پروژه"
                      onClick={() => {
                        if (window.confirm(`پروژه «${project.name}» حذف شود؟ این کار برگشت‌پذیر نیست.`)) onDeleteProject(project.id);
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="projects-section">
        <div className="section-heading-row">
          <h2><Sparkles size={20} /> شروع سریع با الگو</h2>
          <span className="hint-text">الگو یک پروژه کامل می‌سازد و بلافاصله باز می‌شود.</span>
        </div>
        <div className="template-grid">
          {PROJECT_TEMPLATES.map((template) => (
            <article key={template.id} className="template-card card">
              <span className="template-emoji">{template.icon}</span>
              <div className="template-body">
                <h3>{template.name}</h3>
                <p>{template.description}</p>
                <div className="project-badges">
                  <span className="badge badge-neutral">{GRADE_LABELS[template.grade]}</span>
                  <span className="badge badge-neutral">{template.subject}</span>
                </div>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => { void useTemplate(template.id); }} disabled={busy === template.id}>
                  <BookOpen size={15} /> {busy === template.id ? 'در حال ساخت…' : 'ساخت پروژه از این الگو'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <TemplateLibrary onCreateProject={onCreateProject} />

      <section className="card info-banner projects-info">
        <Info size={18} />
        <div>
          <strong>محل ذخیره‌سازی و پشتیبان‌گیری</strong>
          <p>پروژه‌ها در پایگاه داده محلی مرورگر (IndexedDB) روی همین دستگاه ذخیره می‌شوند. پاک کردن داده‌های مرورگر، این پروژه‌ها را هم پاک می‌کند. برای نگه‌داری مطمئن، از دکمه «خروجی» فایل JSON بگیر و آن را در جای امن نگه دار؛ با «ورود فایل JSON» می‌توانی همان پروژه را در دستگاه دیگر باز کنی.</p>
        </div>
      </section>
    </div>
  );
}
