import { describe, expect, it } from 'vitest';
import {
  addMinutes, buildNumberPattern, clockAngles, clockText, flipCoins, fractionInfo, geoboardMeasure, hour12,
  hundredsHighlights, numberLineJumps, numberLineTicks, parseWheelOptions, rollDice, spinWheelSize
} from '../lib/classTools';
import {
  activeBoardPage, activeElements, createBoardPage, createBoardState, duplicateBoardPage, hasAnyElements,
  hydrateBoard, pageTitle, patchActiveElements, totalElements
} from '../lib/boardPages';
import { hydrateState } from '../lib/defaults';

describe('fractions', () => {
  it('simplifies fractions and gives decimal and percent', () => {
    const info = fractionInfo(3, 6);
    expect(info.simplified).toEqual([1, 2]);
    expect(info.decimal).toBeCloseTo(0.5, 9);
    expect(info.percent).toBeCloseTo(50, 9);
    expect(info.isWhole).toBe(false);
  });

  it('clamps out-of-range parts and never divides by zero', () => {
    expect(fractionInfo(9, 4).part).toBe(4);
    expect(fractionInfo(-2, 4).part).toBe(0);
    expect(fractionInfo(2, 0)).toMatchObject({ total: 1, part: 1, isWhole: true });
    expect(fractionInfo(4, 4).isWhole).toBe(true);
  });
});

describe('number line', () => {
  it('builds friendly ticks that cover the interval', () => {
    const { ticks, step } = numberLineTicks(0, 10, 12);
    expect(step).toBe(1);
    expect(ticks[0]).toBe(0);
    expect(ticks[ticks.length - 1]).toBe(10);
    const wide = numberLineTicks(0, 100, 10);
    expect(wide.step).toBe(10);
    expect(wide.ticks).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  });

  it('computes jump landing points and stops at the end value', () => {
    expect(numberLineJumps(0, 2, 5, 10)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(numberLineJumps(1, 2.5, 2, 6)).toEqual([1, 3.5, 6]);
    // 4 jumps of 3 from 0 reach 12, so the jump that would pass 10 is dropped.
    expect(numberLineJumps(0, 3, 4, 10)).toEqual([0, 3, 6, 9]);
  });
});

describe('hundreds chart and chance', () => {
  it('lists multiples up to 100', () => {
    const sevens = hundredsHighlights(7);
    expect(sevens).toHaveLength(14);
    expect(sevens[0]).toBe(7);
    expect(sevens[sevens.length - 1]).toBe(98);
    expect(hundredsHighlights(1)).toHaveLength(100);
    expect(hundredsHighlights(0)).toEqual([]);
  });

  it('rolls dice deterministically with an injected random source', () => {
    const rng = () => 0.999; // highest face
    expect(rollDice(2, 6, rng)).toEqual({ values: [6, 6], sum: 12 });
    const zero = () => 0; // lowest face
    expect(rollDice(3, 6, zero)).toEqual({ values: [1, 1, 1], sum: 3 });
    // Count is clamped to 1..6 dice.
    expect(rollDice(10, 6, zero).values).toHaveLength(6);
  });

  it('flips coins, spins wheels and parses wheel options', () => {
    expect(flipCoins(3, () => 0.1)).toEqual(['شیر', 'شیر', 'شیر']);
    expect(flipCoins(2, () => 0.9)).toEqual(['خط', 'خط']);
    expect(spinWheelSize(['الف', 'ب', 'پ'], () => 0.5)).toBe(1);
    expect(spinWheelSize([], () => 0.5)).toBe(-1);
    expect(parseWheelOptions('الف\n\n ب ، پ,  ت')).toEqual(['الف', 'ب', 'پ', 'ت']);
  });
});

describe('clock', () => {
  it('reads analogue times in Persian', () => {
    expect(clockText(3, 0)).toBe('ساعت ۳ تمام');
    expect(clockText(3, 15)).toBe('ساعت ۳ و ربع');
    expect(clockText(3, 30)).toBe('ساعت ۳ و نیم');
    expect(clockText(3, 45)).toBe('ساعت ۳ و سه‌ربع');
    expect(clockText(12, 20)).toBe('ساعت ۱۲ و ۲۰ دقیقه');
    expect(clockText(0, 5)).toBe('ساعت ۱۲ و ۵ دقیقه');
  });

  it('computes hand angles and supports adding minutes', () => {
    expect(clockAngles(3, 0)).toEqual({ hour: 90, minute: 0 });
    expect(clockAngles(12, 15).hour).toBeCloseTo(7.5, 9);
    expect(clockAngles(1, 30).minute).toBe(180);
    expect(hour12(0)).toBe(12);
    expect(hour12(13)).toBe(1);
    expect(addMinutes(11, 50, 15)).toEqual({ hour: 12, minute: 5 });
    expect(addMinutes(12, 45, 30)).toEqual({ hour: 1, minute: 15 });
  });
});

describe('geoboard', () => {
  it('measures area and perimeter of a square on the nails', () => {
    const square = geoboardMeasure([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }]);
    expect(square.closed).toBe(true);
    expect(square.area).toBeCloseTo(4, 9);
    expect(square.perimeter).toBeCloseTo(8, 9);
  });

  it('handles triangles and open polylines', () => {
    const triangle = geoboardMeasure([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }]);
    expect(triangle.area).toBeCloseTo(6, 9);
    expect(triangle.perimeter).toBeCloseTo(12, 9);
    const open = geoboardMeasure([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }], false);
    expect(open.closed).toBe(false);
    expect(open.area).toBe(0);
    expect(open.perimeter).toBeCloseTo(4, 9);
    expect(geoboardMeasure([])).toEqual({ closed: false, area: 0, perimeter: 0 });
  });
});

