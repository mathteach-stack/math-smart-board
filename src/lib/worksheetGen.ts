import type { Grade, QuestionType, WorksheetQuestion } from '../types';
import { uid } from './defaults';
import { normalizeDigits, toEnglishDigits } from './digits';
import { evaluateMath } from './coreMath';
import { ALL_ITEMS, BOOKS_BY_ID, type TBItem } from '../data/textbook';

export const GRADE_LABELS: Record<Grade, string> = {
  '7': 'پایه هفتم',
  '8': 'پایه هشتم',
  '9': 'پایه نهم'
};

export const SUBJECTS = ['همه مباحث', 'اعداد', 'جبر', 'هندسه', 'آمار و احتمال', 'مجموعه‌ها'] as const;

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'چهارگزینه‌ای',
  truefalse: 'درست / نادرست',
  blank: 'جای خالی',
  descriptive: 'تشریحی'
};

type BankItem = Omit<WorksheetQuestion, 'id'> & { subject: string };

/** A question of the local bank together with its grade, subject and textbook source. */
export interface BankQuestion extends WorksheetQuestion {
  grade: Grade;
  subject: string;
  bookId?: string;
  source?: string;
}

export interface GenerateOptions {
  /** Only questions of this textbook (e.g. C805); 'all' or empty means every book of the grade. */
  bookId?: string;
  /** Prompts that are already in the worksheet; they are skipped. */
  excludePrompts?: string[];
}

