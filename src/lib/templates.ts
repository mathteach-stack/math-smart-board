import type { AppState, Grade } from '../types';
import { createDefaultState, hydrateState, uid } from './defaults';
import { DEFAULT_TRANSFORM_PARAMS } from './geometry';
import { patchActiveElements } from './boardPages';

export type TemplateCategory =
  | 'equation' | 'fractions' | 'powers' | 'identities' | 'transformations' | 'angles'
  | 'polygons' | 'coordinates' | 'solids' | 'graphs' | 'puzzles' | 'other';

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string; icon: string }[] = [
  { id: 'equation', label: 'حل معادله', icon: '⚖️' },
  { id: 'fractions', label: 'کسرها', icon: '½' },
  { id: 'powers', label: 'توان و ریشه', icon: '√' },
  { id: 'identities', label: 'اتحادهای جبری', icon: 'x²' },
  { id: 'transformations', label: 'تبدیل‌های هندسی', icon: '🔄' },
  { id: 'angles', label: 'رابطه زاویه‌ها', icon: '∠' },
  { id: 'polygons', label: 'ویژگی‌های چندضلعی', icon: '⬠' },
  { id: 'coordinates', label: 'هندسه مختصاتی', icon: '📍' },
  { id: 'solids', label: 'شکل‌های سه‌بعدی', icon: '🧊' },
  { id: 'graphs', label: 'نمودار تابع', icon: '📈' },
  { id: 'puzzles', label: 'معماهای ریاضی', icon: '🧩' },
  { id: 'other', label: 'سایر', icon: '📁' }
];

export interface SavedTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  grade: Grade;
  subject: string;
  createdAt: number;
  updatedAt: number;
  data: AppState;
}

export interface BuiltinTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  grade: Grade;
  subject: string;
  icon: string;
  build: () => AppState;
}

function templateState(edit: (state: AppState) => void): AppState {
  const s = createDefaultState();
  edit(s);
  return s;
}

