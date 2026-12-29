export type BookId = 'C705' | 'C805' | 'C905' | 'C723' | 'C823' | 'C923';
export type TBGrade = 7 | 8 | 9;
export type TBKind = 'main' | 'enrichment';
export type TBType = 'concept' | 'formula' | 'question' | 'animation' | 'activity';
export type TBOrigin = 'textbook' | 'supplementary';
export type TBQuestionType = 'mcq' | 'truefalse' | 'blank' | 'numeric';

export type SceneKind =
  | 'numberLine' | 'balance' | 'identityArea' | 'identityDiff' | 'diffSquares' | 'factorTiles' | 'fractionBar'
  | 'angleRotate' | 'transversal' | 'triangleSum' | 'pythagoras' | 'polygonAngles'
  | 'symmetry' | 'rotation' | 'translation' | 'circle' | 'solidVolume'
  | 'netUnfold' | 'powers' | 'root' | 'scientificNotation' | 'gcdLcm'
  | 'primeSieve' | 'mean' | 'probability' | 'patternDots' | 'vectorCoord'
  | 'slopeLine' | 'linearSystem' | 'setVenn' | 'radical' | 'similarTriangles'
  | 'congruence' | 'inequality';

export interface TBLessonMeta {
  title: string;
  /** Printed page number in the textbook. */
  printedPage: number;
}

export interface TBChapterMeta {
  no: number;
  title: string;
  lessons: TBLessonMeta[];
}

export interface TBProcessing {
  /** Pages with an extractable text layer (text extracted and read). */
  textPages: number;
  /** Pages with no usable text layer; they need visual reading (covers, blanks, full-page images). */
  noTextPages: number[];
  /** PDF pages inspected as rendered images in this release. */
  visuallyInspected: number[];
  /** Pages that contain images or vector drawings (diagrams, photos, tables). */
  diagramPages: number;
  /** Count of activity/exercise/example mentions found in the text. */
  activityMentions: number;
  questionMarks: number;
  chars: number;
  /** Known OCR / text-extraction problems. */
  issues: string[];
}

export interface TBBookMeta {
  id: BookId;
  code: string;
  title: string;
  shortTitle: string;
  grade: TBGrade;
  kind: TBKind;
  fileName: string;
  sourceUrl: string;
  publisher: string;
  pdfPages: number;
  /** pdfPage = printedPage + offset (offset found by comparing page footers). */
  offset: number;
  chapters: TBChapterMeta[];
  processing: TBProcessing;
}

export interface TBItem {
  id: string;
  book: BookId;
  grade: TBGrade;
  kind: TBKind;
  chapterNo: number;
  chapter: string;
  lesson: string;
  topic: string;
  type: TBType;
  title: string;
  /** Persian explanation / question wording. */
  body?: string;
  /** Display formula in LaTeX. */
  tex?: string;
  /** Question data (type === 'question'). */
  qtype?: TBQuestionType;
  options?: string[];
  answer?: string;
  alt?: string[];
  hint?: string;
  solution?: string[];
  mistake?: string;
  /** Animation / activity data. */
  scene?: SceneKind;
  params?: Record<string, number>;
  /** Diagram description when the item includes a reconstructed visual model. */
  diagram?: string;
  /** Source traceability. */
  pdfPage?: number;
  printedPage?: number;
  origin: TBOrigin;
  /** Mathematical skill, when applicable (e.g. «معادله»). */
  skill?: string;
  tags?: string[];
}

export type TBTypeFilter = TBType | 'all';
export type TBGradeFilter = TBGrade | 'all' | 'enrichment';
