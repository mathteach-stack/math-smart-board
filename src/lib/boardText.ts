import type { BoardElement } from '../types';

/** Board size in board units (same as the SVG viewBox of the smart board). */
export const BOARD_TEXT_W = 1200;
export const BOARD_TEXT_H = 720;
/** Line spacing multiplier for text notes. */
export const TEXT_LINE_HEIGHT = 1.45;
/** Margin kept between wrapped text and the edges of the board. */
export const TEXT_MARGIN = 24;

type TextBoxLike = Pick<BoardElement, 'text' | 'x' | 'y' | 'fontSize' | 'wrapWidth'>;

export function textFontSize(el: Pick<BoardElement, 'fontSize'>): number {
  return el.fontSize ?? 36;
}

/** Rough advance width of one character in board units (Vazirmatn, bold). */
function charAdvance(ch: string, fontSize: number): number {
  if (ch === ' ') return fontSize * 0.3;
  if (ch === '\u200c') return fontSize * 0.14; // نیم‌فاصله
  if (/[\u0600-\u06FF0-9A-Za-z]/.test(ch)) return fontSize * 0.56;
  return fontSize * 0.4;
}

export function measureBoardText(text: string, fontSize: number): number {
  let width = 0;
  for (const ch of text) width += charAdvance(ch, fontSize);
  return width;
}

/**
 * Width of the paragraph box of a text note.
 * The right edge of the box is el.x (RTL text grows to the left), so the paragraph
 * starts at the right edge and wraps before it reaches the left edge of the board.
 */
export function textWrapWidth(el: Pick<BoardElement, 'x' | 'fontSize' | 'wrapWidth'>): number {
  const fs = textFontSize(el);
  if (typeof el.wrapWidth === 'number' && el.wrapWidth >= fs * 4) return el.wrapWidth;
  const x = Math.max(0, Math.min(BOARD_TEXT_W, el.x ?? 0));
  return Math.max(fs * 4, Math.min(x - TEXT_MARGIN, 980));
}

/** Break a text into lines that fit in maxWidth. Explicit newlines start a new paragraph line. */
export function wrapBoardText(text: string, fontSize: number, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  for (const paragraph of paragraphs) {
    const words = paragraph.split(' ').filter((word) => word.length > 0);
    if (!words.length) { lines.push(''); continue; }
    let line = '';
    for (const word of words) {
      let rest = word;
      // A single word wider than the box is split by characters.
      while (measureBoardText(rest, fontSize) > maxWidth) {
        let cut = rest.length - 1;
        while (cut > 1 && measureBoardText(rest.slice(0, cut), fontSize) > maxWidth) cut -= 1;
        if (line) { lines.push(line); line = ''; }
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      if (!rest) continue;
      if (!line) line = rest;
      else if (measureBoardText(`${line} ${rest}`, fontSize) <= maxWidth) line = `${line} ${rest}`;
      else { lines.push(line); line = rest; }
    }
    lines.push(line);
  }
  return lines.length ? lines : [''];
}

export interface BoardTextLayout {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  /** Width of the widest line. */
  width: number;
  boxLeft: number;
  boxRight: number;
  boxTop: number;
  boxBottom: number;
}

/** Paragraph layout of a text note: wrapped lines and their box on the board. */
export function layoutBoardText(el: TextBoxLike): BoardTextLayout {
  const fontSize = textFontSize(el);
  const wrapWidth = textWrapWidth(el);
  const lines = wrapBoardText(el.text ?? '', fontSize, wrapWidth);
  const lineHeight = fontSize * TEXT_LINE_HEIGHT;
  const widest = Math.max(1, ...lines.map((line) => measureBoardText(line, fontSize)));
  const width = Math.min(wrapWidth, widest);
  const x = el.x ?? 0;
  const y = el.y ?? 0;
  return {
    lines,
    fontSize,
    lineHeight,
    width,
    boxLeft: x - width,
    boxRight: x,
    boxTop: y - fontSize,
    boxBottom: y + (lines.length - 1) * lineHeight + fontSize * 0.35
  };
}