const BANK: Record<Grade, BankItem[]> = {
  '7': [
    {
      type: 'mcq', subject: 'اعداد', prompt: 'حاصل عبارت ۳− + ۷ کدام است؟',
      options: ['۴−', '۴', '۱۰', '۱۰−'], answer: '4', alternatives: ['۴'],
      hint: 'روی محور اعداد از ۳− به اندازه ۷ واحد به سمت راست حرکت کن.', explanation: '۷ + (۳−) = ۷ − ۳ = ۴.'
    },
    {
      type: 'blank', subject: 'اعداد', prompt: 'حاصل ۲/۳ + ۱/۶ را به صورت کسر بنویسید.',
      options: [], answer: '5/6', alternatives: ['۵/۶', '5 / 6'],
      hint: 'مخرج مشترک ۳ و ۶ برابر ۶ است.', explanation: '۲/۳ = ۴/۶ و ۴/۶ + ۱/۶ = ۵/۶.'
    },
    {
      type: 'mcq', subject: 'اعداد', prompt: 'کدام عدد اول است؟',
      options: ['۹', '۱۵', '۱۷', '۲۱'], answer: '17', alternatives: ['۱۷'],
      hint: 'عدد اول فقط دو مقسوم‌علیه مثبت دارد: ۱ و خودش.', explanation: '۱۷ بر ۲، ۳ و ۵ بخش‌پذیر نیست؛ پس اول است.'
    },
    {
      type: 'mcq', subject: 'جبر', prompt: 'اگر ۲x + ۵ = ۱۷ باشد، مقدار x کدام است؟',
      options: ['۴', '۶', '۱۱', '۲۲'], answer: '6', alternatives: ['۶'],
      hint: 'ابتدا ۵ را از دو طرف معادله کم کن.', explanation: '۲x = ۱۲ و با تقسیم دو طرف بر ۲، x = ۶ به دست می‌آید.'
    },
    {
      type: 'descriptive', subject: 'جبر', prompt: 'با استفاده از ضرب توزیعی، عبارت ۳(x + ۲) را ساده کنید.',
      options: [], answer: '3x+6', alternatives: ['۳x+۶', '3x + 6', '6+3x', '۳x + ۶'],
      hint: 'عدد ۳ را در x و در ۲ ضرب کن.', explanation: '۳(x + ۲) = ۳x + ۶.'
    },
    {
      type: 'blank', subject: 'جبر', prompt: 'حاصل عبارت x + x + x چقدر است؟',
      options: [], answer: '3x', alternatives: ['۳x', '3*x'],
      hint: 'سه برابرِ یک x یعنی ۳x.', explanation: 'x + x + x = ۳x.'
    },
    {
      type: 'truefalse', subject: 'هندسه', prompt: 'در هر مثلث، مجموع اندازه‌های سه زاویه داخلی ۱۸۰ درجه است.',
      options: ['درست', 'نادرست'], answer: 'درست',
      hint: 'این یکی از قضیه‌های اصلی مثلث است.', explanation: 'مجموع زاویه‌های داخلی هر مثلث در صفحه ۱۸۰ درجه است.'
    },
    {
      type: 'blank', subject: 'هندسه', prompt: 'مساحت مثلثی با قاعده ۱۰ و ارتفاع ۶ چند واحد مربع است؟',
      options: [], answer: '30', alternatives: ['۳۰'],
      hint: 'مساحت مثلث = قاعده × ارتفاع ÷ ۲.', explanation: '۱۰ × ۶ ÷ ۲ = ۳۰.'
    },
    {
      type: 'blank', subject: 'هندسه', prompt: 'مکمل زاویه‌ای به اندازه ۶۵ درجه چند درجه است؟',
      options: [], answer: '115', alternatives: ['۱۱۵'],
      hint: 'مجموع دو زاویه مکمل ۱۸۰ درجه است.', explanation: '۱۸۰ − ۶۵ = ۱۱۵.'
    },
    {
      type: 'mcq', subject: 'آمار و احتمال', prompt: 'میانگین اعداد ۲، ۴، ۶ و ۸ کدام است؟',
      options: ['۴', '۵', '۶', '۲۰'], answer: '5', alternatives: ['۵'],
      hint: 'میانگین = مجموع داده‌ها ÷ تعداد داده‌ها.', explanation: 'مجموع = ۲۰ و تعداد = ۴؛ پس میانگین = ۵.'
    }
  ],
  '8': [
    {
      type: 'blank', subject: 'اعداد', prompt: 'حاصل ۲ به توان ۵ چند است؟',
      options: [], answer: '32', alternatives: ['۳۲'],
      hint: '۲ را پنج بار در خودش ضرب کن.', explanation: '۲ × ۲ × ۲ × ۲ × ۲ = ۳۲.'
    },
    {
      type: 'mcq', subject: 'اعداد', prompt: 'حاصل ۸۱√ کدام است؟',
      options: ['۷', '۸', '۹', '۱۸'], answer: '9', alternatives: ['۹'],
      hint: 'عددی را پیدا کن که مربع آن ۸۱ شود.', explanation: '۹ × ۹ = ۸۱؛ پس ۸۱√ = ۹.'
    },
    {
      type: 'blank', subject: 'اعداد', prompt: 'حاصل ۵ به توان ۰ چند است؟',
      options: [], answer: '1', alternatives: ['۱'],
      hint: 'هر عدد غیرصفر به توان صفر برابر ۱ است.', explanation: '۵^۰ = ۱.'
    },
    {
      type: 'blank', subject: 'جبر', prompt: 'عبارت x² − ۹ را تجزیه کنید.',
      options: [], answer: '(x-3)(x+3)', alternatives: ['(x+3)(x-3)', '(x−3)(x+3)', '(x+3)(x−3)'],
      hint: 'این عبارت تفاضل دو مربع است: a² − b² = (a − b)(a + b).', explanation: 'x² − ۹ = x² − ۳² = (x − ۳)(x + ۳).'
    },
    {
      type: 'mcq', subject: 'جبر', prompt: 'جواب معادله ۳x − ۴ = ۱۱ کدام است؟',
      options: ['۳', '۴', '۵', '۷'], answer: '5', alternatives: ['۵'],
      hint: 'ابتدا ۴ را به دو طرف اضافه کن.', explanation: '۳x = ۱۵ و x = ۵.'
    },
    {
      type: 'mcq', subject: 'جبر', prompt: 'حاصل (x²)(x³) کدام است؟',
      options: ['x⁵', 'x⁶', 'x⁸', '۲x⁵'], answer: 'x^5', alternatives: ['x⁵', 'x^5'],
      hint: 'در ضرب توان‌های هم‌پایه، نماها جمع می‌شوند.', explanation: 'x² · x³ = x^(۲+۳) = x⁵.'
    },
    {
      type: 'truefalse', subject: 'هندسه', prompt: 'در هر متوازی‌الاضلاع، دو قطر یکدیگر را نصف می‌کنند.',
      options: ['درست', 'نادرست'], answer: 'درست',
      hint: 'به دو مثلث ایجادشده توسط قطرها فکر کن.', explanation: 'این ویژگی یکی از خواص معروف متوازی‌الاضلاع است.'
    },
    {
      type: 'descriptive', subject: 'هندسه', prompt: 'محیط دایره‌ای به شعاع ۵ را بر حسب π بنویسید.',
      options: [], answer: '10π', alternatives: ['10pi', '۱۰π', '۱۰pi', '10π'],
      hint: 'محیط دایره = ۲πr.', explanation: 'محیط = ۲ × π × ۵ = ۱۰π (حدود ۳۱٫۴).'
    },
    {
      type: 'blank', subject: 'هندسه', prompt: 'در مثلث قائم‌الزاویه‌ای که دو ضلع قائم آن ۶ و ۸ است، طول وتر چند است؟',
      options: [], answer: '10', alternatives: ['۱۰'],
      hint: 'از قضیه فیثاغورس استفاده کن: a² + b² = c².', explanation: '۶² + ۸² = ۳۶ + ۶۴ = ۱۰۰؛ پس وتر = ۱۰.'
    },
    {
      type: 'blank', subject: 'آمار و احتمال', prompt: 'احتمال آمدن عدد زوج در پرتاب یک تاس سالم چند است؟',
      options: [], answer: '1/2', alternatives: ['۱/۲', '0.5', '۰٫۵', '۰.۵'],
      hint: 'سه عدد زوج از شش حالت ممکن وجود دارد.', explanation: 'حالت‌های مطلوب {۲، ۴، ۶} و کل حالت‌ها ۶ است؛ پس احتمال = ۳/۶ = ۱/۲.'
    }
  ],
  '9': [
    {
      type: 'mcq', subject: 'جبر', prompt: 'حاصل (a²)³ کدام است؟',
      options: ['a⁵', 'a⁶', 'a⁸', 'a⁹'], answer: 'a^6', alternatives: ['a⁶', 'a^6'],
      hint: 'توانِ توان را با ضرب نماها به دست می‌آوریم.', explanation: '(a²)³ = a^(۲×۳) = a⁶.'
    },
    {
      type: 'mcq', subject: 'اعداد', prompt: 'حاصل ۲ به توان ۳− کدام است؟',
      options: ['۸', '۸−', '۱/۸', '۱/۸−'], answer: '1/8', alternatives: ['۱/۸', '0.125', '۰٫۱۲۵'],
      hint: 'a^(−n) = ۱/a^n.', explanation: '۲^(−۳) = ۱/۲³ = ۱/۸.'
    },
    {
      type: 'truefalse', subject: 'اعداد', prompt: 'هر عدد گنگ یک عدد حقیقی است.',
      options: ['درست', 'نادرست'], answer: 'درست',
      hint: 'اعداد حقیقی از اعداد گویا و گنگ تشکیل شده‌اند.', explanation: 'مجموعه اعداد حقیقی شامل اعداد گویا و گنگ است؛ پس هر عدد گنگ حقیقی است.'
    },
    {
      type: 'descriptive', subject: 'جبر', prompt: 'معادله x² − ۵x + ۶ = ۰ را حل کنید.',
      options: [], answer: 'x=2 یا x=3', alternatives: ['x=2,x=3', 'x=3,x=2', 'x=2 یا x=3', 'x=3 یا x=2', '2,3', '3,2', 'x1=2,x2=3', 'x1=3,x2=2'],
      hint: 'دو عدد را پیدا کن که حاصل‌ضربشان ۶ و مجموعشان ۵ باشد.', explanation: 'x² − ۵x + ۶ = (x − ۲)(x − ۳)؛ پس x = ۲ یا x = ۳.'
    },
    {
      type: 'descriptive', subject: 'جبر', prompt: 'نامساوی ۲x − ۳ < ۷ را حل کنید.',
      options: [], answer: 'x<5', alternatives: ['x < 5', 'x<5', 'x<۵', 'x < ۵'],
      hint: 'ابتدا ۳ را به دو طرف اضافه کن، سپس بر ۲ تقسیم کن.', explanation: '۲x < ۱۰ و چون ۲ مثبت است، جهت نامساوی عوض نمی‌شود؛ پس x < ۵.'
    },
    {
      type: 'blank', subject: 'جبر', prompt: 'عبارت ۴x² − ۹ را تجزیه کنید.',
      options: [], answer: '(2x-3)(2x+3)', alternatives: ['(2x+3)(2x-3)', '(۲x−۳)(۲x+۳)', '(2x−3)(2x+3)'],
      hint: 'این عبارت تفاضل دو مربع است: (۲x)² − ۳².', explanation: '۴x² − ۹ = (۲x)² − ۳² = (۲x − ۳)(۲x + ۳).'
    },
    {
      type: 'blank', subject: 'هندسه', prompt: 'اگر دو مثلث متشابه باشند و نسبت تشابه (نسبت اضلاع متناظر) ۲ باشد، نسبت محیط آن‌ها چند است؟',
      options: [], answer: '2', alternatives: ['۲', '2 به 1', '۲ به ۱', '2/1'],
      hint: 'در شکل‌های متشابه، نسبت محیط‌ها با نسبت تشابه برابر است.', explanation: 'نسبت محیط‌ها برابر نسبت تشابه، یعنی ۲ است. (نسبت مساحت‌ها ۴ می‌شود.)'
    },
    {
      type: 'mcq', subject: 'هندسه', prompt: 'مقدار sin ۳۰° کدام است؟',
      options: ['۱/۲', '۲√/۲', '۳√/۲', '۱'], answer: '1/2', alternatives: ['۱/۲', '0.5', '۰٫۵'],
      hint: 'در مثلث قائم‌الزاویه ۳۰−۶۰−۹۰، ضلع روبه‌روی زاویه ۳۰ درجه نصف وتر است.', explanation: 'sin ۳۰° = ضلع روبه‌رو ÷ وتر = ۱/۲.'
    },
    {
      type: 'blank', subject: 'هندسه', prompt: 'مقدار tan ۴۵° چند است؟',
      options: [], answer: '1', alternatives: ['۱'],
      hint: 'در مثلث قائم‌الزاویه متساوی‌الساقین، دو ضلع قائم برابرند.', explanation: 'tan ۴۵° = ۱.'
    },
    {
      type: 'blank', subject: 'اعداد', prompt: 'مجموعه اعداد طبیعی کوچک‌تر از ۵ را با نماد مجموعه بنویسید.',
      options: [], answer: '{1,2,3,4}', alternatives: ['{1,2,3,4}', '{۱,۲,۳,۴}', '{4,3,2,1}', '{1،2،3،4}'],
      hint: 'اعداد طبیعی از ۱ شروع می‌شوند: ۱، ۲، ۳، …', explanation: 'اعداد طبیعی کوچک‌تر از ۵ عبارت‌اند از ۱، ۲، ۳ و ۴؛ پس {۱، ۲، ۳، ۴}.'
    }
  ]
};

