import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  FileText, Plus, Trash2, ChevronUp, ChevronDown, Printer, Save, Sparkles, CheckCircle2, XCircle,
  Eye, EyeOff, ListChecks, Copy, RotateCcw, Info, PencilLine, GraduationCap, Lightbulb
} from 'lucide-react';
import { useApp } from '../../context';
import type { Grade, QuestionType, Worksheet, WorksheetQuestion } from '../../types';
import { uid } from '../../lib/defaults';
import { BRAND_ICON_URL } from '../../lib/brand';
import {
  GRADE_LABELS, QUESTION_TYPE_LABELS, SUBJECTS, checkAnswer, countBankQuestions, generateQuestions
} from '../../lib/worksheetGen';
import { TEXTBOOKS } from '../../data/textbook';

type ViewMode = 'edit' | 'preview';
type ResponseMap = Record<string, string>;

const TYPE_ORDER: QuestionType[] = ['mcq', 'truefalse', 'blank', 'descriptive'];

function newQuestion(type: QuestionType): WorksheetQuestion {
  const id = uid('q');
  if (type === 'mcq') {
    return { id, type, prompt: 'سؤال چهارگزینه‌ای جدید', options: ['گزینه ۱', 'گزینه ۲', 'گزینه ۳', 'گزینه ۴'], answer: 'گزینه ۱', alternatives: [], hint: '', explanation: '' };
  }
  if (type === 'truefalse') {
    return { id, type, prompt: 'عبارت درست یا نادرست را بنویسید.', options: ['درست', 'نادرست'], answer: 'درست', alternatives: [], hint: '', explanation: '' };
  }
  return { id, type, prompt: type === 'blank' ? 'جای خالی را کامل کنید.' : 'پاسخ را با ذکر مراحل بنویسید.', options: [], answer: '', alternatives: [], hint: '', explanation: '' };
}

