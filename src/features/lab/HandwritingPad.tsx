import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eraser, Redo2, Sparkles, Info, Check, PenLine, Undo2 } from 'lucide-react';
import { useApp } from '../../context';
import { Modal } from '../../components/AppModals';
import { MathText } from '../../components/MathText';
import { recognizeStrokes, numeralsToPersian, type Stroke } from '../../lib/handwriting';

interface HandwritingPadProps {
  onClose: () => void;
  onInsert: (expr: string, label?: string) => void;
}

const VB_W = 640;
const VB_H = 250;

const SUPPORTED = '0 1 2 3 4 5 6 7 8 9  +  −  x  ^  /  (  )  =  .  √';

function StrokeSvg({ stroke, color }: { stroke: Stroke[]; color: string }) {
  if (!stroke.length) return null;
  if (stroke.length === 1) {
    const p = stroke[0];
    return <circle cx={p.x} cy={p.y} r={2.6} fill={color} />;
  }
  return <polyline points={stroke.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />;
}

/**
 * Offline handwriting pad. The teacher writes math with a finger, stylus or mouse;
 * the built-in template recognizer proposes text that can be corrected before inserting.
 */
export function HandwritingPad({ onClose, onInsert }: HandwritingPadProps) {
  const { notify, persian } = useApp();
  const svgRef = useRef<SVGSVGElement>(null);
  const activeRef = useRef<Stroke[] | null>(null);
  const [strokes, setStrokes] = useState<Stroke[][]>([]);
  const [live, setLive] = useState<Stroke[] | null>(null);
  const [output, setOutput] = useState('');
  const [recognized, setRecognized] = useState(false);
  const [persianDigits, setPersianDigits] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toPoint = (clientX: number, clientY: number): Stroke => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(VB_W, ((clientX - rect.left) / rect.width) * VB_W)),
      y: Math.max(0, Math.min(VB_H, ((clientY - rect.top) / rect.height) * VB_H))
    };
  };

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* optional */ }
    const p = toPoint(e.clientX, e.clientY);
    activeRef.current = [p];
    setLive([p]);
  };

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!activeRef.current) return;
    const p = toPoint(e.clientX, e.clientY);
    const arr = activeRef.current;
    const last = arr[arr.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 1.6) {
      activeRef.current = [...arr, p];
      setLive(activeRef.current);
    }
  };

  const finish = () => {
    if (!activeRef.current) return;
    const done = activeRef.current;
    activeRef.current = null;
    setLive(null);
    if (done.length < 2) return;
    setStrokes((prev) => [...prev, done]);
    setRecognized(false);
    setError(null);
  };

  const recognize = () => {
    const all = live && live.length > 1 ? [...strokes, live] : strokes;
    if (!all.length) { setError('اول با انگشت، قلم یا ماوس روی کادر بنویس.'); return; }
    const result = recognizeStrokes(all);
    if (!result.text) { setError('نمادی تشخیص داده نشد. دوباره و واضح‌تر بنویس.'); return; }
    const clean = result.text.replace(/\?/g, '');
    setOutput(persianDigits ? numeralsToPersian(clean) : clean);
    setRecognized(true);
    setError(null);
    const low = result.symbols.some((s) => s.label === '?' || s.confidence < 0.45);
    if (clean !== result.text) notify('بعضی نمادها با اطمینان کم تشخیص داده شدند؛ خروجی را در کادر ویرایش کن.', 'info');
    else if (low) notify('تشخیص کامل نیست؛ لطفاً خروجی را بررسی و در صورت نیاز ویرایش کن.', 'info');
  };

  const clearAll = () => {
    setStrokes([]);
    setLive(null);
    setOutput('');
    setRecognized(false);
    setError(null);
  };

  const undoStroke = () => {
    setStrokes((prev) => prev.slice(0, -1));
    setRecognized(false);
  };

  const insert = () => {
    const value = output.trim();
    if (!value) { notify('ابتدا دست‌نوشته را تشخیص بده یا عبارت را در کادر بنویس.', 'info'); return; }
    // The board validates the expression with the same math engine; invalid input gets an error toast.
    onInsert(value, 'دست‌نویس');
    onClose();
  };

  return (
    <Modal title="دست‌نویسی ریاضی (آفلاین)" onClose={onClose} wide>
      <div className="hw-layout">
        <div className="hw-main">
          <div className="hw-canvas-wrap">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              className="hw-svg"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={finish}
              onPointerCancel={finish}
              onPointerLeave={(e) => { if (e.buttons === 0) finish(); }}
              role="application"
              aria-label="کادر دست‌نویسی ریاضی"
            >
              <defs>
                <pattern id="hw-dots" width="32" height="32" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1.4" fill="#cbd5e1" />
                </pattern>
              </defs>
              <rect x="0" y="0" width={VB_W} height={VB_H} fill="#ffffff" />
              <rect x="0" y="0" width={VB_W} height={VB_H} fill="url(#hw-dots)" />
              <line x1="20" y1={VB_H / 2} x2={VB_W - 20} y2={VB_H / 2} stroke="#e2e8f0" strokeDasharray="6 8" />
              {strokes.map((s, i) => <StrokeSvg key={i} stroke={s} color="#1e293b" />)}
              {live && <StrokeSvg stroke={live} color="#4338ca" />}
              {!strokes.length && !live && (
                <text x={VB_W / 2} y={VB_H / 2 - 6} textAnchor="middle" className="hw-placeholder">
                  اینجا بنویس؛ مثلاً 2 + 3 یا x ^ 2
                </text>
              )}
            </svg>
          </div>
          <p className="hint-text">
            با انگشت، قلم دیجیتال یا ماوس بنویس. نمادها را از چپ به راست و با فاصله بنویس. نمادهای پشتیبانی‌شده: <span dir="ltr" className="hw-supported">{SUPPORTED}</span>
          </p>

          <div className="hw-actions">
            <button type="button" className="btn btn-primary" onClick={recognize}><Sparkles size={17} /> تشخیص دست‌نوشته</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={undoStroke} disabled={!strokes.length}><Undo2 size={15} /> حذف آخرین خط</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll}><Eraser size={15} /> پاک کردن همه</button>
            {recognized && <button type="button" className="btn btn-ghost btn-sm" onClick={recognize}><Redo2 size={15} /> تلاش دوباره</button>}
          </div>

          <div className="hw-output">
            <label className="input-label" htmlFor="hw-output-input">خروجی تشخیص (قابل ویرایش)</label>
            <div className="hw-output-row">
              <input
                id="hw-output-input"
                className="input math-input"
                dir="ltr"
                value={output}
                onChange={(e) => setOutput(e.target.value)}
                placeholder="2+3"
                aria-label="عبارت تشخیص‌داده‌شده"
              />
              <button type="button" className="btn btn-primary" onClick={insert}><Check size={17} /> درج در تخته</button>
            </div>
            <label className="check-chip hw-persian-toggle">
              <input type="checkbox" checked={persianDigits} onChange={(e) => { setPersianDigits(e.target.checked); if (recognized) setOutput(e.target.checked ? numeralsToPersian(output.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))) : output.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))); }} />
              ارقام خروجی فارسی باشد (۰۱۲۳)
            </label>
            {output.trim() && (
              <div className="formula-mini-preview hw-preview">
                <MathText expr={output.trim()} block />
              </div>
            )}
            {error && <p className="error-text">{error}</p>}
          </div>
        </div>

        <aside className="hw-side">
          <div className="info-banner compact"><Info size={17} /><span>تشخیص دست‌نوشته در این نسخه <strong>آفلاین و آزمایشی</strong> است و برای ارقام انگلیسی و نمادهای سادهٔ ریاضی طراحی شده است. ارقام فارسی و عبارت‌های پیچیده ممکن است درست تشخیص داده نشوند؛ خروجی را همیشه می‌توانی ویرایش کنی.</span></div>
          <ul className="tips-list">
            <li>هر نماد را یک‌بار و پیوسته بنویس؛ برای مثال دایره «۰» را در یک حرکت بکش.</li>
            <li>علامت «=» را با دو خط افقی روی هم و «+» را با یک خط افقی و یک خط عمودی بنویس.</li>
            <li>«x» را با یک یا دو خط مورب بنویس.</li>
            <li>اگر نتیجه درست نبود، «تلاش دوباره» را بزن یا عبارت را در کادر خروجی اصلاح کن.</li>
            <li>پس از «درج در تخته»، عبارت به‌صورت فرمول ریاضی روی تخته قرار می‌گیرد.</li>
          </ul>
          {persian && <p className="hint-text"><PenLine size={14} /> ارقام نمایش داده‌شده در فرمول‌ها از تنظیم «ارقام فارسی» پیروی می‌کنند.</p>}
        </aside>
      </div>
    </Modal>
  );
}

