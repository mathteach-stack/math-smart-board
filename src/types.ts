import type { GraphView } from './lib/graphing';
import type { Point, TransformParams } from './lib/geometry';
import type { GeoViewport } from './lib/viewport';
import type { TBGradeFilter } from './data/textbook/types';
import type { LessonSectionId } from './data/textbook/lesson';

export type { TransformParams };

export type TabId =
  | 'board' | 'lab' | 'library' | 'expressions' | 'algebra' | 'geometry' | 'graph'
  | 'three' | 'animation' | 'assistant' | 'worksheet' | 'projects'
  | 'textbook' | 'conceptAnim';

export type Numerals = 'fa' | 'en';
export type UserRole = 'teacher' | 'student';
export type FontSize = 'sm' | 'md' | 'lg';

export interface Settings {
  role: UserRole;
  numerals: Numerals;
  fontSize: FontSize;
  highContrast: boolean;
  colorBlind: boolean;
}

export type BoardElementType = 'path' | 'line' | 'rect' | 'ellipse' | 'text' | 'formula' | 'image';

export interface BoardElement {
  id: string;
  type: BoardElementType;
  color: string;
  strokeWidth: number;
  opacity?: number;
  visible: boolean;
  points?: { x: number; y: number }[];
  x?: number;
  y?: number;
  x2?: number;
  y2?: number;
  w?: number;
  h?: number;
  text?: string;
  expr?: string;
  src?: string;
  fontSize?: number;
  /** Id of the uploaded PDF stored on this device (for image elements rendered from a PDF). */
  pdfId?: string;
  /** Current PDF page shown by this element (1-based). */
  pdfPage?: number;
  /** Total number of pages in the uploaded PDF. */
  pdfPages?: number;
  /** Id of the related concept-animation item; tapping the element opens that animation. */
  animItemId?: string;
  /** Label of the textbook page shown by this image (set when a lesson page is placed on the board). */
  lessonPage?: string;
  /** Paragraph width of a text note in board units. The right edge of the paragraph is x; RTL text wraps to the left. */
  wrapWidth?: number;
}

export type BoardBackground = 'grid' | 'dots' | 'plain' | 'ruled';

export interface BoardPage {
  id: string;
  title: string;
  elements: BoardElement[];
}

export interface BoardState {
  /** All board pages. The active page and its elements are chosen with `activePageId`. */
  pages: BoardPage[];
  activePageId: string;
  background: BoardBackground;
}

export interface ExpressionResult {
  operation: string;
  input: string;
  text: string;
  tex: string;
}

export interface ExpressionHistoryItem extends ExpressionResult {
  id: string;
  time: number;
}

export interface ExpressionSnapshot {
  input: string;
  latexInput: string;
  mode: 'math' | 'latex';
  result: ExpressionResult | null;
}

export interface ExpressionsState {
  mode: 'math' | 'latex';
  input: string;
  latexInput: string;
  result: ExpressionResult | null;
  error: string | null;
  history: ExpressionHistoryItem[];
  past: ExpressionSnapshot[];
  future: ExpressionSnapshot[];
}

export interface AlgebraState {
  left: string;
  right: string;
  solution: import('./lib/algebra').Solution | null;
  error: string | null;
}

export type GeometryShape = 'triangle' | 'circle' | 'parallel' | 'perpendicular' | 'vector' | 'multi';
export type TransformKind =
  | 'none' | 'reflectX' | 'reflectY' | 'origin' | 'rotate90' | 'rotate180' | 'translate'
  | 'rotateAny' | 'central' | 'reflectAxis' | 'translateVec' | 'scale';

export interface GeometryState {
  shape: GeometryShape;
  triangle: { A: Point; B: Point; C: Point };
  circle: { O: Point; P: Point };
  /** Independent vector from P to Q (components, length and direction). */
  vector: { P: Point; Q: Point };
  showGrid: boolean;
  snap: boolean;
  transform: TransformKind;
  transformParams: TransformParams;
  showMidpoints: boolean;
  showBisector: boolean;
  /** Saved viewport (centre in world units, pixels per world unit). */
  view: GeoViewport;
  /** Grid spacing in world units, or 'auto' for an adaptive grid. */
  gridStep: number | 'auto';
  /** Objects of the multi-shape board (several shapes together, multi-select, copy/cut/delete). */
  objects: import('./lib/geoObjects').GeoObject[];
}

