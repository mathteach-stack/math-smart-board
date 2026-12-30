import type { AppState, Project, TextbookSessionState, Worksheet } from '../types';
import { DEFAULT_TRANSFORM_PARAMS } from './geometry';
import { DEFAULT_GEO_VIEW, clampGeoView } from './viewport';
import { createBoardState, hydrateBoard } from './boardPages';
import { LESSON_SECTION_IDS } from '../data/textbook/lesson';
import type { TBGradeFilter } from '../data/textbook/types';

const GRADE_FILTERS: TBGradeFilter[] = ['all', 'enrichment', 7, 8, 9];

export const DEFAULT_TEXTBOOK_SESSION: TextbookSessionState = {
  view: 'library', grade: 'all', bookId: 'all', chapterNo: 'all', lesson: 'all',
  section: 'all', itemId: null, workspaceOpen: false, scrollTop: 0, activityProgress: {}
};

export function hydrateTextbookSession(raw: unknown): TextbookSessionState {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<TextbookSessionState>;
  const view = data.view === 'lesson' || data.view === 'dashboard' || data.view === 'library' ? data.view : 'library';
  const section = data.section === 'all' || LESSON_SECTION_IDS.includes(data.section as never) ? data.section : 'all';
  const progress: Record<string, number[]> = {};
  if (data.activityProgress && typeof data.activityProgress === 'object') {
    for (const [key, value] of Object.entries(data.activityProgress)) {
      if (Array.isArray(value)) progress[key] = value.filter((n) => typeof n === 'number' && Number.isFinite(n));
    }
  }
  return {
    view,
    grade: GRADE_FILTERS.includes(data.grade as TBGradeFilter) ? (data.grade as TBGradeFilter) : 'all',
    bookId: typeof data.bookId === 'string' && data.bookId ? data.bookId : 'all',
    chapterNo: typeof data.chapterNo === 'number' && Number.isFinite(data.chapterNo) ? data.chapterNo : 'all',
    lesson: typeof data.lesson === 'string' && data.lesson ? data.lesson : 'all',
    section: section as TextbookSessionState['section'],
    itemId: typeof data.itemId === 'string' ? data.itemId : null,
    workspaceOpen: Boolean(data.workspaceOpen),
    scrollTop: typeof data.scrollTop === 'number' && data.scrollTop >= 0 ? data.scrollTop : 0,
    activityProgress: progress
  };
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export const DEFAULT_WORKSHEET: Worksheet = {
  id: 'worksheet_default',
  title: 'کاربرگ تمرین ریاضی',
  grade: '8',
  subject: 'همه مباحث',
  instructions: 'هر سؤال را با دقت بخوانید. پاسخ‌ها را در جای خالی بنویسید. برای سؤال‌های تشریحی، مراحل حل را بنویسید.',
  teacherNotes: '',
  showAnswerKey: true,
  questions: []
};

export function createDefaultState(): AppState {
  return {
    version: 1,
    textbook: { ...DEFAULT_TEXTBOOK_SESSION, activityProgress: {} },
    board: createBoardState(),
    expressions: {
      mode: 'math',
      input: '2/3 + 1/6',
      latexInput: '\\frac{a+b}{2} \\quad , \\quad [1, 3)',
      result: null,
      error: null,
      history: [],
      past: [],
      future: []
    },
    algebra: {
      left: '2x + 3',
      right: '11',
      solution: null,
      error: null
    },
    geometry: {
      shape: 'triangle',
      triangle: { A: { x: 2, y: 1 }, B: { x: 7, y: 1 }, C: { x: 4, y: 5 } },
      circle: { O: { x: 5, y: 4 }, P: { x: 8, y: 4 } },
      vector: { P: { x: 2, y: 2 }, Q: { x: 5, y: 4 } },
      showGrid: true,
      snap: true,
      transform: 'none',
      transformParams: { ...DEFAULT_TRANSFORM_PARAMS },
      showMidpoints: false,
      showBisector: false,
      view: { ...DEFAULT_GEO_VIEW },
      gridStep: 'auto',
      objects: []
    },
    graph: {
      functions: [
        { id: 'fn_1', expr: 'a*x^2 + b*x + c', color: 0, visible: true },
        { id: 'fn_2', expr: '2*x + 1', color: 1, visible: true }
      ],
      sliders: { a: 1, b: 0, c: 0 },
      view: { xMin: -8, xMax: 8, yMin: -6, yMax: 10 },
      showGrid: true,
      inequality: { enabled: false, text: 'y >= x^2 - 2' }
    },
    three: {
      solid: 'cube',
      size: 2,
      height: 3,
      depth: 1.5,
      color: '#6366f1',
      autoRotate: true,
      wireframe: false,
      crossSection: false,
      showNet: false
    },
    animation: {
      templateId: 'squareIdentity',
      speed: 1,
      repeat: false,
      visible: { stages: true, labels: true, axes: true },
      custom: null
    },
    assistant: {
      messages: [],
      online: false,
      lastPractice: []
    },
    worksheet: { ...DEFAULT_WORKSHEET, questions: [] },
    settings: {
      role: 'teacher',
      numerals: 'fa',
      fontSize: 'md',
      highContrast: false,
      colorBlind: false
    }
  };
}

/** Merge loaded JSON with defaults so old or partial files still open safely. */
export function hydrateState(raw: unknown): AppState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<AppState>;
  return {
    version: 1,
    textbook: hydrateTextbookSession(data.textbook),
    board: hydrateBoard(data.board),
    expressions: { ...base.expressions, ...(data.expressions ?? {}) },
    algebra: { ...base.algebra, ...(data.algebra ?? {}) },
    geometry: {
      ...base.geometry, ...(data.geometry ?? {}),
      triangle: { ...base.geometry.triangle, ...(data.geometry?.triangle ?? {}) },
      circle: { ...base.geometry.circle, ...(data.geometry?.circle ?? {}) },
      vector: {
        P: { ...base.geometry.vector.P, ...(data.geometry?.vector?.P ?? {}) },
        Q: { ...base.geometry.vector.Q, ...(data.geometry?.vector?.Q ?? {}) }
      },
      transformParams: { ...DEFAULT_TRANSFORM_PARAMS, ...(data.geometry?.transformParams ?? {}) },
      view: clampGeoView(data.geometry?.view ? { ...DEFAULT_GEO_VIEW, ...data.geometry.view } : { ...DEFAULT_GEO_VIEW }),
      gridStep: typeof data.geometry?.gridStep === 'number' && data.geometry.gridStep > 0 ? data.geometry.gridStep : 'auto',
      objects: Array.isArray(data.geometry?.objects)
        ? data.geometry!.objects.filter((o) => o && typeof o.id === 'string' && Array.isArray(o.points) && o.points.length >= 2).map((o) => ({ id: o.id, kind: o.kind, points: o.points.map((p) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 })) }))
        : []
    },
    graph: {
      ...base.graph, ...(data.graph ?? {}),
      sliders: { ...base.graph.sliders, ...(data.graph?.sliders ?? {}) },
      view: { ...base.graph.view, ...(data.graph?.view ?? {}) },
      inequality: { ...base.graph.inequality, ...(data.graph?.inequality ?? {}) },
      functions: Array.isArray(data.graph?.functions) ? data.graph.functions : base.graph.functions
    },
    three: { ...base.three, ...(data.three ?? {}) },
    animation: {
      ...base.animation, ...(data.animation ?? {}),
      visible: { ...base.animation.visible, ...(data.animation?.visible ?? {}) }
    },
    assistant: {
      ...base.assistant, ...(data.assistant ?? {}),
      messages: Array.isArray(data.assistant?.messages) ? data.assistant.messages : []
    },
    worksheet: {
      ...base.worksheet, ...(data.worksheet ?? {}),
      questions: Array.isArray(data.worksheet?.questions) ? data.worksheet.questions : []
    },
    settings: { ...base.settings, ...(data.settings ?? {}) }
  };
}

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  grade: '7' | '8' | '9';
  subject: string;
  icon: string;
  build: () => AppState;
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'tpl_linear', name: 'درس معادله خطی', description: 'معادله ۲x + ۳ = ۱۱ با مراحل حل و انیمیشن موازنه', grade: '8', subject: 'جبر', icon: '⚖️',
    build: () => {
      const s = createDefaultState();
      s.algebra = { left: '2x + 3', right: '11', solution: null, error: null };
      s.animation.templateId = 'equation';
      s.animation.custom = null;
      return s;
    }
  },
  {
    id: 'tpl_geometry', name: 'آزمایشگاه مثلث', description: 'مثلث پویا با اندازه‌گیری زاویه‌ها و تقارن محوری', grade: '7', subject: 'هندسه', icon: '📐',
    build: () => {
      const s = createDefaultState();
      s.geometry.shape = 'triangle';
      s.geometry.transform = 'reflectY';
      s.geometry.showMidpoints = true;
      return s;
    }
  },
  {
    id: 'tpl_graph', name: 'خانواده سهمی‌ها', description: 'کاوش ضریب‌های a، b و c در نمودار تابع درجه دوم', grade: '9', subject: 'تابع', icon: '📈',
    build: () => {
      const s = createDefaultState();
      s.graph.sliders = { a: 1, b: -2, c: -3 };
      s.graph.view = { xMin: -6, xMax: 8, yMin: -10, yMax: 8 };
      return s;
    }
  },
  {
    id: 'tpl_solid', name: 'حجم و سطح استوانه', description: 'بررسی سه‌بعدی استوانه، برش و گسترده آن', grade: '8', subject: 'هندسه', icon: '🧊',
    build: () => {
      const s = createDefaultState();
      s.three.solid = 'cylinder';
      s.three.crossSection = true;
      s.three.autoRotate = false;
      return s;
    }
  }
];

export function makeProject(name: string, data: AppState, meta?: Partial<Pick<Project, 'grade' | 'subject' | 'id' | 'createdAt'>>): Project {
  const now = Date.now();
  return {
    id: meta?.id ?? uid('project'),
    name: name.trim() || 'پروژه بدون نام',
    grade: meta?.grade ?? data.worksheet.grade,
    subject: meta?.subject ?? data.worksheet.subject,
    createdAt: meta?.createdAt ?? now,
    updatedAt: now,
    data: hydrateState(data)
  };
}
