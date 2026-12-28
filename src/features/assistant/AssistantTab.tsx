import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Bot, Send, Trash2, Wifi, WifiOff, Sparkles, CheckCircle2, Info, Lightbulb, ShieldCheck, BookOpen, RotateCcw
} from 'lucide-react';
import { useApp } from '../../context';
import type { AssistantAction, AssistantState, ChatMessage, TabId } from '../../types';
import { uid } from '../../lib/defaults';
import { answerLocally } from '../../lib/assistant';
import { askOnlineAI, checkAiHealth } from '../../lib/aiClient';
import { splitEquation } from '../../lib/algebra';
import { MathText } from '../../components/MathText';

const QUICK_PROMPTS = [
  '۲x + ۳ = ۱۱ را حل کن',
  'برای پایه نهم تمرین بده',
  'قضیه فیثاغورس را توضیح بده',
  'جواب تمرین‌ها',
  'مساحت دایره‌ای به شعاع ۵ چقدر است؟',
  'حجم کره به شعاع ۳',
  '(x+1)^2 - x^2 را ساده کن',
  'x^2 - 5x + 6 = 0 را حل کن'
];

const CAPABILITIES = [
  'حل مرحله‌به‌مرحله معادله خطی و درجه دوم',
  'بررسی درستی یا نادرستی پاسخ پیشنهادی',
  'ساده‌سازی، بسط، تجزیه و مشتق‌گیری عبارت‌ها',
  'ساختن تمرین برای پایه هفتم، هشتم و نهم',
  'توضیح مفهوم‌ها و فرمول‌های هندسه',
  'ساختن انیمیشن از معادله و فرستادن جواب به تخته'
];

