import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play, Pause, StepBack, StepForward, RotateCcw, Repeat, Eye, Gauge, Film,
  SlidersHorizontal, Info, PlusCircle, Clapperboard
} from 'lucide-react';
import { useApp } from '../../context';
import { MathText } from '../../components/MathText';
import { InfoTip } from '../../components/InfoTip';
import { toPersianDigits } from '../../lib/digits';
import { BOOKS_BY_ID, SCENE_ITEMS, getItem } from '../../data/textbook';
import { SCENE_KIND_LABELS, resolveScene, type AnimVisible } from './scenes';

const ease = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

interface Props {
  /** Item requested by another tab (e.g. «باز کردن انیمیشن» in the textbook library). */
  openId: string | null;
  onConsumed: () => void;
}

export function ConceptAnimationLab({ openId, onConsumed }: Props) {
  const { persian, addBoardTex, notify } = useApp();
  const fa = persian;

  const [bookFilter, setBookFilter] = useState<string>('all');
  const [itemId, setItemId] = useState<string>(() => {
    const requested = getItem(openId);
    return requested?.scene ? requested.id : SCENE_ITEMS[0]?.id ?? '';
  });

  // Another tab asked for a specific animation.
  useEffect(() => {
    if (!openId) return;
    const target = getItem(openId);
    if (target?.scene) setItemId(target.id);
    onConsumed();
  }, [openId, onConsumed]);

  const item = getItem(itemId) ?? SCENE_ITEMS[0];
  const sceneKind = item?.scene ?? null;

  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [speed, setSpeed] = useState(1);
  const [repeat, setRepeat] = useState(false);
  const [vis, setVis] = useState<AnimVisible>({ stages: true, labels: true, axes: true });

  const itemKey = item ? item.id : '';
  useEffect(() => { setOverrides({}); }, [itemKey]);

  const resolved = useMemo(() => {
    if (!item || !sceneKind) return null;
    return resolveScene(sceneKind, item.title, item.body ?? '', overrides, item.tex);
  }, [item, sceneKind, overrides]);

  const sceneKey = `${itemKey}:${JSON.stringify(overrides)}`;
  const count = resolved ? Math.max(1, resolved.steps.length) : 1;

  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stepRef = useRef(0);
  const progressRef = useRef(0);
  const speedRef = useRef(speed);
  const repeatRef = useRef(repeat);
  stepRef.current = stepIndex;
  progressRef.current = progress;
  speedRef.current = speed;
  repeatRef.current = repeat;

  // Reset playback when the animation or its parameters change.
  useEffect(() => {
    stepRef.current = 0;
    progressRef.current = 0;
    setStepIndex(0);
    setProgress(0);
    setPlaying(false);
  }, [sceneKey]);

  // RequestAnimationFrame player: progresses inside a step, then moves to the next step.
  useEffect(() => {
    if (!playing || !resolved) return;
    const duration = resolved.duration;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(90, now - last);
      last = now;
      let p = progressRef.current + dt / (duration / Math.max(0.1, speedRef.current));
      let s = stepRef.current;
      if (p >= 1) {
        if (s < count - 1) { s += 1; p = 0; }
        else if (repeatRef.current) { s = 0; p = 0; }
        else {
          stepRef.current = s; progressRef.current = 1;
          setStepIndex(s); setProgress(1); setPlaying(false);
          return;
        }
      }
      stepRef.current = s; progressRef.current = p;
      setStepIndex(s); setProgress(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, count, sceneKey, resolved]);

  const jump = (step: number, at: 'start' | 'end') => {
    const safeStep = Math.max(0, Math.min(count - 1, step));
    const value = at === 'end' ? 1 : 0;
    stepRef.current = safeStep;
    progressRef.current = value;
    setPlaying(false);
    setStepIndex(safeStep);
    setProgress(value);
  };

  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    if (stepIndex >= count - 1 && progress >= 0.999) jump(0, 'start');
    setPlaying(true);
  };

  const scrub = (value: number) => {
    const clamped = Math.max(0, Math.min(count, value));
    const s = clamped >= count ? count - 1 : Math.min(count - 1, Math.floor(clamped));
    const p = clamped >= count ? 1 : clamped - Math.floor(clamped);
    stepRef.current = s; progressRef.current = p;
    setPlaying(false); setStepIndex(s); setProgress(p);
  };

  const setParam = (key: string, value: number) => setOverrides((prev) => ({ ...prev, [key]: value }));

  if (!item || !resolved || !sceneKind) {
    return (
      <div className="tab-panel">
        <div className="info-banner"><Info size={18} /><span>هنوز انیمیشنی در کتابخانهٔ درسی ثبت نشده است.</span></div>
      </div>
    );
  }

  const pr = resolved.steps.map((_, i) => (i < stepIndex ? 1 : i === stepIndex ? ease(progress) : 0));
  const current = Math.min(stepIndex, count - 1);
  const isStart = stepIndex === 0 && progress < 0.02 && !playing;
  const totalValue = stepIndex + progress;
  const num = (v: number | string) => toPersianDigits(String(v));
  const book = BOOKS_BY_ID[item.book];
  const choices = SCENE_ITEMS.filter((i) => bookFilter === 'all' || i.book === bookFilter);

  return (
    <div className="tab-panel anim-tab">
      <div className="page-heading">
        <div>
          <h1>انیمیشن مفهومی کتاب‌های درسی</h1>
          <p>مفهوم‌های کتاب‌های ریاضی هفتم، هشتم و نهم را قدم‌به‌قدم و متحرک ببین؛ پارامترها را عوض کن، سرعت را تنظیم کن و هر مرحله را دوباره پخش کن.</p>
        </div>
        <div className="heading-stats">
          <span><Film size={16} /> {num(SCENE_ITEMS.length)} انیمیشن مفهومی</span>
          <span><Gauge size={16} /> {num(new Set(SCENE_ITEMS.map((i) => i.scene)).size)} نوع صحنهٔ متحرک</span>
        </div>
      </div>

      <div className="cscene-layout">
        <section className="card anim-stage-card cscene-stage">
          <div className="anim-stage-head">
            <div>
              <h2>{resolved.title}</h2>
              <p>{resolved.subtitle}</p>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-sm btn-soft" onClick={() => addBoardTex(resolved.formulaTex, 'فرمول')} title="افزودن فرمول این صحنه به تخته">
                <PlusCircle size={15} /> افزودن فرمول به تخته
              </button>
            </div>
          </div>

          <div className="anim-viewport">
            {vis.stages && (
              <div className="anim-stage-badge">
                <span className="anim-live-dot" /> مرحله {num(current + 1)} از {num(count)}
              </div>
            )}
            {resolved.render(pr, vis, overrides, fa)}
            {isStart && (
              <button type="button" className="anim-start-overlay" onClick={togglePlay} aria-label="پخش انیمیشن">
                <span className="anim-start-play"><Play size={28} /></span>
                <span>برای شروع انیمیشن کلیک کن</span>
              </button>
            )}
          </div>

          <div className="anim-timeline">
            <input
              type="range" min={0} max={count} step={0.001} value={totalValue}
              onChange={(e) => scrub(Number(e.target.value))}
              aria-label="زمان انیمیشن"
            />
            <div className="anim-timeline-marks">
              {resolved.steps.map((s, i) => (
                <button
                  key={i} type="button"
                  className={`anim-mark ${i < stepIndex ? 'done' : ''} ${i === stepIndex ? 'current' : ''}`}
                  style={{ right: `${(i / Math.max(1, count - 1)) * 100}%` }}
                  onClick={() => jump(i, 'start')}
                  title={`${num(i + 1)}. ${s.title}`}
                  aria-label={`رفتن به مرحله ${i + 1}: ${s.title}`}
                />
              ))}
            </div>
          </div>

          <div className="anim-controls">
            <button type="button" className="icon-btn icon-btn-bordered" onClick={() => jump(0, 'start')} title="بازنشانی انیمیشن" aria-label="بازنشانی انیمیشن"><RotateCcw size={19} /></button>
            <button type="button" className="icon-btn icon-btn-bordered" onClick={() => (stepIndex > 0 ? jump(stepIndex - 1, 'end') : jump(0, 'start'))} title="مرحله قبل" aria-label="مرحله قبل" disabled={stepIndex === 0 && progress === 0}><StepBack size={20} /></button>
            <button type="button" className="anim-play-btn" onClick={togglePlay} title={playing ? 'توقف' : 'پخش'} aria-label={playing ? 'توقف انیمیشن' : 'پخش انیمیشن'}>
              {playing ? <Pause size={26} /> : <Play size={26} />}
            </button>
            <button type="button" className="icon-btn icon-btn-bordered" onClick={() => jump(stepIndex + 1, 'end')} title="مرحله بعد" aria-label="مرحله بعد" disabled={stepIndex >= count - 1 && progress >= 1}><StepForward size={20} /></button>
            <button type="button" className={`icon-btn icon-btn-bordered ${repeat ? 'active' : ''}`} onClick={() => setRepeat((v) => !v)} title="تکرار خودکار انیمیشن" aria-label="تکرار خودکار انیمیشن" aria-pressed={repeat}><Repeat size={19} /></button>
            <span className="anim-speed-readout" title="سرعت پخش">سرعت {num(speed.toFixed(2))}×</span>
          </div>

          <div className="cscene-formula">
            <div><MathText tex={resolved.formulaTex} block /></div>
            <span className="tb-item-id" dir="rtl">
              {book?.shortTitle} • صفحهٔ چاپی {num(item.printedPage ?? '—')} • صفحهٔ PDF {num(item.pdfPage ?? '—')} • کد {item.id}
            </span>
          </div>
        </section>

        <aside className="anim-side">
          <section className="card">
            <div className="card-title-row"><h2><Clapperboard size={18} /> انتخاب انیمیشن</h2><span className="badge badge-neutral">{num(choices.length)} مورد</span></div>
            <label className="field-label">
              <span>کتاب</span>
              <select value={bookFilter} onChange={(e) => setBookFilter(e.target.value)}>
                <option value="all">همهٔ کتاب‌ها</option>
                {Object.values(BOOKS_BY_ID).map((b) => <option key={b.id} value={b.id}>{b.shortTitle}</option>)}
              </select>
            </label>
            <div className="cscene-pickers" role="listbox" aria-label="انیمیشن‌های مفهومی">
              {choices.map((i) => (
                <button
                  key={i.id} type="button" role="option" aria-selected={i.id === item.id}
                  className={`cscene-pick ${i.id === item.id ? 'active' : ''}`}
                  onClick={() => setItemId(i.id)}
                >
                  <span>{i.title}</span>
                  <small>{i.book} • {SCENE_KIND_LABELS[i.scene ?? ''] ?? i.topic}</small>
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-title-row">            <h2>
              <SlidersHorizontal size={18} /> تنظیمات پخش و پارامترها
              <InfoTip label="دربارهٔ این انیمیشن">
                این انیمیشن‌ها بازسازی تألیفی برای آموزش مفهوم‌اند و از کتاب درسی صفحهٔ {num(item.printedPage ?? '—')} الهام گرفته‌اند. برای دیدن شکل اصلی، به کتاب درسی مراجعه کن و با «صفحهٔ کتاب روی تخته» عین همان صفحه را روی تخته بگذار.
              </InfoTip>
            </h2></div>
            <label className="field-label">
              <span>سرعت انیمیشن: {num(speed.toFixed(2))}×</span>
              <input type="range" min={0.5} max={2} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
            </label>
            <div className="speed-presets">
              {[0.5, 1, 1.5, 2].map((s) => (
                <button key={s} type="button" className={`example-chip ${speed === s ? 'active' : ''}`} onClick={() => setSpeed(s)} dir="ltr">{s}×</button>
              ))}
            </div>
            <label className="switch-row compact">
              <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
              <span><strong>تکرار خودکار</strong><small>پس از مرحله آخر، انیمیشن از ابتدا پخش می‌شود.</small></span>
            </label>
            <div className="visibility-toggles">
              <span className="side-label"><Eye size={15} /> نمایش اجزا</span>
              <label className="check-chip"><input type="checkbox" checked={vis.stages} onChange={(e) => setVis({ ...vis, stages: e.target.checked })} /> برچسب مرحله</label>
              <label className="check-chip"><input type="checkbox" checked={vis.labels} onChange={(e) => setVis({ ...vis, labels: e.target.checked })} /> نام و اندازه‌ها</label>
              <label className="check-chip"><input type="checkbox" checked={vis.axes} onChange={(e) => setVis({ ...vis, axes: e.target.checked })} /> محورها و شبکه</label>
            </div>

            {resolved.params.length > 0 && (
              <div className="tb-params">
                <span className="side-label">پارامترهای صحنه</span>
                {resolved.params.map((p) => {
                  const value = overrides[p.key] ?? resolved.defaults[p.key] ?? p.min;
                  return (
                    <label key={p.key} className="field-label">
                      <span>{p.label}: <strong dir="ltr">{num(value)}</strong></span>
                      <input
                        type="range" min={p.min} max={p.max} step={p.step} value={value}
                        onChange={(e) => setParam(p.key, Number(e.target.value))}
                        aria-label={p.label}
                      />
                    </label>
                  );
                })}
                {Object.keys(overrides).length > 0 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOverrides({})}>
                    <RotateCcw size={14} /> مقدارهای پیش‌فرض
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-title-row"><h2><Film size={18} /> مراحل انیمیشن</h2><span className="badge badge-neutral">{num(count)} مرحله</span></div>
            <ol className="anim-step-list">
              {resolved.steps.map((s, i) => (
                <li key={i}>
                  <button type="button" className={`anim-step-item ${i === current ? 'active' : ''} ${i < current ? 'done' : ''}`} onClick={() => jump(i, 'start')}>
                    <span className="anim-step-number">{num(i + 1)}</span>
                    <span className="anim-step-text"><strong>{s.title}</strong><small>{s.note}</small></span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