/** Saved teaching position of the textbook tab (restored with autosave and projects). */
export interface TextbookSessionState {
  view: 'library' | 'lesson' | 'dashboard' | 'pages';
  grade: TBGradeFilter;
  bookId: string;
  chapterNo: number | 'all';
  lesson: string;
  section: LessonSectionId | 'all';
  itemId: string | null;
  workspaceOpen: boolean;
  scrollTop: number;
  /** Checked steps of each activity, by item id. */
  activityProgress: Record<string, number[]>;
}

export interface GraphFunction {
  id: string;
  expr: string;
  color: number;
  visible: boolean;
}

export interface GraphState {
  functions: GraphFunction[];
  sliders: { a: number; b: number; c: number };
  view: GraphView;
  showGrid: boolean;
  inequality: { enabled: boolean; text: string };
}

export type SolidKind = 'cube' | 'cuboid' | 'prism' | 'pyramid' | 'cylinder' | 'cone' | 'sphere';

export interface ThreeState {
  solid: SolidKind;
  size: number;
  height: number;
  depth: number;
  color: string;
  autoRotate: boolean;
  wireframe: boolean;
  crossSection: boolean;
  showNet: boolean;
}

export type AnimationTemplateId = 'equation' | 'squareIdentity' | 'factoring' | 'reflect' | 'rotate' | 'translate';

export interface AnimationState {
  templateId: AnimationTemplateId;
  speed: number;
  repeat: boolean;
  visible: { stages: boolean; labels: boolean; axes: boolean };
  custom: import('./lib/algebra').Solution | null;
  /** Incremented by presets to request an immediate autoplay. */
  autoplayToken?: number;
}

export type QuestionType = 'mcq' | 'truefalse' | 'blank' | 'descriptive';
export type Grade = '7' | '8' | '9';

export interface WorksheetQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  answer: string;
  alternatives?: string[];
  hint?: string;
  explanation?: string;
  /** Book/chapter the question comes from, when it was taken from a textbook. */
  source?: string;
}

export interface Worksheet {
  id: string;
  title: string;
  grade: Grade;
  subject: string;
  instructions: string;
  teacherNotes: string;
  questions: WorksheetQuestion[];
  showAnswerKey: boolean;
}

export interface ChatFormula {
  label?: string;
  tex: string;
}

export interface AssistantAction {
  type: 'animateEquation' | 'openAlgebra' | 'addToBoard' | 'openWorksheet' | 'openTab';
  label: string;
  payload?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  formulas?: ChatFormula[];
  actions?: AssistantAction[];
  time: number;
  source?: 'local' | 'online';
  error?: boolean;
}

export interface PracticeQuestion {
  prompt: string;
  hint?: string;
  answer: string;
  type: QuestionType;
}

export interface AssistantState {
  messages: ChatMessage[];
  online: boolean;
  lastPractice: PracticeQuestion[];
  /** A question sent from another tab (board drawer) and handled on the next assistant render. */
  pendingPrompt?: string;
}

export interface AppState {
  version: 1;
  textbook: TextbookSessionState;
  board: BoardState;
  expressions: ExpressionsState;
  algebra: AlgebraState;
  geometry: GeometryState;
  graph: GraphState;
  three: ThreeState;
  animation: AnimationState;
  assistant: AssistantState;
  worksheet: Worksheet;
  settings: Settings;
}

export interface Project {
  id: string;
  name: string;
  grade: Grade;
  subject: string;
  createdAt: number;
  updatedAt: number;
  data: AppState;
}

export interface AppContextValue {
  state: AppState;
  update: (patch: Partial<AppState>) => void;
  notify: (message: string, type?: 'success' | 'info' | 'error') => void;
  persian: boolean;
  goToTab: (tab: TabId) => void;
  saveProjectAs: (name: string) => Promise<void>;
  projectVersion: number;
  addBoardFormula: (expr: string, label?: string) => void;
  /** Add a ready-made LaTeX formula card to the board. */
  addBoardTex: (tex: string, label?: string) => void;
  /** Add a plain Persian note to the board. */
  addBoardNote: (text: string, label?: string) => void;
  /** Put a rendered textbook page (with its PDF) on the first board page and open the board. */
  addBoardLessonPage: (page: {
    src: string; width: number; height: number;
    pdfId: string; pdfPage: number; pdfPages: number;
    animItemId?: string; lessonPage?: string;
  }) => void;
  animateEquation: (equation: string) => void;
  /** Open the concept animation lab on the given textbook item. */
  openConceptAnimation: (itemId: string) => void;
}
