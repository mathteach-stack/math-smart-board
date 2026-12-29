import { useEffect, useId, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { toPersianDigits, normalizeDigits } from '../lib/digits';
import { InfoTip } from './InfoTip';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Range step; typed values may use any decimal inside [min, max]. */
  step?: number;
  onChange: (value: number) => void;
  /** Value restored by the reset button. The button is hidden when not given. */
  resetValue?: number;
  /** Number of decimals shown by default. */
  digits?: number;
  /** Persian digits for the label output (default true). */
  persian?: boolean;
  /** Extra short note shown in a contextual popover. */
  hint?: string;
  /** Compact variant for narrow panels. */
  compact?: boolean;
  /** Allow values outside [min, max] when the mathematical domain requires it. */
  allowOutside?: boolean;
}

function formatValue(value: number, digits: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(digits));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

/**
 * A slider with a direct numeric input: negative, zero and decimal values all work,
 * the range is shown beside the slider, and the value can be reset to a known default.
 */
export function NumberSlider({
  label, value, min, max, step = 0.1, onChange, resetValue, digits = 2, persian = true, hint, compact, allowOutside
}: Props) {
  const id = useId();
  const [text, setText] = useState(() => formatValue(value, digits));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) setText(formatValue(value, digits));
  }, [value, digits, editing]);

  const clamp = (n: number) => {
    if (allowOutside) return n;
    return Math.max(min, Math.min(max, n));
  };

  const commit = (raw: string) => {
    const cleaned = normalizeDigits(raw).replace(/,/g, '').trim();
    if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === '-.') return;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return;
    const next = clamp(parsed);
    if (next !== value) onChange(next);
    setText(formatValue(next, digits));
  };

  const rangeValue = Math.max(min, Math.min(max, value));
  const showReset = resetValue !== undefined && Math.abs(value - resetValue) > 1e-9;
  const fmt = (v: number) => (persian ? toPersianDigits(formatValue(v, digits)) : formatValue(v, digits));

  return (
    <div className={`number-slider ${compact ? 'compact' : ''}`}>
      <div className="number-slider-head">
        <label className="number-slider-label" htmlFor={`${id}-range`}>
          {label}
          {hint && <InfoTip label={`توضیح ${label}`}>{hint}</InfoTip>}
        </label>
        <div className="number-slider-input">
          <input
            type="text" inputMode="decimal" dir="ltr" value={text}
            aria-label={`مقدار عددی ${label}`}
            onFocus={() => setEditing(true)}
            onBlur={() => { setEditing(false); commit(text); }}
            onChange={(e) => { setText(e.target.value); commit(e.target.value); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { commit(text); (e.target as HTMLInputElement).blur(); } }}
          />
          {showReset && (
            <button
              type="button" className="number-slider-reset" onClick={() => { onChange(resetValue!); setText(formatValue(resetValue!, digits)); }}
              title={`بازگشت به مقدار پیش‌فرض (${fmt(resetValue!)})`} aria-label={`بازگشت ${label} به مقدار پیش‌فرض`}
            >
              <RotateCcw size={13} />
            </button>
          )}
        </div>
      </div>
      <div className="number-slider-track">
        <input
          id={`${id}-range`} type="range" min={min} max={max} step={step} value={rangeValue}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
          aria-valuetext={fmt(value)}
        />
      </div>
      <div className="number-slider-limits" aria-hidden="true">
        <span dir="ltr">{fmt(min)}</span>
        <span dir="ltr">{fmt(max)}</span>
      </div>
    </div>
  );
}