/** Subject of a textbook item, taken from its skill, topic, chapter, lesson and wording. */
export function subjectOfText(text: string): string {
  if (/آمار|احتمال|میانگین|میانه|نمودار|دسته‌بندی داده|تاس|سکه|گردونه|پیشامد/i.test(text)) return 'آمار و احتمال';
  if (/مجموعه|اجتماع|اشتراک|نمودار ون|عضو/i.test(text)) return 'مجموعه‌ها';
  if (/هندسه|مثلث|دایره|زاویه|محیط|مساحت|حجم|فیثاغورس|تشابه|تقارن|وتر|سینوس|کسینوس|تانژانت|\bsin\b|\bcos\b|\btan\b|بردار|مختصات|انتقال|دوران|هم‌نهشت|چندضلعی|استدلال|اثبات|عمود|موازی|پاره‌خط|منشور|هرم|استوانه|مخروط|کره/i.test(text)) return 'هندسه';
  if (/جبر|معادله|چندجمله‌ای|اتحاد|تجزیه|نامساوی|نامعادله|عبارت|ضریب|متغیر|الگو|دستگاه|شیب|تابع/i.test(text)) return 'جبر';
  return 'اعداد';
}

/** Convert a textbook-library question into a worksheet question. */
export function worksheetQuestionFromItem(item: TBItem, id = uid('q')): WorksheetQuestion {
  const type: QuestionType = item.qtype === 'mcq' ? 'mcq' : item.qtype === 'truefalse' ? 'truefalse' : 'blank';
  const steps = [...(item.solution ?? []), item.mistake ? `اشتباه رایج: ${item.mistake}` : ''].filter(Boolean);
  return {
    id, type,
    prompt: item.body ?? item.title,
    options: type === 'mcq' ? [...(item.options ?? [])] : [],
    answer: item.answer ?? '',
    alternatives: [...(item.alt ?? [])],
    hint: item.hint ?? '',
    explanation: steps.join('\n')
  };
}

