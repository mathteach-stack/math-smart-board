import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, StepBack, StepForward, RotateCcw, Repeat, PlusCircle, Film } from 'lucide-react';
import type { TBItem } from '../../data/textbook';
import { useApp } from '../../context';
import { MathText } from '../../components/MathText';
import { NumberSlider } from '../../components/NumberSlider';
import { InfoTip } from '../../components/InfoTip';
import { toPersianDigits } from '../../lib/digits';
import { SCENE_KIND_LABELS, resolveScene, type AnimVisible } from './scenes';

const ease = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/**
 * Compact interactive scene player for one textbook item with an animation scene.
 * It has its own state, so a lesson workspace keeps the animation state while it is
 * hidden behind the «بازگشت به تدریس» button.
 */
export function SceneStage({ item }: { item: TBItem }) {
  const { persian, addBoardTex } = useApp();
  const sceneKind = item.scene ?? null;
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [speed, setSpeed] = useState(1);
  const [repeat, setRepeat] = useState(false);
  const [vis] = useState<AnimVisible>({ stages: true, labels: true, axes: true });
  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);

  const resolved = useMemo(() => {
    if (!sceneKind) return null;
    return resolveScene(sceneKind, item.title, item.body ?? '', overrides, item.tex);
  }, [sceneKind, item.title, item.body, item.tex, overrides]);

  const sceneKey = `${item.id}:${JSON.stringify(overrides)}`;
  const count = resolved ? Math.max(1, resolved.steps.length) : 1;
  const stepRef = useRef(0);
  const progressRef = useRef(0);
  const speedRef = useRef(speed);
  const repeatRef = useRef(repeat);
  stepRef.current = stepIndex;
  progressRef.current = progress;
  speedRef.current = speed;
  repeatRef.current = repeat;

  useEffect(() => {
    stepRef.current = 0;
    progressRef.current = 0;
    setStepIndex(0);
    setProgress(0);
    setPlaying(false);
  }, [sceneKey]);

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

  if (!resolved || !sceneKind) return null;

  const num = (v: number | string) => toPersianDigits(String(v));
  const pr = resolved.steps.map((_, i) => (i < stepIndex ? 1 : i === stepIndex ? ease(progress) : 0));
  const current = Math.min(stepIndex, count - 1);
  const totalValue = stepIndex + progress;
  const currentStep = resolved.steps[current];

  return (
    <div className="scene-stage">
      <div className="scene-stage-head">
        <div>
          <h3>{resolved.title}</h3>
          <p className="hint-text">{SCENE_KIND_LABELS[sceneKind]}</p>
        </div>
        <InfoTip label="راهنمای انیمیشن">
          با دکمهٔ پخش، انیمیشن را قدم‌به‌قدم ببین. با نوار زمان یا دکمه‌های مرحله قبل و بعد به هر مرحله برو.
          پارامترها را عوض کن تا اثر آن‌ها را روی شکل ببینی.
        </InfoTip>
      </div>

      <div className="scene-stage-canvas">
        {resolved.render(pr, vis, overrides, persian)}
      </div>

      <div className="scene-stage-now" role="status">
        <strong>مرحلهٔ {num(current + 1)} از {num(count)}:</strong> {currentStep?.title}
        {currentStep?.note && <small>{currentStep.note}</small>}
      </div>

      <div className="scene-stage-timeline">
        <input
          type="range" min={0} max={count} step={0.001} value={totalValue}
          onChange={(e) => scrub(Number(e.target.value))} aria-label="زمان انیمیشن"
        />
      </div>

      <div className="scene-stage-controls">
        <button type="button" className="icon-btn icon-btn-bordered" onClick={() => jump(0, 'start')} title="بازنشانی" aria-label="بازنشانی انیمیشن"><RotateCcw size={18} /></button>
        <button type="button" className="icon-btn icon-btn-bordered" onClick={() => (stepIndex > 0 ? jump(stepIndex - 1, 'end') : jump(0, 'start'))} title="مرحله قبل" aria-label="مرحله قبل" disabled={stepIndex === 0 && progress === 0}><StepBack size={19} /></button>
        <button type="button" className="anim-play-btn" onClick={togglePlay} title={playing ? 'توقف' : 'پخش'} aria-label={playing ? 'توقف انیمیشن' : 'پخش انیمیشن'}>
          {playing ? <Pause size={23} /> : <Play size={23} />}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => jump(stepIndex + 1, 'end')} title="مرحله بعد" aria-label="مرحله بعد" disabled={stepIndex >= count - 1 && progress >= 1}><StepForward size={19} /> مرحله بعد</button>
        <button type="button" className={`icon-btn icon-btn-bordered ${repeat ? 'active' : ''}`} onClick={() => setRepeat((v) => !v)} title="تکرار خودکار" aria-label="تکرار خودکار انیمیشن" aria-pressed={repeat}><Repeat size={18} /></button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => jump(0, 'start')} title="پخش دوباره از ابتدا" aria-label="پخش دوباره"><Film size={16} /> دوباره</button>
      </div>

      <div className="scene-stage-params">
        <NumberSlider
          label="سرعت پخش" value={speed} min={0.25} max={2} step={0.25} digits={2} resetValue={1}
          onChange={setSpeed} compact
        />
        {resolved.params.map((p) => {
          const value = overrides[p.key] ?? resolved.defaults[p.key] ?? p.min;
          return (
            <NumberSlider
              key={p.key} label={p.label} value={value} min={p.min} max={p.max} step={p.step}
              digits={Math.max(0, Math.min(3, Math.ceil(-Math.log10(p.step || 1))))}
              resetValue={resolved.defaults[p.key] ?? value}
              onChange={(v) => setOverrides((prev) => ({ ...prev, [p.key]: v }))} compact
            />
          );
        })}
        {Object.keys(overrides).length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOverrides({})}>
            <RotateCcw size={14} /> مقدارهای پیش‌فرض صحنه
          </button>
        )}
      </div>

      <div className="cscene-formula">
        <MathText tex={resolved.formulaTex} block />
        <button type="button" className="btn btn-soft btn-sm" onClick={() => addBoardTex(resolved.formulaTex, 'فرمول صحنه')}>
          <PlusCircle size={15} /> افزودن فرمول به تخته
        </button>
      </div>
    </div>
  );
}
