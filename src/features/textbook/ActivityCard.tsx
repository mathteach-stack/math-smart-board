import { useState } from 'react';
import { CheckCircle2, Lightbulb, PlusCircle } from 'lucide-react';
import type { TBItem } from '../../data/textbook';
import { toPersianDigits } from '../../lib/digits';
import { useApp } from '../../context';

/**
 * Card for a book activity (type === 'activity'): goal, materials, checkable steps and
 * the expected result. Progress is kept in the page for the current visit only.
 */
export function ActivityCard({ item }: { item: TBItem }) {
  const { addBoardNote } = useApp();
  const [done, setDone] = useState<Set<number>>(new Set());
  const steps = item.solution ?? [];
  const allDone = steps.length > 0 && done.size === steps.length;

  const toggle = (index: number) => {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index); else next.add(index);
      return next;
    });
  };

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
      </div>
    </div>
  );
}