const WORKSHEET_QTYPES = new Set(['mcq', 'truefalse', 'blank', 'numeric']);

/** Every authored question of the six bundled textbooks, mapped to the worksheet bank. */
function buildTextbookBank(): BankQuestion[] {
  return ALL_ITEMS
    .filter((item) => item.type === 'question' && Boolean(item.qtype) && WORKSHEET_QTYPES.has(item.qtype!) && Boolean(item.answer))
    .map((item) => {
      const subject = subjectOfText([item.skill, item.topic, item.chapter, item.lesson, item.title, item.body].filter(Boolean).join(' '));
      const question = worksheetQuestionFromItem(item, `tb-${item.id}`);
      const book = BOOKS_BY_ID[item.book];
      return {
        ...question,
        grade: String(item.grade) as Grade,
        subject,
        bookId: item.book,
        source: `${book.shortTitle} — ${item.chapter}`
      };
    });
}

function buildLegacyBank(): BankQuestion[] {
  const out: BankQuestion[] = [];
  for (const grade of Object.keys(BANK) as Grade[]) {
    for (const item of BANK[grade]) out.push({ ...item, id: `legacy-${grade}-${out.length}`, grade, source: 'بانک مکمل' });
  }
  return out;
}

export const TEXTBOOK_BANK: BankQuestion[] = buildTextbookBank();
export const LEGACY_BANK: BankQuestion[] = buildLegacyBank();
const ALL_BANK: BankQuestion[] = [...TEXTBOOK_BANK, ...LEGACY_BANK];

