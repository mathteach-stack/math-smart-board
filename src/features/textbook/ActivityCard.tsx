import { useMemo } from 'react';
import { CheckCircle2, Lightbulb, PlusCircle, RotateCcw } from 'lucide-react';
import type { TBItem } from '../../data/textbook';
import { toPersianDigits } from '../../lib/digits';
import { useApp } from '../../context';

/**
 * Card for a book activity (type === 'activity'): goal, materials, checkable steps and
 * the expected result. Checked steps are saved in the session state, so they survive
 * opening the workspace, switching items, autosave and saving a project.
 */
export function ActivityCard({ item }: { item: TBItem }) {
  const { state, update, addBoardNote } = useApp();
  const steps = item.solution ?? [];
  const done = useMemo(() => new Set(state.textbook.activityProgress[item.id] ?? []), [state.textbook.activityProgress, item.id]);
  const allDone = steps.length > 0 && done.size === steps.length;

  const save = (next: Set<number>) => {
    const list = [...next].filter((n) => n >= 0 && n < steps.length).sort((a, b) => a - b);
    update({
      textbook: {
        ...state.textbook,
        activityProgress: { ...state.textbook.activityProgress, [item.id]: list }
      }
    });
  };

  const toggle = (index: number) => {
    const next = new Set(done);
    if (next.has(index)) next.delete(index); else next.add(index);
    save(next);
  };

  const reset = () => save(new Set());

  const addToBoard = () => {
    const lines = [
      item.title,
      item.body ?? '',
      ...steps.map((s, i) => `${toPersianDigits(String(i + 1))}) ${s}`),
      item.answer ? `نتیجه: ${item.answer}` : ''
    ].filter(Boolean);
    addBoardNote(lines.join('\n'), 'فعالیت');
  };

  return (
    <div className="tb-activity-box">
      {item.hint && (
        <div className="tb-hint"><Lightbulb size={15} /> <span><strong>وسایل و نکته:</strong> {item.hint}</span></div>
      )}

      {steps.length > 0 && (
        <>
          <div className="tb-activity-progress">
            <span>مراحل انجام فعالیت</span>
            <span dir="ltr">{toPersianDigits(String(done.size))} / {toPersianDigits(String(steps.length))}</span>
          </div>
          <div className="tb-bar"><span style={{ width: `${Math.round((done.size / steps.length) * 100)}%` }} /></div>
          <ol className="tb-activity-steps">
            {steps.map((step, i) => (
              <li key={i} className={done.has(i) ? 'done' : ''}>
                <label>
                  <input type="checkbox" checked={done.has(i)} onChange={() => toggle(i)} />
                  <span>{step}</span>
                </label>
              </li>
            ))}
          </ol>
        </>
      )}

      {item.answer && (
        <div className="tb-activity-answer"><strong>نتیجهٔ مورد انتظار:</strong> {item.answer}</div>
      )}

      {allDone && (
        <div className="tb-result ok" role="status"><CheckCircle2 size={18} /> آفرین! همهٔ مراحل فعالیت را انجام دادی.</div>
      )}

      <div className="btn-row tb-item-actions">
        <button type="button" className="btn btn-soft btn-sm" onClick={addToBoard}>
          <PlusCircle size={15} /> افزودن فعالیت به تخته
        </button>
        {done.size > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <RotateCcw size={14} /> پاک کردن تیک‌ها
          </button>
        )}
      </div>
    </div>
  );
}