describe('number patterns', () => {
  it('builds arithmetic patterns with a Persian rule', () => {
    const pattern = buildNumberPattern('arithmetic', 3, 4, 5);
    expect(pattern.terms).toEqual([3, 7, 11, 15, 19]);
    expect(pattern.rule).toBe('هر بار ۴ تا اضافه می‌شود');
    const down = buildNumberPattern('arithmetic', 20, -5, 4);
    expect(down.terms).toEqual([20, 15, 10, 5]);
    expect(down.rule).toBe('هر بار ۵ تا کم می‌شود');
    expect(buildNumberPattern('arithmetic', 7, 0, 3).rule).toBe('همه عددها برابرند');
  });

  it('builds geometric patterns and sanitizes the ratio', () => {
    const doubled = buildNumberPattern('geometric', 2, 2, 5);
    expect(doubled.terms).toEqual([2, 4, 8, 16, 32]);
    expect(doubled.rule).toBe('هر عدد ۲ برابر عدد قبلی است');
    expect(buildNumberPattern('geometric', 1, 0, 3).terms).toEqual([1, 2, 4]);
    expect(buildNumberPattern('geometric', 1, 1, 3).terms).toEqual([1, 2, 4]);
    const alternating = buildNumberPattern('geometric', 1, -2, 4);
    expect(alternating.terms).toEqual([1, -2, 4, -8]);
  });
});

describe('board pages', () => {
  it('creates a board with one named page and Persian page titles', () => {
    const board = createBoardState();
    expect(board.pages).toHaveLength(1);
    expect(board.background).toBe('grid');
    expect(activeElements(board)).toEqual([]);
    expect(pageTitle(2)).toBe('صفحه ۲');
  });

  it('patches only the active page', () => {
    const first = createBoardPage('اول');
    const second = createBoardPage('دوم');
    const board = { pages: [first, second], activePageId: second.id, background: 'grid' as const };
    const next = patchActiveElements(board, [{ id: 'e1', type: 'text', color: '#000', strokeWidth: 1, visible: true, text: 'سلام' }]);
    expect(next.pages[0].elements).toHaveLength(0);
    expect(next.pages[1].elements).toHaveLength(1);
    expect(totalElements(next)).toBe(1);
    expect(hasAnyElements(next)).toBe(true);
    expect(activeBoardPage(next).id).toBe(second.id);
  });

  it('duplicates a page with fresh element ids', () => {
    const page = createBoardPage('درس', [
      { id: 'el_1', type: 'path', color: '#000', strokeWidth: 2, visible: true, points: [{ x: 1, y: 2 }] }
    ]);
    const copy = duplicateBoardPage(page, 'رونوشت');
    expect(copy.id).not.toBe(page.id);
    expect(copy.title).toBe('رونوشت');
    expect(copy.elements).toHaveLength(1);
    expect(copy.elements[0].id).not.toBe('el_1');
    expect(copy.elements[0].points).toEqual([{ x: 1, y: 2 }]);
    expect(copy.elements[0].points).not.toBe(page.elements[0].points);
  });

  it('migrates old single-board saves into the first page', () => {
    const migrated = hydrateState({
      board: { elements: [{ id: 'e1', type: 'text', color: '#000', strokeWidth: 1, visible: true, text: 'قدیمی' }], background: 'dots' }
    });
    expect(migrated.board.pages).toHaveLength(1);
    expect(migrated.board.pages[0].title).toBe('صفحه ۱');
    expect(activeElements(migrated.board)).toHaveLength(1);
    expect(migrated.board.background).toBe('dots');
  });

  it('repairs broken page data and unknown backgrounds', () => {
    const board = hydrateBoard({ pages: [{ title: '' }, { id: 'p2', title: 'دوم', elements: 'bad' }], activePageId: 'missing', background: 'weird' });
    expect(board.pages).toHaveLength(2);
    expect(board.pages[0].title).toBe('صفحه ۱');
    expect(board.pages[1].elements).toEqual([]);
    expect(board.activePageId).toBe(board.pages[0].id);
    expect(board.background).toBe('grid');
    expect(hydrateBoard({ pages: [], elements: [] }).pages).toHaveLength(1);
    expect(hydrateBoard(null).pages).toHaveLength(1);
  });
});
