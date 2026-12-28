import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Play, Trash2, Download, Upload, Save, Info, BookOpen } from 'lucide-react';
import { useApp } from '../../context';
import type { AnimationTemplateId } from '../../types';
import { uid } from '../../lib/defaults';
import { solveEquation } from '../../lib/algebra';

interface AnimPreset {
  id: string;
  name: string;
  description: string;
  templateId: AnimationTemplateId;
  speed: number;
  repeat: boolean;
  equation?: string;
  builtin?: boolean;
  createdAt: number;
}

const STORAGE_KEY = 'riazi.animation.presets.v1';

const TEMPLATE_LABELS: Record<AnimationTemplateId, string> = {
  equation: 'حل معادله', squareIdentity: 'اتحاد مربع', factoring: 'تجزیه با کاشی‌های جبری',
  reflect: 'تقارن', rotate: 'دوران', translate: 'انتقال'
};

const BUILTIN_PRESETS: AnimPreset[] = [
  { id: 'pre_equation', name: 'حل معادله ۲x + ۳ = ۱۱', description: 'نمایش مرحله‌به‌مرحله حل معادله خطی با موازنه دو طرف.', templateId: 'equation', speed: 1, repeat: false, equation: '2x + 3 = 11', builtin: true, createdAt: 0 },
  { id: 'pre_identity', name: 'اتحاد مربع کامل', description: 'چرا (a+b)² برابر a² + 2ab + b² می‌شود؟ نمایش مساحتی مرحله‌به‌مرحله.', templateId: 'squareIdentity', speed: 1, repeat: false, builtin: true, createdAt: 0 },
  { id: 'pre_factor', name: 'تجزیه با کاشی‌های جبری', description: 'ساختن مستطیل از کاشی‌ها برای تجزیه عبارت درجه دوم.', templateId: 'factoring', speed: 1, repeat: false, builtin: true, createdAt: 0 },
  { id: 'pre_reflect', name: 'تقارن محوری', description: 'قرینه شدن شکل نسبت به محور تقارن با حفظ طول‌ها و زاویه‌ها.', templateId: 'reflect', speed: 1, repeat: false, builtin: true, createdAt: 0 },
  { id: 'pre_rotate', name: 'دوران حول مرکز', description: 'چرخش شکل حول یک نقطه؛ هر نقطه روی کمان دایره‌ای حرکت می‌کند.', templateId: 'rotate', speed: 1, repeat: false, builtin: true, createdAt: 0 },
  { id: 'pre_translate', name: 'انتقال با بردار', description: 'جابه‌جایی شکل در راستای یک بردار؛ شکل و اندازه تغییر نمی‌کند.', templateId: 'translate', speed: 1, repeat: false, builtin: true, createdAt: 0 }
];

function loadPresets(): AnimPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p): p is AnimPreset => Boolean(p && typeof p.id === 'string' && typeof p.name === 'string' && p.templateId in TEMPLATE_LABELS));
  } catch {
    return [];
  }
}

function persist(list: AnimPreset[]): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* best effort */ }
}