function bankPool(grade: Grade, subject = 'همه مباحث', options: GenerateOptions = {}): BankQuestion[] {
  const excluded = new Set((options.excludePrompts ?? []).map((p) => p.trim()));
  return ALL_BANK.filter((q) => {
    if (q.grade !== grade) return false;
    if (subject && subject !== 'همه مباحث' && q.subject !== subject) return false;
    if (options.bookId && options.bookId !== 'all') {
      if (options.bookId === 'legacy') { if (q.bookId) return false; }
      else if (q.bookId !== options.bookId) return false;
    }
    if (excluded.has(q.prompt.trim())) return false;
    return true;
  });
}

/** Number of questions available for the grade, subject and textbook filters. */
export function countBankQuestions(grade: Grade, subject = 'همه مباحث', options: GenerateOptions = {}): number {
  return bankPool(grade, subject, options).length;
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Build new questions from the local bank: every question of the six textbooks of the grade
 * plus the supplementary bank. No internet is needed. `count <= 0` returns the whole pool.
 */
export function generateQuestions(grade: Grade, subject = 'همه مباحث', count = 5, options: GenerateOptions = {}): WorksheetQuestion[] {
  const pool = bankPool(grade, subject, options);
  const takeAll = count <= 0 || count >= pool.length;
  const picked = takeAll ? pool : shuffled(pool).slice(0, Math.min(count, pool.length));
  return picked.map((item) => ({
    ...item,
    id: uid('q'),
    options: [...item.options],
    alternatives: item.alternatives ? [...item.alternatives] : undefined
  }));
}

export function inferSubject(text: string): string {
  if (/هندسه|مثلث|دایره|زاویه|محیط|مساحت|حجم|فیثاغورس|تشابه|تقارن|وتر|سینوس|کسینوس|تانژانت|sin|cos|tan/i.test(text)) return 'هندسه';
  if (/جبر|معادله|چندجمله|اتحاد|تجزیه|نامساوی|عبارت|x\^|متغیر/i.test(text)) return 'جبر';
  if (/آمار|احتمال|میانگین|میانه|نمودار داده|تاس|سکه/i.test(text)) return 'آمار و احتمال';
  if (/عدد|اول|کسر|توان|رادیکال|ریشه|مجموعه|طبیعی|صحیح|گویا|گنگ|بخش‌پذیری/i.test(text)) return 'اعداد';
  return 'همه مباحث';
}

export function inferGrade(text: string): Grade | null {
  if (/هفتم|7\b|۷/.test(text)) return '7';
  if (/هشتم|8\b|۸/.test(text)) return '8';
  if (/نهم|9\b|۹/.test(text)) return '9';
  return null;
}

/** Normalize text for answer comparison: digits, Arabic/Persian letters, spaces and direction. */
export function normalizeAnswerText(input: string): string {
  return normalizeDigits(input)
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ۀة]/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ؤ]/g, 'و')
    .replace(/[ئ]/g, 'ی')
    .replace(/[−–—]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/√/g, 'sqrt')
    .replace(/π/g, 'pi')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/[\s\u200c\u200f\u200e]/g, '')
    .replace(/[{}]/g, '')
    .replace(/[()[\]（）]/g, '')
    .replace(/[،,]/g, ',')
    .toLowerCase();
}