export function WorksheetTab() {
  const { state, update, notify, persian, saveProjectAs } = useApp();
  const worksheet = state.worksheet;
  const isStudent = state.settings.role === 'student';

  const [mode, setMode] = useState<ViewMode>(isStudent ? 'preview' : 'edit');
  const [generateCount, setGenerateCount] = useState(5);
  const [genBook, setGenBook] = useState('all');
  const [responses, setResponses] = useState<ResponseMap>({});
  const [reviewed, setReviewed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isStudent) setMode('preview');
  }, [isStudent]);

  const questionKey = worksheet.questions.map((q) => q.id).join('|');
  useEffect(() => { setReviewed(false); }, [questionKey]);

  const setWorksheet = (patch: Partial<Worksheet>) => update({ worksheet: { ...worksheet, ...patch } });

  const F = (v: number) => persian ? v.toLocaleString('fa-IR', { useGrouping: false }) : String(v);

  const updateQuestion = (id: string, patch: Partial<WorksheetQuestion>) => {
    setWorksheet({ questions: worksheet.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) });
  };

  const addQuestion = (type: QuestionType) => {
    setWorksheet({ questions: [...worksheet.questions, newQuestion(type)] });
    notify(`یک سؤال ${QUESTION_TYPE_LABELS[type]} اضافه شد.`, 'success');
  };

  const bookOptions = useMemo(() => TEXTBOOKS.filter((b) => b.grade === Number(worksheet.grade)), [worksheet.grade]);
  const availableCount = useMemo(
    () => countBankQuestions(worksheet.grade, worksheet.subject, { bookId: genBook }),
    [worksheet.grade, worksheet.subject, genBook]
  );

  const addGenerated = () => {
    const requested = generateCount === 0 ? 0 : generateCount;
    const created = generateQuestions(worksheet.grade, worksheet.subject, requested, {
      bookId: genBook,
      excludePrompts: worksheet.questions.map((q) => q.prompt)
    });
    if (!created.length) {
      notify(availableCount === 0
        ? 'برای این کتاب، پایه و مبحث پرسشی در بانک نیست. کتاب یا مبحث را عوض کن.'
        : 'همهٔ پرسش‌های این بخش از قبل در کاربرگ هستند.', 'info');
      return;
    }
    setWorksheet({ questions: [...worksheet.questions, ...created] });
    if (requested > 0 && created.length < requested) {
      notify(`${F(created.length)} پرسش پیدا شد و اضافه شد. پرسش تکراری دوباره اضافه نشد؛ برای پرسش بیشتر کتاب یا مبحث را «همه» بگذار.`, 'info');
    } else {
      notify(`${F(created.length)} پرسش از کتاب‌های درسی ${GRADE_LABELS[worksheet.grade]} اضافه شد.`, 'success');
    }
  };

  const removeQuestion = (id: string) => {
    const q = worksheet.questions.find((item) => item.id === id);
    if (!q) return;
    if (!window.confirm('این سؤال از کاربرگ حذف شود؟')) return;
    setWorksheet({ questions: worksheet.questions.filter((item) => item.id !== id) });
    setResponses((prev) => { const next = { ...prev }; delete next[id]; return next; });
  };

  const duplicateQuestion = (id: string) => {
    const q = worksheet.questions.find((item) => item.id === id);
    if (!q) return;
    const copy: WorksheetQuestion = { ...q, id: uid('q'), options: [...q.options], alternatives: q.alternatives ? [...q.alternatives] : [] };
    const index = worksheet.questions.findIndex((item) => item.id === id);
    const next = [...worksheet.questions];
    next.splice(index + 1, 0, copy);
    setWorksheet({ questions: next });
  };

  const moveQuestion = (id: string, direction: -1 | 1) => {
    const index = worksheet.questions.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= worksheet.questions.length) return;
    const next = [...worksheet.questions];
    [next[index], next[target]] = [next[target], next[index]];
    setWorksheet({ questions: next });
  };

  const updateOption = (q: WorksheetQuestion, index: number, value: string) => {
    const old = q.options[index];
    const options = q.options.map((opt, i) => (i === index ? value : opt));
    const patch: Partial<WorksheetQuestion> = { options };
    if (q.answer === old) patch.answer = value;
    updateQuestion(q.id, patch);
  };

  const removeOption = (q: WorksheetQuestion) => {
    if (q.options.length <= 2) { notify('هر سؤال چهارگزینه‌ای باید دست‌کم دو گزینه داشته باشد.', 'info'); return; }
    const removed = q.options[q.options.length - 1];
    const options = q.options.slice(0, -1);
    const answer = q.answer === removed ? options[0] : q.answer;
    updateQuestion(q.id, { options, answer });
  };

  const addOption = (q: WorksheetQuestion) => {
    if (q.options.length >= 6) { notify('حداکثر شش گزینه برای هر سؤال کافی است.', 'info'); return; }
    const label = `گزینه ${q.options.length + 1}`;
    updateQuestion(q.id, { options: [...q.options, label] });
  };

  const printSheet = () => {
    if (isStudent && mode !== 'preview') setMode('preview');
    if (mode !== 'preview') {
      setMode('preview');
      window.setTimeout(() => window.print(), 280);
    } else {
      window.print();
    }
  };

  const saveWorksheet = async () => {
    setSaving(true);
    try {
      await saveProjectAs(worksheet.title.trim() || 'کاربرگ من');
    } finally {
      setSaving(false);
    }
  };

  const answeredCount = worksheet.questions.filter((q) => (responses[q.id] ?? '').trim().length > 0).length;
  const correctCount = worksheet.questions.filter((q) => checkAnswer(q, responses[q.id] ?? '')).length;
  const unansweredCount = worksheet.questions.length - answeredCount;

  const summary = useMemo(() => ({ answeredCount, correctCount, unansweredCount }), [answeredCount, correctCount, unansweredCount]);

  const renderQuestionEditor = (q: WorksheetQuestion, index: number, total: number): ReactNode => (
    <div key={q.id} className="editor-question">
      <div className="editor-question-head">
        <div className="editor-number">{F(index + 1)}</div>
        <select
          className="input input-sm q-type-select" value={q.type}
          onChange={(e) => {
            const type = e.target.value as QuestionType;
            const fresh = newQuestion(type);
            updateQuestion(q.id, { type, options: fresh.options, answer: q.type === type ? q.answer : fresh.answer, alternatives: q.type === type ? q.alternatives : [] });
          }}
          aria-label="نوع سؤال"
        >
          {TYPE_ORDER.map((t) => <option key={t} value={t}>{QUESTION_TYPE_LABELS[t]}</option>)}
        </select>
        <span className="badge badge-neutral">{QUESTION_TYPE_LABELS[q.type]}</span>
        {q.source && <span className="badge badge-neutral">{q.source}</span>}
        <div className="spacer" />
        <button type="button" className="mini-icon" onClick={() => moveQuestion(q.id, -1)} disabled={index === 0} title="بالا بردن سؤال" aria-label="بالا بردن سؤال"><ChevronUp size={17} /></button>
        <button type="button" className="mini-icon" onClick={() => moveQuestion(q.id, 1)} disabled={index === total - 1} title="پایین آوردن سؤال" aria-label="پایین آوردن سؤال"><ChevronDown size={17} /></button>
        <button type="button" className="mini-icon" onClick={() => duplicateQuestion(q.id)} title="کپی سؤال" aria-label="کپی سؤال"><Copy size={16} /></button>
        <button type="button" className="mini-icon danger" onClick={() => removeQuestion(q.id)} title="حذف سؤال" aria-label="حذف سؤال"><Trash2 size={16} /></button>
      </div>

      <label className="field-label">
        <span>متن سؤال</span>
        <textarea className="input textarea" rows={2} value={q.prompt} onChange={(e) => updateQuestion(q.id, { prompt: e.target.value })} placeholder="متن سؤال را بنویس…" />
      </label>

      {q.type === 'mcq' && (
        <div className="options-editor">
          <span className="field-caption">گزینه‌ها (دکمه کنار گزینه، پاسخ درست را مشخص می‌کند)</span>
          {q.options.map((opt, i) => (
            <div key={i} className="option-row">
              <input
                type="radio" name={`correct-${q.id}`} checked={q.answer === opt} onChange={() => updateQuestion(q.id, { answer: opt })}
                aria-label={`گزینه ${i + 1} پاسخ درست است`} title="این گزینه پاسخ درست است"
              />
              <input className="input" value={opt} onChange={(e) => updateOption(q, i, e.target.value)} placeholder={`گزینه ${i + 1}`} />
            </div>
          ))}
          <div className="btn-row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => addOption(q)}><Plus size={14} /> گزینه</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeOption(q)} disabled={q.options.length <= 2}><Trash2 size={14} /> حذف آخرین گزینه</button>
          </div>
        </div>
      )}

      {q.type === 'truefalse' && (
        <div className="truefalse-editor">
          <span className="field-caption">پاسخ درست:</span>
          <div className="segmented segmented-sm">
            {['درست', 'نادرست'].map((opt) => (
              <button key={opt} type="button" className={q.answer === opt ? 'active' : ''} onClick={() => updateQuestion(q.id, { answer: opt })}>{opt}</button>
            ))}
          </div>
        </div>
      )}

      {(q.type === 'blank' || q.type === 'descriptive') && (
        <div className="answer-editor-grid">
          <label className="field-label">
            <span>پاسخ صحیح</span>
            <input className="input" value={q.answer} onChange={(e) => updateQuestion(q.id, { answer: e.target.value })} placeholder={q.type === 'blank' ? 'مثلاً 5/6' : 'پاسخ کامل یا معادله'} />
          </label>
          <label className="field-label">
            <span>پاسخ‌های جایگزین قابل قبول</span>
            <input
              className="input" value={(q.alternatives ?? []).join(' | ')}
              onChange={(e) => updateQuestion(q.id, { alternatives: e.target.value.split('|').map((s) => s.trim()).filter(Boolean) })}
              placeholder="مثلاً ۵/۶ | 5 / 6"
            />
          </label>
        </div>
      )}

      <div className="answer-editor-grid">
        <label className="field-label">
          <span><Lightbulb size={14} /> راهنما (اختیاری)</span>
          <input className="input" value={q.hint ?? ''} onChange={(e) => updateQuestion(q.id, { hint: e.target.value })} placeholder="راهنمای کوتاه بدون گفتن جواب" />
        </label>
        <label className="field-label">
          <span>توضیح پاسخ (اختیاری)</span>
          <input className="input" value={q.explanation ?? ''} onChange={(e) => updateQuestion(q.id, { explanation: e.target.value })} placeholder="توضیح کوتاه برای کلید پاسخ" />
        </label>
      </div>
    </div>
  );

  const renderStudentQuestion = (q: WorksheetQuestion, index: number): ReactNode => {
    const value = responses[q.id] ?? '';
    const correct = reviewed ? checkAnswer(q, value) : null;
    const setValue = (v: string) => setResponses((prev) => ({ ...prev, [q.id]: v }));
    return (
      <div key={q.id} className={`sheet-question ${reviewed ? (correct ? 'is-correct' : 'is-wrong') : ''}`}>
        <div className="sheet-question-prompt">
          <span className="sheet-q-number">{F(index + 1)}</span>
          <span>{q.prompt}</span>
          <span className="sheet-q-type">{QUESTION_TYPE_LABELS[q.type]}</span>
          {q.source && <span className="sheet-q-source">{q.source}</span>}
        </div>

        {q.type === 'mcq' && (
          <div className="sheet-options">
            {q.options.map((opt, i) => (
              <label key={i} className={`sheet-option ${value === opt ? 'selected' : ''}`}>
                <input type="radio" name={`sheet-${q.id}`} checked={value === opt} onChange={() => setValue(opt)} disabled={reviewed && false} />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        )}

        {q.type === 'truefalse' && (
          <div className="sheet-options sheet-options-row">
            {['درست', 'نادرست'].map((opt) => (
              <label key={opt} className={`sheet-option ${value === opt ? 'selected' : ''}`}>
                <input type="radio" name={`sheet-${q.id}`} checked={value === opt} onChange={() => setValue(opt)} />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        )}

        {q.type === 'blank' && (
          <input className="input sheet-blank" value={value} onChange={(e) => setValue(e.target.value)} placeholder="پاسخ خود را اینجا بنویسید…" aria-label={`پاسخ سؤال ${index + 1}`} />
        )}

        {q.type === 'descriptive' && (
          <textarea className="input textarea sheet-desc" rows={3} value={value} onChange={(e) => setValue(e.target.value)} placeholder="پاسخ و مراحل حل را بنویسید…" aria-label={`پاسخ سؤال ${index + 1}`} />
        )}

        {reviewed && (
          <div className={`review-feedback ${correct ? 'correct' : 'wrong'}`}>
            {correct ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
            <div>
              <strong>{correct ? 'پاسخ درست است.' : value.trim() ? 'پاسخ نادرست است.' : 'به این سؤال پاسخ نداده‌ای.'}</strong>
              {!correct && <span>پاسخ درست: <bdi>{q.answer}</bdi></span>}
              {q.explanation && <span className="review-explanation">{q.explanation}</span>}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="tab-panel worksheet-tab">
      <div className="page-heading no-print">
        <div>
          <h1>کاربرگ و آزمون</h1>
          <p>بانک سؤال از همهٔ پرسش‌های کتاب‌های درسی این پایه (کتاب اصلی و تکمیلی) و بانک مکمل ساخته شده است. کتاب و مبحث را انتخاب کن یا سؤال چهارگزینه‌ای، درست/نادرست، جای خالی و تشریحی بساز؛ دانش‌آموز می‌تواند همان‌جا پاسخ دهد.</p>
        </div>
        <div className="heading-stats">
          <span><ListChecks size={16} /> چهار نوع سؤال</span>
          <span><Printer size={16} /> چاپ و PDF با فونت فارسی</span>
        </div>
      </div>

      <div className="worksheet-toolbar card no-print">
        <div className="segmented">
          {!isStudent && (
            <button type="button" className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')}><PencilLine size={16} /> ویرایش کاربرگ</button>
          )}
          <button type="button" className={mode === 'preview' ? 'active' : ''} onClick={() => setMode('preview')}><Eye size={16} /> پیش‌نمایش و پاسخ دانش‌آموز</button>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={printSheet} disabled={!worksheet.questions.length}><Printer size={16} /> چاپ / ذخیره PDF</button>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => { void saveWorksheet(); }} disabled={saving}><Save size={16} /> {saving ? 'در حال ذخیره…' : 'ذخیره در پروژه‌ها'}</button>
        </div>
      </div>

      {mode === 'edit' && !isStudent && (
        <div className="worksheet-editor">
          <section className="card">
            <div className="card-title-row"><h2><FileText size={19} /> مشخصات کاربرگ</h2><span className="badge badge-primary">{GRADE_LABELS[worksheet.grade]} • {worksheet.subject}</span></div>
            <div className="worksheet-meta-grid">
              <label className="field-label span-2">
                <span>عنوان کاربرگ</span>
                <input className="input" value={worksheet.title} onChange={(e) => setWorksheet({ title: e.target.value })} placeholder="مثلاً کاربرگ تمرین معادله‌های خطی" />
              </label>
              <label className="field-label">
                <span>پایه تحصیلی</span>
                <select className="input" value={worksheet.grade} onChange={(e) => { setWorksheet({ grade: e.target.value as Grade }); setGenBook('all'); }}>
                  {(['7', '8', '9'] as Grade[]).map((g) => <option key={g} value={g}>{GRADE_LABELS[g]}</option>)}
                </select>
              </label>
              <label className="field-label">
                <span>مبحث</span>
                <select className="input" value={worksheet.subject} onChange={(e) => setWorksheet({ subject: e.target.value })}>
                  {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="field-label span-2">
                <span>دستورالعمل برای دانش‌آموز</span>
                <textarea className="input textarea" rows={2} value={worksheet.instructions} onChange={(e) => setWorksheet({ instructions: e.target.value })} />
              </label>
              <label className="field-label span-2">
                <span>یادداشت معلم (فقط در نسخه معلم دیده می‌شود و چاپ نمی‌شود)</span>
                <textarea className="input textarea" rows={2} value={worksheet.teacherNotes} onChange={(e) => setWorksheet({ teacherNotes: e.target.value })} placeholder="نکته‌های تدریس، زمان پیشنهادی، گروه‌بندی دانش‌آموزان…" />
              </label>
            </div>
            <label className="switch-row compact">
              <input type="checkbox" checked={worksheet.showAnswerKey} onChange={(e) => setWorksheet({ showAnswerKey: e.target.checked })} />
              <span><strong>نمایش کلید پاسخ در نسخه معلم</strong><small>در حالت دانش‌آموز، کلید پاسخ همیشه پنهان است. برای چاپ برگه دانش‌آموز، این گزینه را خاموش کن یا حالت دانش‌آموز را فعال کن.</small></span>
            </label>
          </section>

          <section className="card generator-card">
            <div className="card-title-row"><h2><Sparkles size={19} /> تولید سؤال از بانک کتاب‌های درسی</h2><span className="badge badge-ok">بدون اینترنت</span></div>
            <p className="hint-text">همهٔ پرسش‌های کتاب‌های درسی این پایه (کتاب اصلی و تکمیلی) همراه بانک مکمل در دسترس‌اند. کتاب، مبحث و تعداد را انتخاب کن؛ برای افزودن همهٔ پرسش‌ها تعداد را «همه» بگذار. سؤال‌های اضافه‌شده را می‌توانی ویرایش کنی و پرسش تکراری دوباره اضافه نمی‌شود.</p>
            <div className="generator-row">
              <div className="generator-info">
                <span className="dims-chip">پایه: <strong>{GRADE_LABELS[worksheet.grade]}</strong></span>
                <span className="dims-chip">مبحث: <strong>{worksheet.subject}</strong></span>
                <span className="dims-chip">پرسش موجود: <strong>{F(availableCount)}</strong></span>
              </div>
              <label className="inline-count">
                <span>کتاب</span>
                <select className="input input-sm" value={genBook} onChange={(e) => setGenBook(e.target.value)} aria-label="کتاب منبع پرسش‌ها">
                  <option value="all">همهٔ کتاب‌های درسی این پایه</option>
                  {bookOptions.map((b) => (
                    <option key={b.id} value={b.id}>{b.shortTitle}{b.kind === 'enrichment' ? ' (تکمیلی)' : ''}</option>
                  ))}
                  <option value="legacy">بانک مکمل</option>
                </select>
              </label>
              <label className="inline-count">
                <span>تعداد</span>
                <select className="input input-sm" value={generateCount} onChange={(e) => setGenerateCount(Number(e.target.value))}>
                  {[2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{F(n)}</option>)}
                  <option value={0}>همه ({F(availableCount)})</option>
                </select>
              </label>
              <button type="button" className="btn btn-primary" onClick={addGenerated}><Sparkles size={17} /> افزودن سؤال‌های انتخاب‌شده</button>
            </div>
          </section>

          <section className="card">
            <div className="card-title-row">
              <h2><ListChecks size={19} /> سؤال‌های کاربرگ ({F(worksheet.questions.length)})</h2>
              <div className="btn-row add-question-buttons">
                {TYPE_ORDER.map((type) => (
                  <button key={type} type="button" className="btn btn-soft btn-sm" onClick={() => addQuestion(type)}><Plus size={15} /> {QUESTION_TYPE_LABELS[type]}</button>
                ))}
              </div>
            </div>

            {worksheet.questions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon"><FileText size={28} /></div>
                <strong>کاربرگ هنوز سؤالی ندارد</strong>
                <span>با دکمه «افزودن سؤال‌های تولیدشده» از بانک محلی سؤال بگیر، یا با دکمه‌های بالا سؤال دستی بساز.</span>
                <button type="button" className="btn btn-primary" onClick={addGenerated}><Sparkles size={17} /> تولید {F(generateCount)} سؤال برای {GRADE_LABELS[worksheet.grade]}</button>
              </div>
            ) : (
              <div className="editor-question-list">
                {worksheet.questions.map((q, index) => renderQuestionEditor(q, index, worksheet.questions.length))}
              </div>
            )}
          </section>

          <div className="worksheet-editor-footer">
            <button type="button" className="btn btn-primary" onClick={() => setMode('preview')} disabled={!worksheet.questions.length}><Eye size={17} /> دیدن پیش‌نمایش و برگه دانش‌آموز</button>
            <button type="button" className="btn btn-ghost" onClick={printSheet} disabled={!worksheet.questions.length}><Printer size={17} /> چاپ / ذخیره PDF</button>
          </div>
        </div>
      )}

      {mode === 'preview' && (
        <div className="worksheet-preview-wrap">
          <div className="worksheet-preview-bar card no-print">
            <div className="score-strip">
              <span><strong>{F(worksheet.questions.length)}</strong> سؤال</span>
              {reviewed ? (
                <>
                  <span className="score-good"><CheckCircle2 size={16} /> {F(summary.correctCount)} درست</span>
                  <span className="score-bad"><XCircle size={16} /> {F(worksheet.questions.length - summary.correctCount)} نادرست یا بی‌پاسخ</span>
                </>
              ) : (
                <span className="hint-text">{F(summary.answeredCount)} از {F(worksheet.questions.length)} سؤال پاسخ داده شده است</span>
              )}
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setReviewed(true); if (!summary.answeredCount) notify('هنوز به هیچ سؤالی پاسخ نداده‌ای؛ سؤال‌های بی‌پاسخ نادرست حساب می‌شوند.', 'info'); }} disabled={!worksheet.questions.length}><CheckCircle2 size={16} /> بررسی پاسخ‌ها</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setResponses({}); setReviewed(false); }} disabled={!summary.answeredCount && !reviewed}><RotateCcw size={16} /> پاک کردن پاسخ‌ها</button>
              {!isStudent && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWorksheet({ showAnswerKey: !worksheet.showAnswerKey })}>
                  {worksheet.showAnswerKey ? <EyeOff size={16} /> : <Eye size={16} />} {worksheet.showAnswerKey ? 'پنهان کردن کلید پاسخ' : 'نمایش کلید پاسخ'}
                </button>
              )}
              {!isStudent && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('edit')}><PencilLine size={16} /> ویرایش</button>
              )}
            </div>
          </div>

          <article className="worksheet-sheet" id="worksheet-print">
            <header className="sheet-header">
              <div className="sheet-brand">
                <img src={BRAND_ICON_URL} alt="" />
                <div><strong>تخته هوشمند ریاضی</strong><span>کاربرگ آموزشی • {GRADE_LABELS[worksheet.grade]}</span></div>
              </div>
              <div className="sheet-title-block">
                <h2>{worksheet.title.trim() || 'کاربرگ تمرین ریاضی'}</h2>
                <span>مبحث: {worksheet.subject} • {GRADE_LABELS[worksheet.grade]}</span>
              </div>
              <div className="sheet-student-fields">
                <span>نام و نام خانوادگی: ............................................</span>
                <span>کلاس: .................. تاریخ: ..................</span>
              </div>
            </header>

            {worksheet.instructions.trim() && <p className="sheet-instructions"><strong>دستورالعمل:</strong> {worksheet.instructions}</p>}

            {worksheet.questions.length === 0 ? (
              <div className="empty-state sheet-empty">
                <div className="empty-icon"><FileText size={28} /></div>
                <strong>هنوز سؤالی برای نمایش نیست</strong>
                <span>{isStudent ? 'معلم هنوز سؤالی به این کاربرگ اضافه نکرده است.' : 'به بخش ویرایش برگرد و سؤال اضافه کن.'}</span>
              </div>
            ) : (
              <div className="sheet-questions">
                {worksheet.questions.map((q, index) => renderStudentQuestion(q, index))}
              </div>
            )}

            {!isStudent && worksheet.questions.length > 0 && (
              worksheet.showAnswerKey ? (
                <section className="answer-key">
                  <h3><CheckCircle2 size={19} /> کلید پاسخ</h3>
                  <div className="answer-key-list">
                    {worksheet.questions.map((q, index) => (
                      <div key={q.id} className="answer-key-item">
                        <span className="answer-key-number">{F(index + 1)}</span>
                        <div>
                          <strong><bdi>{q.answer || '—'}</bdi></strong>
                          {q.explanation && <p>{q.explanation}</p>}
                          {q.hint && <p className="answer-key-hint">راهنما: {q.hint}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : (
                <p className="key-hidden-note no-print"><EyeOff size={16} /> کلید پاسخ پنهان است. برای نمایش آن، دکمه «نمایش کلید پاسخ» را در نوار بالا بزن.</p>
              )
            )}

            {!isStudent && worksheet.teacherNotes.trim() && (
              <section className="teacher-notes no-print">
                <h3><GraduationCap size={18} /> یادداشت معلم</h3>
                <p>{worksheet.teacherNotes}</p>
              </section>
            )}

            <footer className="sheet-footer">
              <span>تألیف: مهدی احمدی، دبیر ریاضی، شهرستان گیلان‌غرب</span>
              <span>موفق باشی! 🌟</span>
            </footer>
          </article>

          <div className="worksheet-print-hint no-print">
            <Info size={16} />
            <span>برای گرفتن PDF، دکمه «چاپ / ذخیره PDF» را بزن و در پنجره چاپ، گزینه «ذخیره به‌عنوان PDF» را انتخاب کن. متن فارسی و فرمول‌ها در خروجی حفظ می‌شوند. در حالت معلم، کلید پاسخ فقط وقتی چاپ می‌شود که گزینه‌اش روشن باشد.</span>
          </div>
        </div>
      )}
    </div>
  );
}