/** Built-in reusable templates. Every item is produced by this app and is marked «الگوی ساخته برنامه». */
export const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  {
    id: 'tpl_linear', name: 'درس معادله خطی', description: 'معادله ۲x + ۳ = ۱۱ با مراحل حل و انیمیشن موازنه.', category: 'equation', grade: '8', subject: 'جبر', icon: '⚖️',
    build: () => templateState((s) => {
      s.algebra = { left: '2x + 3', right: '11', solution: null, error: null };
      s.animation.templateId = 'equation';
    })
  },
  {
    id: 'tpl_fractions', name: 'جمع کسرها', description: 'جمع ۲/۳ و ۱/۶ با نمایش کسر عمودی و کاشی‌های کسری.', category: 'fractions', grade: '7', subject: 'کسرها', icon: '½',
    build: () => templateState((s) => {
      s.expressions.input = '2/3 + 1/6';
      s.board = patchActiveElements(s.board, [{ id: uid('el'), type: 'formula', color: '#312e81', strokeWidth: 2, visible: true, x: 160, y: 140, expr: '2/3 + 1/6', fontSize: 72 }]);
    })
  },
  {
    id: 'tpl_powers', name: 'ضرب توان‌ها', description: 'محاسبه ۲^۳ × ۲^۲ و ریشه دوم با موتور عبارت‌ها.', category: 'powers', grade: '9', subject: 'توان و ریشه', icon: '√',
    build: () => templateState((s) => {
      s.expressions.input = '2^3 * 2^2';
      s.board = patchActiveElements(s.board, [{ id: uid('el'), type: 'formula', color: '#312e81', strokeWidth: 2, visible: true, x: 160, y: 140, expr: 'sqrt(16) + 2^3', fontSize: 72 }]);
    })
  },
  {
    id: 'tpl_identities', name: 'اتحاد مربع کامل', description: 'بسط (x + 2)^2 و نمایش هندسی اتحاد با کاشی‌های جبری.', category: 'identities', grade: '9', subject: 'عبارت‌های جبری', icon: 'x²',
    build: () => templateState((s) => {
      s.expressions.input = '(x + 2)^2';
      s.animation.templateId = 'squareIdentity';
      s.board = patchActiveElements(s.board, [{ id: uid('el'), type: 'formula', color: '#312e81', strokeWidth: 2, visible: true, x: 160, y: 140, expr: '(x + 2)^2', fontSize: 72 }]);
    })
  },
  {
    id: 'tpl_transformations', name: 'دوران حول مرکز دلخواه', description: 'مثلث پویا با دوران ۹۰ درجه حول نقطه (۴، ۲) و پخش متحرک.', category: 'transformations', grade: '8', subject: 'تبدیل‌های هندسی', icon: '🔄',
    build: () => templateState((s) => {
      s.geometry.shape = 'triangle';
      s.geometry.transform = 'rotateAny';
      s.geometry.transformParams = { ...DEFAULT_TRANSFORM_PARAMS, angle: 90, cx: 4, cy: 2 };
    })
  },
  {
    id: 'tpl_angles', name: 'زاویه‌های مثلث', description: 'مثلث پویا با وسط ضلع‌ها و بررسی مجموع زاویه‌ها.', category: 'angles', grade: '8', subject: 'هندسه', icon: '∠',
    build: () => templateState((s) => {
      s.geometry.shape = 'triangle';
      s.geometry.showMidpoints = true;
      s.geometry.transform = 'none';
    })
  },
  {
    id: 'tpl_polygons', name: 'دایره محیطی چندضلعی', description: 'عمودمنصف‌ها، دایره گذرنده از سه رأس و مرکز آن.', category: 'polygons', grade: '9', subject: 'هندسه', icon: '⬠',
    build: () => templateState((s) => {
      s.geometry.shape = 'triangle';
      s.geometry.showBisector = true;
    })
  },
  {
    id: 'tpl_coordinates', name: 'خط و مختصات', description: 'رسم دو خط در دستگاه مختصات و بررسی نقطه تقاطع.', category: 'coordinates', grade: '8', subject: 'مختصات', icon: '📍',
    build: () => templateState((s) => {
      s.graph.functions = [
        { id: 'fn_1', expr: 'x + 1', color: 0, visible: true },
        { id: 'fn_2', expr: '-2*x + 5', color: 1, visible: true }
      ];
      s.graph.view = { xMin: -6, xMax: 8, yMin: -6, yMax: 8 };
    })
  },
  {
    id: 'tpl_solid', name: 'حجم و سطح استوانه', description: 'بررسی سه‌بعدی استوانه، برش و گسترده آن.', category: 'solids', grade: '8', subject: 'حجم و مساحت', icon: '🧊',
    build: () => templateState((s) => {
      s.three.solid = 'cylinder';
      s.three.crossSection = true;
      s.three.autoRotate = false;
    })
  },
  {
    id: 'tpl_graph', name: 'خانواده سهمی‌ها', description: 'کاوش ضریب‌های a، b و c در نمودار تابع درجه دوم.', category: 'graphs', grade: '9', subject: 'تابع', icon: '📈',
    build: () => templateState((s) => {
      s.graph.sliders = { a: 1, b: -2, c: -3 };
      s.graph.view = { xMin: -6, xMax: 8, yMin: -10, yMax: 8 };
    })
  },
  {
    id: 'tpl_puzzle', name: 'معمای عددهای متوالی', description: 'معلم‌ساخته: سه عدد طبیعی متوالی که جمعشان ۳۶ است؛ عدد وسط چند است؟', category: 'puzzles', grade: '7', subject: 'معما', icon: '🧩',
    build: () => templateState((s) => {
      s.worksheet.title = 'معمای عددهای متوالی';
      s.worksheet.grade = '7';
      s.worksheet.subject = 'معما';
      s.worksheet.questions = [{
        id: uid('q'), type: 'descriptive',
        prompt: 'سه عدد طبیعی متوالی جمعشان ۳۶ است. عدد وسط چند است؟', options: [], answer: '12', alternatives: ['۱۲'],
        hint: 'اگر عدد وسط را x بگیریم، عددهای قبل و بعد x−۱ و x+۱ هستند.', explanation: 'x − 1 + x + x + 1 = 36 پس 3x = 36 و x = 12.'
      }];
    })
  }
];

