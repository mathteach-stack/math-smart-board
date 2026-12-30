import { describe, expect, it } from 'vitest';
import {
  ALL_ITEMS, TEXTBOOKS, BOOKS_BY_ID, SCENE_ITEMS, filterItems, computeDashboard, computeBookStats, TYPE_LABELS, ORIGIN_LABELS
} from '../data/textbook';
import { SCENES, SCENE_KIND_LABELS, resolveScene } from '../features/textbook/scenes';
import {
  LESSON_SECTIONS, LESSON_SECTION_IDS, allLessonOutline, bookLessonOutline, lessonItems, lessonPages,
  lessonSections, sectionOf, stepIndex
} from '../data/textbook/lesson';

describe('textbook dataset integrity', () => {
  it('uses unique ids', () => {
    const ids = ALL_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has six books with 927 PDF pages in total', () => {
    expect(TEXTBOOKS).toHaveLength(6);
    expect(TEXTBOOKS.map((b) => b.id).sort()).toEqual(['C705', 'C723', 'C805', 'C823', 'C905', 'C923']);
    expect(TEXTBOOKS.reduce((sum, b) => sum + b.pdfPages, 0)).toBe(927);
    for (const b of TEXTBOOKS) {
      const textPages = b.pdfPages - b.processing.noTextPages.length;
      expect(b.processing.textPages).toBe(textPages);
      expect(b.chapters.length).toBeGreaterThan(0);
    }
  });

  it('ties every item to a real book, chapter, lesson and page', () => {
    for (const item of ALL_ITEMS) {
      const book = BOOKS_BY_ID[item.book];
      expect(book, item.id).toBeTruthy();
      const chapter = book.chapters.find((c) => c.no === item.chapterNo);
      expect(chapter, `${item.id}: chapter ${item.chapterNo}`).toBeTruthy();
      expect(chapter!.title, item.id).toBe(item.chapter);
      const lesson = chapter!.lessons.find((l) => l.title === item.lesson);
      expect(lesson, `${item.id}: lesson ${item.lesson}`).toBeTruthy();
      expect(item.printedPage, item.id).toBeGreaterThan(0);
      expect(item.printedPage!, item.id).toBeLessThanOrEqual(book.pdfPages - book.offset);
      expect(item.pdfPage, item.id).toBe(item.printedPage! + book.offset);
      expect(item.pdfPage!, item.id).toBeLessThanOrEqual(book.pdfPages);
      expect(item.grade, item.id).toBe(book.grade);
      expect(item.kind, item.id).toBe(book.kind);
      expect(TYPE_LABELS[item.type], item.id).toBeTruthy();
      expect(ORIGIN_LABELS[item.origin], item.id).toBeTruthy();
      expect(item.title.trim().length, item.id).toBeGreaterThan(0);
    }
  });

  it('gives every question a checkable answer', () => {
    const questions = ALL_ITEMS.filter((i) => i.type === 'question');
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      expect(q.qtype, q.id).toBeTruthy();
      expect(q.body, q.id).toBeTruthy();
      expect((q.answer ?? '').trim(), q.id).not.toBe('');
      if (q.qtype === 'mcq') {
        const options = q.options ?? [];
        expect(options.length, q.id).toBeGreaterThanOrEqual(2);
        expect(new Set(options).size, `${q.id}: duplicate options`).toBe(options.length);
        expect(options, `${q.id}: answer not in options`).toContain(q.answer);
      }
      if (q.qtype === 'truefalse') {
        expect(['درست', 'نادرست'], q.id).toContain(q.answer);
      }
    }
  });

  it('gives every formula a TeX source and every animation a scene', () => {
    for (const item of ALL_ITEMS.filter((i) => i.type === 'formula')) {
      expect((item.tex ?? '').trim().length, item.id).toBeGreaterThan(0);
    }
    const animations = ALL_ITEMS.filter((i) => i.type === 'animation');
    expect(animations.length).toBeGreaterThan(0);
    for (const a of animations) {
      expect(a.scene, a.id).toBeTruthy();
      expect(SCENES[a.scene!], a.id).toBeTruthy();
      expect(a.diagram, `${a.id}: diagram description`).toBeTruthy();
      for (const key of Object.keys(a.params ?? {})) {
        expect(Object.keys(SCENES[a.scene!].defaults), `${a.id}: param ${key}`).toContain(key);
      }
    }
  });

  it('resolves every scene item with steps, formula and a render function', () => {
    expect(SCENE_ITEMS.length).toBeGreaterThan(0);
    for (const item of SCENE_ITEMS) {
      expect(SCENE_KIND_LABELS[item.scene!], item.id).toBeTruthy();
      const scene = resolveScene(item.scene!, item.title, item.body ?? '', item.params, item.tex);
      expect(scene.steps.length, item.id).toBeGreaterThanOrEqual(2);
      expect(scene.formulaTex.trim().length, item.id).toBeGreaterThan(0);
      expect(typeof scene.render, item.id).toBe('function');
    }
    expect(new Set(SCENE_ITEMS.map((i) => i.scene)).size).toBe(Object.keys(SCENES).length);
  });

  it('filters items by book, grade, chapter, lesson, type, scene and text', () => {
    for (const book of TEXTBOOKS) {
      const items = filterItems({ bookId: book.id });
      expect(items.length, book.id).toBeGreaterThan(0);
      expect(items.every((i) => i.book === book.id)).toBe(true);
    }
    const c705ch3 = filterItems({ bookId: 'C705', chapterNo: 3 });
    expect(c705ch3.length).toBeGreaterThan(0);
    expect(c705ch3.every((i) => i.chapterNo === 3)).toBe(true);
    const lesson = c705ch3[0].lesson;
    expect(filterItems({ bookId: 'C705', chapterNo: 3, lesson }).every((i) => i.lesson === lesson)).toBe(true);
    const questions = filterItems({ type: 'question' });
    expect(questions.every((i) => i.type === 'question')).toBe(true);
    const scene = SCENE_ITEMS[0].scene!;
    expect(filterItems({ sceneKind: scene }).every((i) => i.scene === scene)).toBe(true);
    expect(filterItems({ grade: 'enrichment' }).every((i) => i.kind === 'enrichment')).toBe(true);
    expect(filterItems({ query: 'فیثاغورس' }).length).toBeGreaterThan(0);
  });

  it('gives every book authored activities with steps and an expected result', () => {
    const activities = ALL_ITEMS.filter((i) => i.type === 'activity');
    expect(activities.length).toBeGreaterThanOrEqual(48);
    for (const book of TEXTBOOKS) {
      expect(activities.filter((a) => a.book === book.id).length, book.id).toBeGreaterThan(0);
    }
    for (const a of activities) {
      expect(a.origin, a.id).toBe('supplementary');
      expect((a.body ?? '').trim().length, a.id).toBeGreaterThan(20);
      expect((a.hint ?? '').trim().length, a.id).toBeGreaterThan(5);
      expect((a.answer ?? '').trim().length, a.id).toBeGreaterThan(5);
      expect((a.solution ?? []).length, a.id).toBeGreaterThanOrEqual(3);
    }
    expect(filterItems({ type: 'activity' }).length).toBe(activities.length);
    expect(computeDashboard().totals.activities).toBe(activities.length);
  });

  it('computes dashboard numbers from real items without exceeding 100 percent', () => {
    const dash = computeDashboard();
    expect(dash.totals.pages).toBe(927);
    expect(dash.totals.items).toBe(ALL_ITEMS.length);
    expect(dash.totals.textPages).toBe(TEXTBOOKS.reduce((s, b) => s + b.processing.textPages, 0));
    expect(dash.totals.visualPages).toBe(TEXTBOOKS.reduce((s, b) => s + b.processing.visuallyInspected.length, 0));
    expect(dash.totals.sceneKinds).toBe(Object.keys(SCENES).length);
    for (const b of dash.books) {
      for (const pct of [b.readPercent, b.analyzedPercent, b.extractedPercent, b.implementedPercent, b.animatedPercent]) {
        expect(pct, b.book.id).toBeGreaterThanOrEqual(0);
        expect(pct, b.book.id).toBeLessThanOrEqual(100);
      }
      // A book can only reach 100% text extraction when no page lacks a text layer.
      if (b.noTextPages > 0) expect(b.readPercent, b.book.id).toBeLessThan(100);
      expect(b.textPages + b.noTextPages, b.book.id).toBe(b.pages);
      expect(b.visualPages, b.book.id).toBeLessThan(b.pages);
      expect(b.unresolved.length, b.book.id).toBeGreaterThan(0);
    }
    const stats = computeBookStats(BOOKS_BY_ID.C705);
    expect(stats.items).toBe(ALL_ITEMS.filter((i) => i.book === 'C705').length);
    expect(stats.readPercent).toBeCloseTo(Math.round((133 / 135) * 1000) / 10, 5);
  });
});

