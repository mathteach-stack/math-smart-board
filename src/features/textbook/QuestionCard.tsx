import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Lightbulb, ListChecks, PlusCircle, XCircle } from 'lucide-react';
import type { TBItem } from '../../data/textbook';
import type { QuestionType, WorksheetQuestion } from '../../types';
import { checkAnswer } from '../../lib/worksheetGen';
import { uid } from '../../lib/defaults';
import { toPersianDigits } from '../../lib/digits';
import { MathText } from '../../components/MathText';
import { useApp } from '../../context';

/** Convert a textbook-library question into a worksheet question. */
export function worksheetQuestionFrom(item: TBItem): WorksheetQuestion {
  const type: QuestionType = item.qtype === 'mcq' ? 'mcq' : item.qtype === 'truefalse' ? 'truefalse' : 'blank';
  const steps = [...(item.solution ?? []), item.mistake ? `اشتباه رایج: ${item.mistake}` : ''].filter(Boolean);
  return {
    id: uid('q'), type,
    prompt: item.body ?? item.title,
    options: type === 'mcq' ? [...(item.options ?? [])] : [],
    answer: item.answer ?? '',
    alternatives: [...(item.alt ?? [])],
    hint: item.hint ?? '',
    explanation: steps.join('\n')
  };
}

export function QuestionCard({ item }: { item: TBItem }) {
  const { state, update, notify } = useApp();
  const [response, setResponse] = useState('');
  const [result, setResult] = useState<boolean | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const question = useMemo(() => worksheetQuestionFrom(item), [item]);
  const qtype = item.qtype ?? 'blank';
  const options = qtype === 'truefalse' ? ['درست', 'نادرست'] : item.options ?? [];

  const check = (value: string) => {
    if (!value.trim()) { notify('ابتدا پاسخ خود را بنویس.', 'info'); return; }
    setResponse(value);
    setResult(checkAnswer(question, value));
  };

  const addToWorksheet = () => {
    const worksheet = state.worksheet;
    update({ worksheet: { ...worksheet, questions: [...worksheet.questions, worksheetQuestionFrom(item)] } });
    notify('پرسش به کاربرگ اضافه شد؛ در بخش «کاربرگ» می‌توانی آن را ببینی و ویرایش کنی.', 'success');
  };

  return (
    <div className="tb-question-box">
      {item.body && <p className="tb-q-body">{item.body}</p>}
      {item.tex && <div className="tb-tex"><MathText tex={item.tex} block /></div>}

      {options.length > 0 ? (
        <div className={`tb-options ${qtype === 'truefalse' ? 'tf' : ''}`} role="group" aria-label="گزینه‌ها">
          {options.map((opt, index) => {
            const answered = result !== null;
            const isPicked = response === opt;
            const isCorrect = opt === item.answer;
            const cls = answered && isPicked ? (result ? 'correct' : 'wrong') : answered && isCorrect && result === false ? 'correct' : '';
            return (
              <button key={opt} type="button" className={`tb-option ${cls}`} onClick={() => check(opt)} aria-pressed={isPicked}>
                <span>{opt}</span>
                {qtype !== 'truefalse' && <span className="opt-idx">{toPersianDigits(String(index + 1))}</span>}
                {answered && isPicked && (result ? <CheckCircle2 size={16} /> : <XCircle size={16} />)}
              </button>
            );
          })}
        </div>
      ) : (
        <form
          className="tb-answer-row"
          onSubmit={(e) => { e.preventDefault(); check(response); }}
        >
          <input
            type="text" dir="auto" inputMode="text" value={response}
            onChange={(e) => { setResponse(e.target.value); setResult(null); }}
            placeholder={qtype === 'numeric' ? 'پاسخ عددی را بنویس…' : 'پاسخ خود را بنویس…'}
            aria-label="پاسخ تو"
          />
          <button type="submit" className="btn btn-primary btn-sm">بررسی پاسخ</button>
        </form>
      )}

      {result === true && (
        <div className="tb-result ok" role="status"><CheckCircle2 size={18} /> آفرین! پاسخ درست است.</div>
      )}
      {result === false && (
        <div className="tb-result bad" role="status"><XCircle size={18} /> پاسخ درست نیست. دوباره فکر کن یا راهنما را ببین.</div>
      )}

      {showHint && item.hint && (
        <div className="tb-hint"><Lightbulb size={15} /> <strong>راهنما:</strong> {item.hint}</div>
      )}

      {showSolution && (
        <div className="tb-solution">
          <strong>پاسخ درست: {item.answer}</strong>
          {item.solution && item.solution.length > 0 && (
            <ol>
              {item.solution.map((step, i) => <li key={i}>{step}</li>)}
            </ol>
          )}
          {item.mistake && <p className="tb-mistake">اشتباه رایج: {item.mistake}</p>}
        </div>
      )}

      <div className="btn-row">
        {item.hint && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowHint((v) => !v)} aria-expanded={showHint}>
            <Lightbulb size={15} /> {showHint ? 'پنهان کردن راهنما' : 'راهنما'}
            {showHint ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowSolution((v) => !v)} aria-expanded={showSolution}>
          <ListChecks size={15} /> {showSolution ? 'پنهان کردن پاسخ و مراحل' : 'نمایش پاسخ و مراحل'}
        </button>
        <button type="button" className="btn btn-soft btn-sm" onClick={addToWorksheet}>
          <PlusCircle size={15} /> افزودن به کاربرگ
        </button>
      </div>
    </div>
  );
}