/** Ready-to-use animation presets plus a form for teacher-made presets (no programming needed). */
export function AnimationPresets() {
  const { state, update, notify } = useApp();
  const anim = state.animation;
  const animRef = useRef(anim);
  animRef.current = anim;
  const [userPresets, setUserPresets] = useState<AnimPreset[]>(() => loadPresets());
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [templateId, setTemplateId] = useState<AnimationTemplateId>('equation');
  const [equation, setEquation] = useState('2(x + 3) = 14');
  const [speed, setSpeed] = useState(1);
  const [repeat, setRepeat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { persist(userPresets); }, [userPresets]);

  const all = useMemo(() => [...BUILTIN_PRESETS, ...userPresets], [userPresets]);

  const applyPreset = (preset: AnimPreset) => {
    let custom = null;
    if (preset.templateId === 'equation') {
      const eq = (preset.equation ?? '').trim() || '2x + 3 = 11';
      try {
        custom = solveEquation(eq);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'حل معادله این پیش‌تنظیم ممکن نشد.', 'error');
        return;
      }
    }
    update({
      animation: {
        ...animRef.current, templateId: preset.templateId, speed: preset.speed, repeat: preset.repeat,
        custom, autoplayToken: Date.now()
      }
    });
    notify(`پیش‌تنظیم «${preset.name}» از ابتدا پخش شد.`, 'success');
  };

  const createPreset = () => {
    const clean = name.trim();
    if (!clean) { setError('یک نام برای پیش‌تنظیم بنویس.'); return; }
    if (templateId === 'equation') {
      try { solveEquation(equation); } catch (err) { setError(err instanceof Error ? err.message : 'معادله معتبر نیست.'); return; }
    }
    const preset: AnimPreset = {
      id: uid('pre'), name: clean, description: description.trim(), templateId,
      speed, repeat, equation: templateId === 'equation' ? equation.trim() : undefined, createdAt: Date.now()
    };
    setUserPresets((prev) => [preset, ...prev]);
    setName(''); setDescription(''); setError(null);
    notify(`پیش‌تنظیم «${clean}» ذخیره شد.`, 'success');
  };

  const removePreset = (id: string) => {
    setUserPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const exportPresets = () => {
    try {
      const blob = new Blob([JSON.stringify({ format: 'riazi-smart-board-animations', version: 1, presets: userPresets }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = 'riazi-animation-presets.json';
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify(userPresets.length ? 'فایل پیش‌تنظیم‌ها ذخیره شد.' : 'هنوز پیش‌تنظیم ساخته معلم نداری؛ فایل خالی ذخیره شد.', 'info');
    } catch {
      notify('ساخت فایل خروجی ممکن نشد.', 'error');
    }
  };

  const importPresets = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { presets?: unknown[] };
      const list = Array.isArray(parsed?.presets) ? parsed.presets : [];
      const added: AnimPreset[] = [];
      for (const item of list) {
        const p = item as Partial<AnimPreset>;
        if (!p || typeof p.name !== 'string' || !(p.templateId && p.templateId in TEMPLATE_LABELS)) continue;
        if (p.templateId === 'equation' && typeof p.equation === 'string') {
          try { solveEquation(p.equation); } catch { continue; }
        }
        added.push({
          id: uid('pre'), name: p.name.trim() || 'پیش‌تنظیم واردشده',
          description: typeof p.description === 'string' ? p.description : '',
          templateId: p.templateId as AnimationTemplateId,
          speed: typeof p.speed === 'number' && p.speed >= 0.5 && p.speed <= 2 ? p.speed : 1,
          repeat: p.repeat === true, equation: typeof p.equation === 'string' ? p.equation : undefined, createdAt: Date.now()
        });
      }
      if (!added.length) throw new Error('در این فایل پیش‌تنظیم معتبری پیدا نشد.');
      setUserPresets((prev) => [...added, ...prev]);
      notify(`${added.length.toLocaleString('fa-IR')} پیش‌تنظیم وارد شد.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خواندن فایل پیش‌تنظیم‌ها ممکن نشد.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section className="card anim-presets-card">
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { void importPresets(e.target.files?.[0]); }} />
      <div className="card-title-row">
        <h2><Sparkles size={19} /> کتابخانه پیش‌تنظیم‌های انیمیشن</h2>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportPresets}><Download size={15} /> خروجی پیش‌تنظیم‌ها</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}><Upload size={15} /> ورود فایل</button>
        </div>
      </div>
      <p className="hint-text">هر پیش‌تنظیم شامل مفهوم، انیمیشن، سرعت و توضیح فارسی است. با دکمه «پخش» همان انیمیشن از ابتدا و به‌صورت متحرک اجرا می‌شود؛ برای نمایش کلاسی می‌توانی بعد از پخش، حالت تمام‌صفحه را روشن کنی.</p>

      <div className="preset-grid">
        {all.map((preset) => (
          <article key={preset.id} className={`anim-preset-card ${anim.templateId === preset.templateId ? 'active' : ''}`}>
            <div className="anim-preset-head">
              <strong>{preset.name}</strong>
              <span className={`badge ${preset.builtin ? 'badge-neutral' : 'badge-ok'}`}>{preset.builtin ? 'پیش‌فرض' : 'ساخته معلم'}</span>
            </div>
            <p>{preset.description || 'بدون توضیح'}</p>
            <div className="anim-preset-meta">
              <span className="badge badge-primary">{TEMPLATE_LABELS[preset.templateId]}</span>
              <span className="badge badge-neutral">سرعت {preset.speed.toLocaleString('fa-IR')}×</span>
              {preset.equation && <span className="badge badge-warm" dir="ltr">{preset.equation}</span>}
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => applyPreset(preset)}><Play size={15} /> پخش</button>
              {!preset.builtin && (
                <button type="button" className="icon-btn icon-btn-bordered danger icon-btn-sm" onClick={() => removePreset(preset.id)} title="حذف پیش‌تنظیم" aria-label={`حذف پیش‌تنظیم ${preset.name}`}><Trash2 size={15} /></button>
              )}
            </div>
          </article>
        ))}
      </div>

      <div className="anim-preset-form">
        <h3><Save size={17} /> ساخت پیش‌تنظیم جدید از کار فعلی</h3>
        <div className="anim-preset-fields">
          <label className="field-label"><span>نام پیش‌تنظیم</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: حل معادله ۲(x+۳)=۱۴" />
          </label>
          <label className="field-label"><span>مفهوم / انیمیشن</span>
            <select className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value as AnimationTemplateId)}>
              {(Object.keys(TEMPLATE_LABELS) as AnimationTemplateId[]).map((id) => <option key={id} value={id}>{TEMPLATE_LABELS[id]}</option>)}
            </select>
          </label>
          {templateId === 'equation' && (
            <label className="field-label"><span>معادله (برای انیمیشن حل معادله)</span>
              <input className={`input math-input ${error ? 'invalid' : ''}`} dir="ltr" value={equation} onChange={(e) => { setEquation(e.target.value); setError(null); }} placeholder="2(x + 3) = 14" />
            </label>
          )}
          <label className="field-label"><span>توضیح فارسی برای کلاس</span>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="در این انیمیشن چه چیزی را نشان می‌دهیم؟" />
          </label>
          <div className="anim-preset-inline">
            <label className="field-label"><span>سرعت: {speed.toLocaleString('fa-IR')}×</span>
              <input type="range" min={0.5} max={2} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
            </label>
            <label className="check-chip"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> تکرار خودکار</label>
          </div>
        </div>
        {error && <p className="error-text">{error}</p>}
        <div className="inline-actions">
          <button type="button" className="btn btn-primary" onClick={createPreset}><Save size={16} /> ذخیره پیش‌تنظیم</button>
          <span className="hint-text"><Info size={14} /> پیش‌تنظیم‌ها روی همین دستگاه ذخیره می‌شوند و با خروجی JSON قابل انتقال‌اند.</span>
        </div>
      </div>
      <div className="info-banner compact"><BookOpen size={16} /><span>برای تدریس در کلاس، بعد از «پخش» دکمه تمام‌صفحه بالای برنامه را بزن تا انیمیشن بزرگ و بدون منوها نمایش داده شود.</span></div>
    </section>
  );
}