/** Render plain text plus optional $...$ and $$...$$ math segments (used for online model replies). */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
  return (
    <>
      {parts.map((part, i): ReactNode => {
        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          return <span key={i} className="chat-math-block"><MathText tex={part.slice(2, -2).trim()} block /></span>;
        }
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          return <MathText key={i} tex={part.slice(1, -1).trim()} className="chat-math-inline" />;
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

export function AssistantTab() {
  const { state, update, notify, goToTab, animateEquation, addBoardFormula } = useApp();
  const assistant = state.assistant;
  const assistantRef = useRef(assistant);
  assistantRef.current = assistant;

  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [verifyEquation, setVerifyEquation] = useState('2x + 3 = 11');
  const [verifyAnswer, setVerifyAnswer] = useState('x = 4');
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const setAssistant = (next: AssistantState) => update({ assistant: next });

  useEffect(() => {
    const box = messagesRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [assistant.messages.length, pending]);

  const executeAction = (action: AssistantAction) => {
    switch (action.type) {
      case 'animateEquation':
        if (action.payload) animateEquation(action.payload);
        break;
      case 'openAlgebra':
        if (action.payload) {
          try {
            const [left, right] = splitEquation(action.payload);
            update({ algebra: { left, right, solution: null, error: null } });
            goToTab('algebra');
          } catch {
            goToTab('algebra');
          }
        } else goToTab('algebra');
        break;
      case 'addToBoard':
        if (action.payload) addBoardFormula(action.payload, 'جواب دستیار');
        break;
      case 'openWorksheet':
        goToTab('worksheet');
        break;
      case 'openTab':
        if (action.payload) goToTab(action.payload as TabId);
        break;
    }
  };

  const sendMessage = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || pending) return;
    const current = assistantRef.current;
    const userMessage: ChatMessage = { id: uid('msg'), role: 'user', text, time: Date.now() };
    const history = [...current.messages, userMessage];
    setAssistant({ ...current, messages: history });
    setInput('');
    setPending(true);

    let replyMessage: ChatMessage | null = null;
    let nextPractice = current.lastPractice;

    if (current.online) {
      try {
        const health = await checkAiHealth();
        if (health.available) {
          const remote = await askOnlineAI(history, text);
          if (remote.ok && remote.text) {
            replyMessage = { id: uid('msg'), role: 'assistant', text: remote.text, time: Date.now(), source: 'online' };
          } else {
            notify(`${remote.error ?? 'دستیار آنلاین پاسخ نداد.'} پاسخ محلی جایگزین شد.`, 'info');
          }
        } else {
          notify('دستیار آنلاین در دسترس نیست؛ پاسخ محلی جایگزین شد.', 'info');
        }
      } catch (error) {
        console.error('Online assistant failed:', error);
        notify('ارتباط با دستیار آنلاین برقرار نشد؛ پاسخ محلی جایگزین شد.', 'info');
      }
    }

    if (!replyMessage) {
      // Small delay keeps the typing indicator visible long enough to read.
      await new Promise((resolve) => window.setTimeout(resolve, 220));
      const local = answerLocally(text, current.lastPractice);
      replyMessage = {
        id: uid('msg'), role: 'assistant', text: local.text, formulas: local.formulas, actions: local.actions,
        time: Date.now(), source: 'local', error: local.error
      };
      nextPractice = local.practice ?? current.lastPractice;
    }

    const latest = assistantRef.current;
    const merged = [...history, replyMessage];
    setAssistant({ messages: merged, online: latest.online, lastPractice: nextPractice });
    setPending(false);
  };

  // A quick question sent from the board workspace drawer is answered as soon as the tab opens.
  useEffect(() => {
    const prompt = assistant.pendingPrompt?.trim();
    if (!prompt) return;
    setAssistant({ ...assistantRef.current, pendingPrompt: undefined });
    void sendMessage(prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant.pendingPrompt]);

  const verifyProposed = () => {
    if (!verifyEquation.trim() || !verifyAnswer.trim()) {
      notify('معادله و پاسخ پیشنهادی را هر دو بنویس.', 'info');
      return;
    }
    void sendMessage(`بررسی پاسخ: ${verifyEquation.trim()} ، ${verifyAnswer.trim()}`);
  };

  const clearChat = () => {
    if (!assistant.messages.length) return;
    if (!window.confirm('همه پیام‌های گفتگو پاک شوند؟')) return;
    setAssistant({ ...assistant, messages: [], lastPractice: [] });
    notify('گفتگو پاک شد.', 'info');
  };

  return (
    <div className="tab-panel assistant-tab">
      <div className="page-heading">
        <div>
          <h1>دستیار هوشمند</h1>
          <p>معادله را حل کن، درستی پاسخ را بررسی کن، تمرین بگیر یا مفهوم هندسه را بپرس. دستیار آفلاین بدون اینترنت کار می‌کند.</p>
        </div>
        <div className="heading-stats">
          <span>{assistant.online ? <Wifi size={16} /> : <WifiOff size={16} />} {assistant.online ? 'حالت آنلاین در صورت دسترسی' : 'حالت آفلاین فعال'}</span>
          <span><ShieldCheck size={16} /> بدون ساختن پاسخ الکی</span>
        </div>
      </div>

      <div className="assistant-layout">
        <section className="card chat-card">
          <div className="chat-head">
            <div className="chat-person">
              <span className="chat-avatar"><Bot size={22} /></span>
              <div>
                <strong>دستیار ریاضی</strong>
                <small>{assistant.online ? 'اول سرویس آنلاین بررسی می‌شود؛ در صورت قطعی، پاسخ محلی می‌آید.' : 'پاسخ‌ها با موتور محلی و قاعده‌های ریاضی ساخته می‌شوند.'}</small>
              </div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearChat} disabled={!assistant.messages.length}><Trash2 size={16} /> پاک کردن گفتگو</button>
          </div>

          <div className="chat-messages" ref={messagesRef} aria-live="polite">
            {assistant.messages.length === 0 && (
              <div className="chat-welcome">
                <span className="chat-welcome-icon"><Sparkles size={28} /></span>
                <h2>سلام! چطور کمکت کنم؟</h2>
                <p>من می‌توانم معادله را مرحله‌به‌مرحله حل کنم، پاسخ تو را بررسی کنم، تمرین پایه هفتم تا نهم بسازم و فرمول‌های هندسه را نشان بدهم.</p>
                <div className="chat-suggestions">
                  {QUICK_PROMPTS.slice(0, 4).map((prompt) => (
                    <button key={prompt} type="button" onClick={() => { setInput(prompt); inputRef.current?.focus(); }}>{prompt}</button>
                  ))}
                </div>
                <p className="hint-text">یک نمونه را انتخاب کن و دکمه ارسال را بزن، یا پرسش خودت را بنویس.</p>
              </div>
            )}

            {assistant.messages.map((message) => (
              <article key={message.id} className={`chat-msg ${message.role} ${message.error ? 'error' : ''}`}>
                <div className="chat-msg-meta">
                  <span>{message.role === 'user' ? 'شما' : 'دستیار ریاضی'}</span>
                  {message.role === 'assistant' && message.source && (
                    <span className={`chat-source ${message.source}`}>{message.source === 'online' ? 'آنلاین' : 'آفلاین'}</span>
                  )}
                </div>
                <div className="chat-bubble">
                  <div className="chat-text"><RichText text={message.text} /></div>
                  {message.formulas && message.formulas.length > 0 && (
                    <div className="chat-formulas">
                      {message.formulas.map((formula, index) => (
                        <div key={index} className="chat-formula">
                          {formula.label && <span className="chat-formula-label">{formula.label}</span>}
                          <MathText tex={formula.tex} block />
                        </div>
                      ))}
                    </div>
                  )}
                  {message.actions && message.actions.length > 0 && (
                    <div className="chat-actions">
                      {message.actions.map((action, index) => (
                        <button key={index} type="button" className="btn btn-sm btn-soft" onClick={() => executeAction(action)}>
                          {action.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}

            {pending && (
              <article className="chat-msg assistant">
                <div className="chat-msg-meta"><span>دستیار ریاضی</span></div>
                <div className="chat-bubble chat-typing"><span /><span /><span /></div>
              </article>
            )}
          </div>

          <div className="chat-composer">
            <textarea
              ref={inputRef}
              className="chat-input"
              dir="auto"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendMessage(); }
              }}
              placeholder="پرسش یا عبارت ریاضی را بنویس… مثلاً: 2x + 3 = 11 را حل کن"
              aria-label="پیام به دستیار هوشمند"
            />
            <button type="button" className="btn btn-primary chat-send" onClick={() => { void sendMessage(); }} disabled={pending || !input.trim()}>
              <Send size={18} /> {pending ? 'در حال پاسخ…' : 'ارسال'}
            </button>
          </div>
          <p className="hint-text chat-enter-hint"><kbd dir="ltr">Enter</kbd> ارسال • <kbd dir="ltr">Shift + Enter</kbd> خط جدید • برای بررسی پاسخ، بنویس: «بررسی پاسخ: معادله ، مقدار»</p>
        </section>

        <aside className="assistant-side">
          <section className="card verify-card">
            <div className="card-title-row"><h2><CheckCircle2 size={18} /> بررسی درستی پاسخ</h2></div>
            <p className="hint-text">معادله و پاسخ پیشنهادی را بنویس؛ دستیار دو طرف را جای‌گذاری می‌کند و می‌گوید پاسخ درست است یا نه.</p>
            <label className="field-label">
              <span>معادله</span>
              <input className="input math-input" dir="ltr" value={verifyEquation} onChange={(e) => setVerifyEquation(e.target.value)} placeholder="2x + 3 = 11" />
            </label>
            <label className="field-label">
              <span>پاسخ پیشنهادی</span>
              <input
                className="input math-input" dir="ltr" value={verifyAnswer} onChange={(e) => setVerifyAnswer(e.target.value)}
                placeholder="x = 4" onKeyDown={(e) => { if (e.key === 'Enter') verifyProposed(); }}
              />
            </label>
            <button type="button" className="btn btn-primary btn-block" onClick={verifyProposed} disabled={pending}>
              <CheckCircle2 size={17} /> بررسی پاسخ
            </button>
            <div className="verify-example">
              <span>نمونه غلط:</span>
              <button type="button" className="example-chip" dir="ltr" onClick={() => { setVerifyEquation('2x + 3 = 11'); setVerifyAnswer('x = 6'); }}>x = 6</button>
              <button type="button" className="example-chip" dir="ltr" onClick={() => { setVerifyEquation('x^2 - 5x + 6 = 0'); setVerifyAnswer('x = 2'); }}>x = 2 در درجه دوم</button>
            </div>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><Lightbulb size={18} /> نمونه پرسش‌ها</h2></div>
            <div className="prompt-list">
              {QUICK_PROMPTS.map((prompt) => (
                <button key={prompt} type="button" className="prompt-btn" onClick={() => { setInput(prompt); inputRef.current?.focus(); }}>
                  {prompt}
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><BookOpen size={18} /> دستیار چه کارهایی می‌کند؟</h2></div>
            <ul className="capability-list">
              {CAPABILITIES.map((item) => <li key={item}><CheckCircle2 size={15} /> {item}</li>)}
            </ul>
            <div className={`info-banner compact ${assistant.online ? '' : 'info-banner-warm'}`}>
              {assistant.online ? <Wifi size={16} /> : <WifiOff size={16} />}
              <span>
                {assistant.online
                  ? 'دستیار آنلاین فعال است. اگر سرور یا اینترنت در دسترس نباشد، همان پرسش با دستیار محلی پاسخ داده می‌شود.'
                  : 'دستیار آفلاین فعال است. برای فعال کردن مدل آنلاین، در تنظیمات گزینه آن را روشن کن؛ کلید API فقط روی سرور نگه‌داری می‌شود.'}
              </span>
            </div>
          </section>

          <section className="card tips-card">
            <div className="card-title-row"><h2><Info size={18} /> راهنمای دقت</h2></div>
            <ul className="tips-list">
              <li>پاسخ‌های محلی از حل‌کننده دقیق ریاضی می‌آیند، نه حدس زدن. اگر مسئله را نتواند حل کند، صادقانه می‌گوید.</li>
              <li>در تمرین‌ها اول راهنما داده می‌شود و جواب‌ها فقط با نوشتن «پاسخ تمرین‌ها» نمایش داده می‌شوند.</li>
              <li>هر جا پاسخ دستیار را در کلاس می‌پذیریم، می‌توانیم با جای‌گذاری یا ابزارهای تخته آن را بررسی کنیم.</li>
            </ul>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setInput(''); inputRef.current?.focus(); }}><RotateCcw size={15} /> پرسش تازه</button>
          </section>
        </aside>
      </div>
    </div>
  );
}
