import { describe, expect, it } from 'vitest';
import {
  BOARD_TEXT_W, layoutBoardText, measureBoardText, textWrapWidth, wrapBoardText
} from '../lib/boardText';
import { elementBox, textBoxWidth } from '../lib/boardSelection';
import type { BoardElement } from '../types';

const note = (over: Partial<BoardElement> = {}): BoardElement => ({
  id: 'el_1', type: 'text', color: '#1e293b', strokeWidth: 2, visible: true,
  x: 1150, y: 100, fontSize: 30, wrapWidth: 1000,
  text: 'راهبردهای حل مسئله: ابتدا صورت مسئله را بخوان، داده‌ها و خواسته را جدا کن، سپس یک راهبرد انتخاب کن و پاسخ را بررسی کن.',
  ...over
});

describe('متن پاراگرافی روی تخته هوشمند', () => {
  it('نوشتهٔ بلند به چند خط شکسته می‌شود و از عرض کادر بیرون نمی‌زند', () => {
    const lines = wrapBoardText(note().text!, 30, 1000);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(measureBoardText(line, 30)).toBeLessThanOrEqual(1000);
    }
    // همهٔ واژه‌ها در خط‌ها مانده‌اند (هیچ بخشی از نوشته حذف نمی‌شود).
    expect(lines.join(' ').replace(/\s+/g, ' ')).toBe(note().text!.replace(/\s+/g, ' '));
  });

  it('خط تازهٔ صریح (Enter) پاراگراف را می‌شکند', () => {
    const lines = wrapBoardText('عنوان\nخط دوم\n\nخط چهارم', 30, 1000);
    expect(lines).toEqual(['عنوان', 'خط دوم', '', 'خط چهارم']);
  });

  it('واژهٔ بسیار بلند از خودش شکسته می‌شود', () => {
    const lines = wrapBoardText('ا'.repeat(80), 40, 300);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(measureBoardText(line, 40)).toBeLessThanOrEqual(300);
    expect(lines.join('')).toHaveLength(80);
  });

  it('یادداشت از لبهٔ راست تخته بیرون نمی‌رود و کادر آن کامل روی تخته است', () => {
    const layout = layoutBoardText(note());
    expect(layout.boxRight).toBe(1150);
    expect(layout.boxLeft).toBeGreaterThanOrEqual(0);
    expect(layout.boxLeft).toBeLessThanOrEqual(1150 - layout.width + 0.001);
    expect(layout.boxTop).toBeGreaterThanOrEqual(0);
    expect(layout.lines.length).toBeGreaterThan(1);
    expect(layout.width).toBeLessThanOrEqual(1000);
    expect(BOARD_TEXT_W).toBe(1200);
  });

  it('کادر انتخاب و کلیک با متن چندخطی هم‌خوان است', () => {
    const el = note();
    const box = elementBox(el);
    expect(box.w).toBeLessThanOrEqual(1000);
    expect(box.h).toBeGreaterThan(30 * 1.45);
    expect(textBoxWidth(el)).toBe(Math.max(80, layoutBoardText(el).width));
  });

  it('متن کوتاه بدون wrapWidth از x به سمت چپ جا می‌گیرد', () => {
    const el: BoardElement = { id: 'e', type: 'text', color: '#000', strokeWidth: 2, visible: true, x: 400, y: 200, text: 'سلام', fontSize: 36 };
    expect(textWrapWidth(el)).toBeGreaterThan(0);
    const layout = layoutBoardText(el);
    expect(layout.lines).toHaveLength(1);
    expect(layout.boxRight).toBe(400);
  });
});