const STORAGE_KEY = 'riazi.templates.v1';

function isCategory(value: unknown): value is TemplateCategory {
  return TEMPLATE_CATEGORIES.some((c) => c.id === value);
}

function isGrade(value: unknown): value is Grade {
  return value === '7' || value === '8' || value === '9';
}

export function loadUserTemplates(): SavedTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is SavedTemplate => Boolean(t && typeof t.id === 'string' && typeof t.name === 'string' && t.data))
      .map((t) => ({
        ...t,
        category: isCategory(t.category) ? t.category : 'other',
        grade: isGrade(t.grade) ? t.grade : '8',
        subject: typeof t.subject === 'string' ? t.subject : 'عمومی',
        description: typeof t.description === 'string' ? t.description : '',
        data: hydrateState(t.data)
      }));
  } catch {
    return [];
  }
}

export function saveUserTemplates(list: SavedTemplate[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    throw new Error('فضای ذخیره‌سازی مرورگر برای کتابخانه الگوها کافی نیست.');
  }
}

/** Build a template from the current application state. */
export function makeTemplateFromState(name: string, state: AppState, meta: { category: TemplateCategory; grade: Grade; subject: string; description: string }): SavedTemplate {
  const now = Date.now();
  return {
    id: uid('tpl'), name: name.trim() || 'الگوی بدون نام', description: meta.description.trim(), category: meta.category,
    grade: meta.grade, subject: meta.subject.trim() || 'عمومی', createdAt: now, updatedAt: now,
    data: hydrateState(JSON.parse(JSON.stringify(state)))
  };
}

export function exportTemplatesJson(templates: SavedTemplate[]): string {
  return JSON.stringify({ format: 'riazi-smart-board-templates', version: 1, exportedAt: new Date().toISOString(), templates }, null, 2);
}

/** Import templates from an exported JSON file or a project file. Throws a Persian error when invalid. */
export function parseTemplatesImport(text: string): SavedTemplate[] {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error('فایل انتخاب‌شده JSON معتبر نیست.'); }
  const list: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { templates?: unknown[] }).templates)
      ? (parsed as { templates: unknown[] }).templates
      : [];
  const out: SavedTemplate[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Record<string, unknown>;
    if (typeof t.name !== 'string') continue;
    const rawData = (t.data && typeof t.data === 'object' ? t.data : t) as unknown;
    try {
      const data = hydrateState(rawData);
      const now = Date.now();
      out.push({
        id: uid('tpl'), name: t.name.trim() || 'الگوی واردشده',
        description: typeof t.description === 'string' ? t.description : '',
        category: isCategory(t.category) ? t.category : 'other',
        grade: isGrade(t.grade) ? t.grade : data.worksheet.grade,
        subject: typeof t.subject === 'string' && t.subject ? t.subject : 'عمومی',
        createdAt: now, updatedAt: now, data
      });
    } catch {
      // Skip items that cannot be read as a template.
    }
  }
  if (!out.length) throw new Error('در این فایل الگوی معتبری پیدا نشد.');
  return out;
}

export function templateCategoryLabel(category: TemplateCategory): string {
  return TEMPLATE_CATEGORIES.find((c) => c.id === category)?.label ?? 'سایر';
}

export function templateCategoryIcon(category: TemplateCategory): string {
  return TEMPLATE_CATEGORIES.find((c) => c.id === category)?.icon ?? '📁';
}