function numericValue(text: string): number | null {
  try {
    const cleaned = normalizeDigits(text).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
    if (!cleaned.trim() || /[a-zA-Z]/.test(cleaned.replace(/pi|sqrt/gi, ''))) return null;
    const value = evaluateMath(cleaned.replace(/[{}]/g, '').replace(/,/g, ''));
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

/** Check a student's answer against a question, with tolerant numeric comparison. */
export function checkAnswer(question: WorksheetQuestion, response: string): boolean {
  if (!response || !response.trim()) return false;
  const normalized = normalizeAnswerText(response);
  const candidates = [question.answer, ...(question.alternatives ?? [])];
  if (question.type === 'truefalse') normalized.replace(/^درست$/, 'درست');

  for (const candidate of candidates) {
    if (normalized === normalizeAnswerText(candidate)) return true;
  }
  // Numeric equivalence: 0.5 equals 1/2 and 5/6 equals 0.833333...
  const a = numericValue(response);
  if (a !== null) {
    for (const candidate of candidates) {
      const b = numericValue(toEnglishDigits(candidate));
      if (b !== null && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))) return true;
    }
  }
  return false;
}

/** Small parser for the assistant's "بررسی پاسخ: معادله ، مقدار" commands. */
export function parseVerificationCommand(message: string): { equation: string; proposed: string } | null {
  const cleaned = message.trim().replace(/^(لطفا|لطفاً)\s*/, '');
  if (!/^(بررسی|تحلیل)\s*(پاسخ|جواب)?/u.test(cleaned)) return null;
  const rest = cleaned.replace(/^(بررسی|تحلیل)\s*(پاسخ|جواب)?\s*[:：]?\s*/u, '');
  const parts = rest.split(/[،,;؛\n]+/).map((p) => p.trim()).filter(Boolean);
  // The proposal can be "x = 4", "4" or "1/2"; verifyProposedSolution accepts all three.
  if (parts.length >= 2 && parts[0].includes('=')) {
    return { equation: parts[0], proposed: parts[1] };
  }
  return null;
}