describe('lesson teaching order and outline', () => {
  it('groups every item of a lesson into one of the five teaching sections', () => {
    expect(LESSON_SECTIONS).toHaveLength(5);
    expect(LESSON_SECTION_IDS).toEqual(['concept', 'formula', 'animation', 'activity', 'question']);
    for (const item of ALL_ITEMS) {
      expect(LESSON_SECTION_IDS, item.id).toContain(sectionOf(item));
    }
  });

  it('lists lessons of every book in textbook order and keeps item counts exact', () => {
    const outline = allLessonOutline();
    const totalItems = outline.reduce((sum, entry) => sum + entry.itemCount, 0);
    expect(totalItems).toBe(ALL_ITEMS.length);
    for (const book of TEXTBOOKS) {
      const entries = bookLessonOutline(book.id);
      const expected = book.chapters.flatMap((c) => c.lessons.map((l) => ({ chapterNo: c.no, lesson: l.title })));
      expect(entries.map((e) => ({ chapterNo: e.chapterNo, lesson: e.lesson }))).toEqual(expected);
      for (const entry of entries) {
        const items = lessonItems(book.id, entry.chapterNo, entry.lesson);
        expect(items.length, `${book.id} ${entry.lesson}`).toBe(entry.itemCount);
        expect(entry.sections.reduce((s, x) => s + x.count, 0)).toBe(entry.itemCount);
      }
    }
    // Every lesson of every book now has authored items to teach.
    expect(outline.filter((e) => e.itemCount === 0).map((e) => `${e.bookId} ${e.lesson}`)).toEqual([]);
  });

  it('orders items by section and keeps all items when a section filter is used', () => {
    for (const book of TEXTBOOKS) {
      for (const chapter of book.chapters) {
        for (const lesson of chapter.lessons) {
          const all = lessonItems(book.id, chapter.no, lesson.title);
          const order = all.map((i) => LESSON_SECTION_IDS.indexOf(sectionOf(i)));
          const sorted = [...order].sort((a, b) => a - b);
          expect(order, `${book.id} ${lesson.title}`).toEqual(sorted);
          const sections = lessonSections(book.id, chapter.no, lesson.title);
          const filtered = sections.flatMap((s) => s.items);
          expect(filtered.length).toBe(all.length);
          for (const id of LESSON_SECTION_IDS) {
            const only = lessonItems(book.id, chapter.no, lesson.title, id);
            expect(only.every((i) => sectionOf(i) === id)).toBe(true);
          }
          expect(lessonPages(all).every((p) => p > 0)).toBe(true);
        }
      }
    }
  });

  it('steps through items with clamped indexes', () => {
    expect(stepIndex(0, -1, 5)).toBe(0);
    expect(stepIndex(4, 1, 5)).toBe(4);
    expect(stepIndex(2, 1, 5)).toBe(3);
    expect(stepIndex(0, 1, 0)).toBe(0);
  });
});
